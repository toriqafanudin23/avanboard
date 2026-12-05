import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { PEN_WIDTH_VALUES } from '../ink';
import type { ShortcutAction } from '../tools';
import {
  createCanvasController,
  MAX_ZOOM,
  MIN_ZOOM,
  readPenColors,
  type BoardUiState,
  type Camera,
  type CanvasController,
} from '../canvas';
import {
  DEFAULT_BOARD_ID,
  createPageManager,
  isFormulaElement,
  isVideoElement,
  type BoardElement,
  type FormulaElement,
  type ImageElement,
  type PageManager,
  type VideoElement,
} from '../doc';
import type { FormulaDraft } from './formula/FormulaWorkspace';
import type { InsertImagePayload, InsertVideoPayload } from './insert/InsertDialog';

const GraphWorkspace = lazy(() => import('./graph/GraphWorkspace').then((m) => ({ default: m.GraphWorkspace })));
const FormulaWorkspace = lazy(() => import('./formula/FormulaWorkspace').then((m) => ({ default: m.FormulaWorkspace })));
const FormulaLayer = lazy(() => import('./formula/FormulaLayer').then((m) => ({ default: m.FormulaLayer })));
const InsertDialog = lazy(() => import('./insert/InsertDialog').then((m) => ({ default: m.InsertDialog })));
const VideoLayer = lazy(() => import('./insert/VideoLayer').then((m) => ({ default: m.VideoLayer })));
import {
  createAutosave,
  downloadBlob,
  loadBoardFromDb,
  parsePapanFile,
  registerServiceWorker,
  removeServiceWorkerForDev,
  requestPersistentStorage,
  saveBoardToDb,
  serializePapanFile,
  type AutosaveController,
  type SaveStatus,
} from '../storage';
import { BoardToolbar } from './components/BoardToolbar';
import { ShortcutHelp } from './components/ShortcutHelp';

const ZOOM_STEP = 1.25;

/** Kursor pena: titik sewarna tinta dan setebal goresan di layar (tebal dunia x zoom), tidak lebih kecil dari ini. */
const PEN_CURSOR_MIN_PX = 3.5;
/** Peramban membatasi kursor kustom sekitar 128 px. */
const PEN_CURSOR_MAX_PX = 96;

function penDotCursor(colorCss: string, sizeWorld: number, zoom: number): string {
  const raw = sizeWorld * zoom;
  const diameter = Math.min(PEN_CURSOR_MAX_PX, Math.max(PEN_CURSOR_MIN_PX, Number.isFinite(raw) ? raw : PEN_CURSOR_MIN_PX));
  const box = Math.ceil(diameter) + 2;
  const c = box / 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">` +
    `<circle cx="${c}" cy="${c}" r="${diameter / 2}" fill="${colorCss}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, crosshair`;
}

const INITIAL_UI: BoardUiState = {
  tool: 'pen',
  shapeKind: 'rect',
  color: 'hitam',
  width: 'sedang',
  penOnly: false,
  canUndo: false,
  canRedo: false,
  selectionCount: 0,
  canGroup: false,
  canUngroup: false,
  hasClipboard: false,
};

export function Kanvas() {
  const committedRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<CanvasController | null>(null);
  const pageManagerRef = useRef<PageManager | null>(null);
  const autosaveRef = useRef<AutosaveController | null>(null);

  const [zoom, setZoom] = useState(1);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [formulas, setFormulas] = useState<FormulaElement[]>([]);
  const [videos, setVideos] = useState<VideoElement[]>([]);
  const [ui, setUi] = useState<BoardUiState>(INITIAL_UI);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [applySwUpdate, setApplySwUpdate] = useState<(() => void) | null>(null);
  const [graphOpen, setGraphOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [insertOpen, setInsertOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const shortcutRef = useRef<(action: ShortcutAction) => void>(() => {});
  shortcutRef.current = (action) => {
    if (insertOpen || formulaOpen || (helpOpen && action.type !== 'help')) return;
    switch (action.type) {
      case 'page':
        switchPage(pageIndex + action.dir);
        break;
      case 'newPage':
        if (action.duplicate) duplicateCurrentPage();
        else addPage();
        break;
      case 'help':
        setHelpOpen((open) => !open);
        break;
      case 'save':
        void autosaveRef.current?.flush();
        break;
      case 'graph':
        setGraphOpen((open) => !open);
        break;
      case 'insert':
        setInsertOpen(true);
        break;
      case 'fullscreen':
        if (document.fullscreenElement) void document.exitFullscreen?.();
        else void document.documentElement.requestFullscreen?.();
        break;
      default:
        break;
    }
  };

  // Kursor pena: titik sewarna tinta dan setebal goresan. Alat lain memakai kursor dari base.css.
  useEffect(() => {
    const overlay = overlayRef.current;
    const committed = committedRef.current;
    if (!overlay || !committed) return;
    if (ui.tool !== 'pen') {
      overlay.style.cursor = '';
      return;
    }
    const colorCss = readPenColors(committed)[ui.color];
    overlay.style.cursor = colorCss ? penDotCursor(colorCss, PEN_WIDTH_VALUES[ui.width], zoom) : '';
  }, [ui.tool, ui.color, ui.width, zoom]);

  const syncDomLayers = (elements: readonly BoardElement[]) => {
    setFormulas(elements.filter(isFormulaElement));
    setVideos(elements.filter(isVideoElement));
  };

  useEffect(() => {
    const committed = committedRef.current;
    const overlay = overlayRef.current;
    if (!committed || !overlay) return;

    const controller = createCanvasController(committed, {
      overlayCanvas: overlay,
      tool: 'pen',
      penOnly: false,
      onShortcut: (action) => shortcutRef.current(action),
    });
    controllerRef.current = controller;

    const pageManager = createPageManager();
    pageManagerRef.current = pageManager;
    let hydrating = true;

    const autosave = createAutosave({
      onSave: async () => {
        pageManager.updateActivePage(controller.getElements(), controller.getCamera());
        await saveBoardToDb(pageManager.getDocument());
      },
      onStatusChange: setSaveStatus,
    });
    autosaveRef.current = autosave;

    // Muat papan tersimpan dari IndexedDB dan minta penyimpanan persisten (K11)
    void requestPersistentStorage();
    void loadBoardFromDb(DEFAULT_BOARD_ID)
      .then((saved) => {
        if (!saved || controllerRef.current !== controller) return;
        pageManager.loadDocument(saved);
        const page = pageManager.getActivePage();
        controller.setElements(page.elements);
        controller.setCamera(page.camera);
        setCamera(page.camera);
        syncDomLayers(page.elements);
        setPageIndex(pageManager.getActivePageIndex());
        setPageCount(pageManager.getPages().length);
      })
      .finally(() => {
        hydrating = false;
      });

    // Daftarkan service worker dan dengarkan versi baru (K13)
    let swDispose: (() => void) | undefined;
    if (import.meta.env.PROD) {
      void registerServiceWorker({
        onUpdateReady: (apply) => {
          setApplySwUpdate(() => apply);
        },
      }).then((handle) => {
        swDispose = handle?.dispose;
      });
    } else if (import.meta.env.MODE !== 'test') {
      void removeServiceWorkerForDev();
    }

    const unsubCam = controller.subscribe((nextCamera) => {
      setZoom(nextCamera.zoom);
      setCamera(nextCamera);
      if (!hydrating) {
        pageManager.updateActivePage(controller.getElements(), nextCamera);
      }
    });

    const unsubStrokes = controller.subscribeStrokes(() => {
      const elements = controller.getElements();
      syncDomLayers(elements);
      if (hydrating) return;
      pageManager.updateActivePage(elements, controller.getCamera());
      autosave.markDirty();
    });

    // Rumus dan video digambar oleh lapisan DOM: ikutkan pratinjau seret/putar supaya tidak diam lalu loncat.
    const unsubPreview = controller.subscribePreview((previews) => {
      if (previews.length === 0) {
        syncDomLayers(controller.getElements());
        return;
      }
      if (!previews.some((el) => isFormulaElement(el) || isVideoElement(el))) return;
      const byId = new Map(previews.map((el) => [el.id, el]));
      syncDomLayers(controller.getElements().map((el) => byId.get(el.id) ?? el));
    });

    const unsubUi = controller.subscribeUi((next) => {
      setUi(next);
    });

    const flushNow = () => {
      if (document.visibilityState === 'hidden') {
        void autosave.flush();
      }
    };
    const onPageHide = () => {
      void autosave.flush();
    };
    document.addEventListener('visibilitychange', flushNow);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      document.removeEventListener('visibilitychange', flushNow);
      window.removeEventListener('pagehide', onPageHide);
      swDispose?.();
      autosave.dispose();
      unsubCam();
      unsubStrokes();
      unsubPreview();
      unsubUi();
      controller.dispose();
      controllerRef.current = null;
      pageManagerRef.current = null;
      autosaveRef.current = null;
    };
  }, []);

  const syncPageToController = () => {
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!controller || !mgr) return;
    const page = mgr.getActivePage();
    controller.setElements(page.elements);
    controller.setCamera(page.camera);
    setCamera(page.camera);
    syncDomLayers(page.elements);
    setPageIndex(mgr.getActivePageIndex());
    setPageCount(mgr.getPages().length);
  };

  const switchPage = (targetIndex: number) => {
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!controller || !mgr) return;
    mgr.updateActivePage(controller.getElements(), controller.getCamera());
    if (mgr.goToPage(targetIndex)) {
      syncPageToController();
      autosaveRef.current?.markDirty();
    }
  };

  const addPage = () => {
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!controller || !mgr) return;
    mgr.updateActivePage(controller.getElements(), controller.getCamera());
    mgr.addPage();
    syncPageToController();
    autosaveRef.current?.markDirty();
  };

  const duplicateCurrentPage = () => {
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!controller || !mgr) return;
    mgr.updateActivePage(controller.getElements(), controller.getCamera());
    mgr.duplicatePage(mgr.getActivePageIndex());
    syncPageToController();
    autosaveRef.current?.markDirty();
  };

  const deleteCurrentPage = () => {
    const mgr = pageManagerRef.current;
    if (!mgr) return;
    if (mgr.deletePage(mgr.getActivePageIndex())) {
      syncPageToController();
      autosaveRef.current?.markDirty();
    }
  };

  const getExportContext = () => {
    const committed = committedRef.current;
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!committed || !controller || !mgr) return null;
    mgr.updateActivePage(controller.getElements(), controller.getCamera());
    const colors = readPenColors(committed);
    const bg = colors.surface || getComputedStyle(committed).backgroundColor;
    return { mgr, colors, bg };
  };

  const handleExportSvg = async () => {
    const ctx = getExportContext();
    if (!ctx) return;
    const { exportPageToSvg } = await import('../doc/export');
    const svg = exportPageToSvg(ctx.mgr.getActivePage(), ctx.colors, ctx.bg);
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `papan-hal-${pageIndex + 1}.svg`);
  };

  const handleExportPng = async () => {
    const ctx = getExportContext();
    if (!ctx) return;
    const { exportPageToPng } = await import('../doc/export');
    const blob = await exportPageToPng(ctx.mgr.getActivePage(), ctx.colors, ctx.bg);
    downloadBlob(blob, `papan-hal-${pageIndex + 1}.png`);
  };

  const handleExportPdf = async () => {
    const ctx = getExportContext();
    if (!ctx) return;
    const { exportDocumentToPdf } = await import('../doc/export');
    const blob = exportDocumentToPdf(ctx.mgr.getPages(), ctx.colors, ctx.bg);
    downloadBlob(blob, 'papan-tulis.pdf');
  };

  const handleExportPapan = () => {
    const controller = controllerRef.current;
    const mgr = pageManagerRef.current;
    if (!controller || !mgr) return;
    mgr.updateActivePage(controller.getElements(), controller.getCamera());
    const json = serializePapanFile(mgr.getDocument());
    downloadBlob(new Blob([json], { type: 'application/json' }), 'papan-tulis.papan');
  };

  const handleImportPapanFile = async (file: File) => {
    const mgr = pageManagerRef.current;
    if (!mgr) return;
    const text = await file.text();
    const imported = parsePapanFile(text);
    mgr.loadDocument(imported);
    syncPageToController();
    autosaveRef.current?.markDirty();
    await autosaveRef.current?.flush();
  };

  const handlePlaceGraphOnBoard = (_svgText: string, svgDataUrl: string) => {
    const controller = controllerRef.current;
    const committed = committedRef.current;
    if (!controller || !committed) return;
    const cam = controller.getCamera();
    const width = 360 / cam.zoom;
    const height = 270 / cam.zoom;
    const rect = committed.getBoundingClientRect();
    const centerWorldX = cam.x + (rect.width || 600) / (2 * cam.zoom);
    const centerWorldY = cam.y + (rect.height || 400) / (2 * cam.zoom);
    const x = centerWorldX - width / 2;
    const y = centerWorldY - height / 2;

    const imgEl: ImageElement = {
      kind: 'image',
      id: `grafik-${Date.now()}`,
      version: 1,
      anchor: null,
      src: svgDataUrl,
      x,
      y,
      width,
      height,
      rotation: 0,
      bounds: { left: x, top: y, right: x + width, bottom: y + height },
    };

    if (typeof Image === 'function') {
      const pre = new Image();
      pre.onload = () => {
        controller.addElement(imgEl);
      };
      pre.src = svgDataUrl;
    } else {
      controller.addElement(imgEl);
    }
    setGraphOpen(false);
  };

  const getViewportCenterWorld = () => {
    const controller = controllerRef.current;
    const committed = committedRef.current;
    if (!controller || !committed) return null;
    const cam = controller.getCamera();
    const rect = committed.getBoundingClientRect();
    return {
      controller,
      cam,
      centerWorldX: cam.x + (rect.width || 600) / (2 * cam.zoom),
      centerWorldY: cam.y + (rect.height || 400) / (2 * cam.zoom),
    };
  };

  const handlePlaceFormula = async (draft: FormulaDraft) => {
    const ctx = getViewportCenterWorld();
    if (!ctx) return;
    const { measureFormulaSize } = await import('./formula/katexRenderer');
    const measured = measureFormulaSize(draft.latex, draft.fontSize);
    const widthPx = measured ? measured.width + 32 : Math.max(180, Math.min(460, draft.latex.length * 14));
    const heightPx = measured ? measured.height + 24 : Math.max(72, draft.fontSize * 2.6);
    const width = Math.max(64, widthPx) / ctx.cam.zoom;
    const height = Math.max(48, heightPx) / ctx.cam.zoom;
    const x = ctx.centerWorldX - width / 2;
    const y = ctx.centerWorldY - height / 2;
    const formulaEl: FormulaElement = {
      kind: 'formula',
      id: `rumus-${Date.now()}`,
      version: 1,
      anchor: null,
      latex: draft.latex,
      color: draft.color,
      fontSize: draft.fontSize,
      x,
      y,
      width,
      height,
      rotation: 0,
      bounds: { left: x, top: y, right: x + width, bottom: y + height },
    };
    ctx.controller.addElement(formulaEl);
    setFormulaOpen(false);
  };

  const handleInsertImage = async (payload: InsertImagePayload) => {
    const ctx = getViewportCenterWorld();
    if (!ctx) return;
    const { fitMediaDimensions } = await import('../insert/image');
    const { width, height } = fitMediaDimensions(payload.naturalWidth, payload.naturalHeight, 480, ctx.cam.zoom);
    const x = ctx.centerWorldX - width / 2;
    const y = ctx.centerWorldY - height / 2;
    const imgEl: ImageElement = {
      kind: 'image',
      id: `gambar-${Date.now()}`,
      version: 1,
      anchor: null,
      src: payload.src,
      x,
      y,
      width,
      height,
      rotation: 0,
      bounds: { left: x, top: y, right: x + width, bottom: y + height },
    };
    if (typeof Image === 'function') {
      const pre = new Image();
      pre.onload = () => {
        ctx.controller.addElement(imgEl);
      };
      pre.src = payload.src;
    } else {
      ctx.controller.addElement(imgEl);
    }
  };

  const handleInsertVideo = async (payload: InsertVideoPayload) => {
    const ctx = getViewportCenterWorld();
    if (!ctx) return;
    const { createVideoElement } = await import('../insert/video');
    const videoEl = createVideoElement({
      id: `video-${Date.now()}`,
      src: payload.src,
      title: payload.title,
      centerWorldX: ctx.centerWorldX,
      centerWorldY: ctx.centerWorldY,
      zoom: ctx.cam.zoom,
    });
    ctx.controller.addElement(videoEl);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface">
      <canvas
        ref={committedRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
      {formulas.length > 0 ? (
        <Suspense fallback={null}>
          <FormulaLayer formulas={formulas} camera={camera} />
        </Suspense>
      ) : null}
      <canvas
        ref={overlayRef}
        role="img"
        aria-label="Kanvas papan tulis"
        data-tool={ui.tool}
        className="kanvas absolute inset-0 block h-full w-full"
      />
      {videos.length > 0 ? (
        <Suspense fallback={null}>
          <VideoLayer videos={videos} camera={camera} interactive={ui.tool === 'pan'} />
        </Suspense>
      ) : null}

      <BoardToolbar
        ui={ui}
        zoom={zoom}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        pageIndex={pageIndex}
        pageCount={pageCount}
        saveStatus={saveStatus}
        updateAvailable={Boolean(applySwUpdate)}
        onSelectTool={(tool) => controllerRef.current?.setTool(tool)}
        onSelectWidth={(width) => controllerRef.current?.setWidth(width)}
        onSelectColor={(color) => controllerRef.current?.setColor(color)}
        onSelectShape={(shape) => controllerRef.current?.setShapeKind(shape)}
        onTogglePenOnly={() => controllerRef.current?.setPenOnly(!ui.penOnly)}
        onUndo={() => controllerRef.current?.undo()}
        onRedo={() => controllerRef.current?.redo()}
        onCopy={() => controllerRef.current?.copySelection()}
        onPaste={() => controllerRef.current?.pasteSelection()}
        onDeleteSelection={() => controllerRef.current?.deleteSelection()}
        onGroup={() => controllerRef.current?.groupSelection()}
        onUngroup={() => controllerRef.current?.ungroupSelection()}
        onRotate={() => controllerRef.current?.rotateSelection(1)}
        onClearBoard={() => controllerRef.current?.clearStrokes()}
        onZoomIn={() => controllerRef.current?.zoomBy(ZOOM_STEP)}
        onZoomOut={() => controllerRef.current?.zoomBy(1 / ZOOM_STEP)}
        onResetZoom={() => controllerRef.current?.resetCamera()}
        onPrevPage={() => switchPage(pageIndex - 1)}
        onNextPage={() => switchPage(pageIndex + 1)}
        onAddPage={addPage}
        onDeletePage={deleteCurrentPage}
        onExportPng={() => void handleExportPng()}
        onExportSvg={() => void handleExportSvg()}
        onExportPdf={() => void handleExportPdf()}
        onExportPapan={handleExportPapan}
        onImportPapanFile={(file) => void handleImportPapanFile(file)}
        onReloadUpdate={() => applySwUpdate?.()}
        onOpenGraph={() => setGraphOpen(true)}
        onOpenFormula={() => setFormulaOpen(true)}
        onOpenInsert={() => setInsertOpen(true)}
      />

      <ShortcutHelp open={helpOpen} onClose={() => setHelpOpen(false)} />

      {graphOpen ? (
        <Suspense fallback={null}>
          <GraphWorkspace onClose={() => setGraphOpen(false)} onPlaceOnBoard={handlePlaceGraphOnBoard} />
        </Suspense>
      ) : null}

      {formulaOpen ? (
        <Suspense fallback={null}>
          <FormulaWorkspace
            open={formulaOpen}
            onClose={() => setFormulaOpen(false)}
            onSubmit={(draft) => void handlePlaceFormula(draft)}
          />
        </Suspense>
      ) : null}

      {insertOpen ? (
        <Suspense fallback={null}>
          <InsertDialog
            open={insertOpen}
            onClose={() => setInsertOpen(false)}
            onInsertImage={(payload) => void handleInsertImage(payload)}
            onInsertVideo={(payload) => void handleInsertVideo(payload)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
