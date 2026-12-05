import {
  createAddCommand,
  createDocumentStore,
  createRemoveCommand,
  createUpdateCommand,
  type BoardElement,
  type ElementPatch,
  type ShapeElement,
  type ShapeKind,
} from '../doc';
import {
  DEFAULT_INK_PARAMS,
  PEN_COLORS,
  PEN_WIDTH_VALUES,
  createPalmRejection,
  createRecorder,
  createStrokeSession,
  extractCoalescedPoints,
  extractPredictedPoints,
  normalizePointerKind,
  type InkEngineParams,
  type PenColorId,
  type PenWidthId,
  type PointerKind,
  type Recorder,
  type StrokeData,
  type StrokeRecording,
  type StrokeSession,
} from '../ink';
import {
  AUTO_STRAIGHTEN_HOLD_MS,
  AUTO_STRAIGHTEN_RADIUS_PX,
  LaserTrail,
  TwoFingerTapDetector,
  cloneElement,
  constrainShapeEnd,
  createShapeElement,
  expandWithGroups,
  getSelectionBox,
  hitTestElement,
  hitTestSegment,
  hitTestSelectionHandle,
  isPenEraserButton,
  isPointInRect,
  pickTopElement,
  recognizeShape,
  resolveBoardShortcut,
  rotateElement,
  scaleElement,
  selectElementsInLasso,
  selectElementsInRect,
  snapAngle,
  translateElement,
  type SelectionBox,
  type SelectionHandle,
  type ShortcutAction,
  type ToolId,
} from '../tools';
import { INITIAL_CAMERA, clampZoom, screenToWorld, zoomAt, zoomBy, type Camera, type Point } from './camera';
import { GestureTracker, wheelPixels, wheelZoomFactor } from './gestures';
import type { Rect } from './grid';
import { drawCommittedLayer, drawOverlayLayer, readPenColors } from './render';
import { createScheduler } from './scheduler';
import { TileCache } from './tiles';
import { fitCanvas, sanitizeDpr, watchDpr, watchSize } from './viewport';

export type BoardMode = 'pen' | 'pan';

export interface BoardUiState {
  tool: ToolId;
  shapeKind: ShapeKind;
  color: PenColorId;
  width: PenWidthId;
  penOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  selectionCount: number;
  /** Dua elemen atau lebih terpilih dan belum satu grup. */
  canGroup: boolean;
  /** Ada elemen terpilih yang tergabung dalam grup. */
  canUngroup: boolean;
  hasClipboard: boolean;
}

export interface CanvasControllerOptions {
  /** Kanvas overlay untuk goresan hidup, seleksi, dan laser. */
  overlayCanvas?: HTMLCanvasElement;
  /** Alat awal. Bawaan 'pen' (atau 'pan' bila panWithOnePointer true). */
  tool?: ToolId;
  mode?: BoardMode;
  panWithOnePointer?: boolean;
  penOnly?: boolean;
  autoStraighten?: boolean;
  enableShortcuts?: boolean;
  color?: PenColorId;
  width?: PenWidthId;
  shapeKind?: ShapeKind;
  inkParams?: Partial<InkEngineParams>;
  /** Pintasan yang butuh keadaan di luar kanvas (halaman, simpan, grafik, sisipkan, layar penuh). */
  onShortcut?: (action: ShortcutAction) => void;
  getDpr?: () => number;
  now?: () => number;
}

export interface CanvasController {
  getCamera(): Camera;
  setCamera(camera: Camera): void;
  subscribe(listener: (camera: Camera) => void): () => void;
  zoomBy(factor: number): void;
  resetCamera(): void;
  /** Muat seluruh isi papan ke layar (kosong: kembali ke 100%). */
  fitAll(): void;
  getTool(): ToolId;
  setTool(tool: ToolId): void;
  getMode(): BoardMode;
  setMode(mode: BoardMode): void;
  getShapeKind(): ShapeKind;
  setShapeKind(kind: ShapeKind): void;
  getWidth(): PenWidthId;
  setWidth(width: PenWidthId): void;
  getPenOnly(): boolean;
  setPenOnly(penOnly: boolean): void;
  getColor(): PenColorId;
  setColor(color: PenColorId): void;
  getInkParams(): InkEngineParams;
  setInkParams(params: Partial<InkEngineParams>): void;
  getElements(): readonly BoardElement[];
  setElements(elements: readonly BoardElement[]): void;
  addElement(element: BoardElement): void;
  getStrokes(): readonly StrokeData[];
  setStrokes(strokes: readonly StrokeData[]): void;
  clearStrokes(): void;
  subscribeStrokes(listener: (strokes: readonly StrokeData[]) => void): () => void;
  /** Elemen pratinjau saat menggeser, mengubah ukuran, atau memutar (kosong bila tidak ada). Untuk lapisan DOM rumus dan video. */
  subscribePreview(listener: (previews: readonly BoardElement[]) => void): () => void;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  copySelection(): number;
  pasteSelection(): number;
  deleteSelection(): boolean;
  clearSelection(): void;
  /** Gabungkan yang terpilih menjadi satu grup (Ctrl+G). Mengembalikan true bila ada perubahan. */
  groupSelection(): boolean;
  /** Lepas grup dari yang terpilih (Ctrl+Shift+G). */
  ungroupSelection(): boolean;
  /** Putar yang terpilih mengelilingi pusat kotak seleksi; dir 1 = searah jarum jam. */
  rotateSelection(dir: 1 | -1, angleRad?: number): boolean;
  getUiState(): BoardUiState;
  subscribeUi(listener: (state: BoardUiState) => void): () => void;
  startRecording(): void;
  stopRecording(): StrokeRecording | null;
  dispose(): void;
}

const ERASER_RADIUS_PX = 12;

function getOverlayContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext('2d', { desynchronized: true }) ?? canvas.getContext('2d');
  } catch {
    return canvas.getContext('2d');
  }
}

type SelectDragState =
  | { kind: 'move'; pointerId: number; startWorld: Point; originals: BoardElement[]; previews: BoardElement[] }
  | {
      kind: 'resize';
      pointerId: number;
      handle: Exclude<SelectionHandle, 'rotate'>;
      origin: Point;
      startBox: Rect;
      originals: BoardElement[];
      previews: BoardElement[];
    }
  | {
      kind: 'rotate';
      pointerId: number;
      center: Point;
      startAngle: number;
      originals: BoardElement[];
      previews: BoardElement[];
    }
  | { kind: 'marquee'; pointerId: number; startWorld: Point; currentWorld: Point; additive: boolean }
  | { kind: 'lasso'; pointerId: number; points: Point[]; additive: boolean };

const isTransformDrag = (drag: SelectDragState | null): drag is Exclude<SelectDragState, { kind: 'marquee' | 'lasso' }> =>
  drag !== null && drag.kind !== 'marquee' && drag.kind !== 'lasso';

/**
 * Mengendalikan dua lapisan kanvas (tersimpan + overlay), riwayat perintah,
 * alat gambar (pena, stabilo, penghapus, pilih, bentuk, luruskan otomatis, laser),
 * gestur kamera, tolak telapak, dan rekaman JSON. Tanpa React.
 */
export function createCanvasController(
  canvas: HTMLCanvasElement,
  options: CanvasControllerOptions = {},
): CanvasController {
  const overlayCanvas = options.overlayCanvas;
  const inputEl = overlayCanvas ?? canvas;
  const getDpr = options.getDpr ?? (() => window.devicePixelRatio);
  const now = options.now ?? (() => Date.now());
  const committedCtx = canvas.getContext('2d');
  const overlayCtx = overlayCanvas ? getOverlayContext(overlayCanvas) : committedCtx;
  const colors = readPenColors(canvas);

  const cameraListeners = new Set<(camera: Camera) => void>();
  const strokeListeners = new Set<(strokes: readonly StrokeData[]) => void>();
  const previewListeners = new Set<(previews: readonly BoardElement[]) => void>();
  let lastPreviewSent: readonly BoardElement[] | null = null;
  const uiListeners = new Set<(state: BoardUiState) => void>();

  const doc = createDocumentStore();
  const tileCache = new TileCache();
  const palmRejection = createPalmRejection({ penOnly: options.penOnly ?? false });
  const gestureTracker = new GestureTracker();
  const twoFingerTap = new TwoFingerTapDetector();
  const laserTrail = new LaserTrail();

  const initialWidth: PenWidthId = options.width ?? 'sedang';
  let camera: Camera = INITIAL_CAMERA;
  let size = { width: 0, height: 0 };
  let dpr = sanitizeDpr(getDpr());
  let tool: ToolId = options.panWithOnePointer ? 'pan' : (options.tool ?? options.mode ?? 'pen');
  let shapeKind: ShapeKind = options.shapeKind ?? 'rect';
  let color: PenColorId = options.color ?? 'hitam';
  let widthId: PenWidthId = initialWidth;
  let inkParams: InkEngineParams = {
    ...DEFAULT_INK_PARAMS,
    size: PEN_WIDTH_VALUES[initialWidth],
    ...options.inkParams,
  };
  const autoStraightenEnabled = options.autoStraighten ?? true;

  let elementSeq = 0;
  const nextId = (prefix: string) => {
    elementSeq += 1;
    return `${prefix}-${elementSeq}`;
  };

  let activeSession: StrokeSession | null = null;
  let activePointerId: number | null = null;
  let activePointerKind: PointerKind | null = null;
  let snappedShape: ShapeElement | null = null;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let holdAnchorScreen: Point | null = null;

  let activeShapeDrag: { pointerId: number; startWorld: Point; shape: ShapeElement } | null = null;
  let activeEraser: { pointerId: number; lastWorld: Point; hitIds: Set<string> } | null = null;
  let activeLaserPointerId: number | null = null;

  let selectedIds = new Set<string>();
  let selectDrag: SelectDragState | null = null;
  let clipboard: BoardElement[] = [];

  let middlePanPointerId: number | null = null;
  let touchTapCamera: Camera | null = null;
  let recorder: Recorder | null = null;

  let committedDirty = true;
  let overlayDirty = true;

  const currentSelectionBox = (): SelectionBox | null => {
    if (selectedIds.size === 0) return null;
    if (isTransformDrag(selectDrag)) {
      return getSelectionBox(selectDrag.previews, camera.zoom);
    }
    const selected = doc.getElements().filter((el) => selectedIds.has(el.id));
    return getSelectionBox(selected, camera.zoom);
  };

  const hiddenIdsForCommitted = (): Set<string> | undefined => {
    const ids = new Set<string>();
    if (activeEraser) {
      for (const id of activeEraser.hitIds) ids.add(id);
    }
    if (isTransformDrag(selectDrag)) {
      for (const el of selectDrag.originals) ids.add(el.id);
    }
    return ids.size > 0 ? ids : undefined;
  };

  const selectedElements = (): BoardElement[] => doc.getElements().filter((el) => selectedIds.has(el.id));

  const groupFlags = (): { canGroup: boolean; canUngroup: boolean } => {
    if (selectedIds.size === 0) return { canGroup: false, canUngroup: false };
    const selected = selectedElements();
    const first = selected[0]?.groupId ?? null;
    const oneGroup = first !== null && selected.every((el) => el.groupId === first);
    return {
      canGroup: selected.length >= 2 && !oneGroup,
      canUngroup: selected.some((el) => Boolean(el.groupId)),
    };
  };

  const getUiState = (): BoardUiState => ({
    tool,
    shapeKind,
    color,
    width: widthId,
    penOnly: palmRejection.getPenOnly(),
    canUndo: doc.canUndo(),
    canRedo: doc.canRedo(),
    selectionCount: selectedIds.size,
    ...groupFlags(),
    hasClipboard: clipboard.length > 0,
  });

  const notifyUi = () => {
    const state = getUiState();
    [...uiListeners].forEach((listener) => {
      listener(state);
    });
  };

  const getStrokeElements = (): StrokeData[] =>
    doc.getElements().filter((el): el is StrokeData => el.kind !== 'shape');

  doc.subscribe(({ dirtyRects }) => {
    if (dirtyRects === 'all') {
      tileCache.clear();
    } else {
      for (const rect of dirtyRects) {
        tileCache.invalidateRect(rect);
      }
    }
    const existingIds = new Set(doc.getElements().map((el) => el.id));
    for (const id of [...selectedIds]) {
      if (!existingIds.has(id)) selectedIds.delete(id);
    }
    const strokeSnapshot = getStrokeElements();
    [...strokeListeners].forEach((listener) => {
      listener(strokeSnapshot);
    });
    committedDirty = true;
    overlayDirty = true;
    notifyPreview();
    notifyUi();
  });

  const drawFrame = () => {
    if (size.width === 0 || size.height === 0) return;
    const hiddenIds = hiddenIdsForCommitted();
    const elements = doc.getElements();
    const previewElements = isTransformDrag(selectDrag) ? selectDrag.previews : undefined;
    const lassoPoints = selectDrag?.kind === 'lasso' ? selectDrag.points : null;
    const marqueeRect =
      selectDrag?.kind === 'marquee'
        ? {
            left: selectDrag.startWorld.x,
            top: selectDrag.startWorld.y,
            right: selectDrag.currentWorld.x,
            bottom: selectDrag.currentWorld.y,
          }
        : null;

    if (overlayCanvas) {
      if (committedDirty && committedCtx) {
        drawCommittedLayer(committedCtx, camera, size, dpr, elements, colors, tileCache, hiddenIds);
        committedDirty = false;
      }
      if (overlayDirty && overlayCtx) {
        const laserActive = drawOverlayLayer(
          overlayCtx,
          camera,
          size,
          dpr,
          {
            liveSession: activeSession,
            snappedShape,
            liveShape: activeShapeDrag?.shape ?? null,
            previewElements,
            selectionBox: currentSelectionBox(),
            marqueeRect,
            lassoPoints,
            laserTrail,
            nowMs: now(),
          },
          colors,
        );
        overlayDirty = false;
        if (laserActive) {
          requestOverlay();
        }
      }
    } else if ((committedDirty || overlayDirty) && committedCtx) {
      drawCommittedLayer(committedCtx, camera, size, dpr, elements, colors, tileCache, hiddenIds);
      if (activeSession || snappedShape || activeShapeDrag || previewElements || currentSelectionBox() || marqueeRect || lassoPoints) {
        drawOverlayLayer(
          committedCtx,
          camera,
          size,
          dpr,
          {
            liveSession: activeSession,
            snappedShape,
            liveShape: activeShapeDrag?.shape ?? null,
            previewElements,
            selectionBox: currentSelectionBox(),
            marqueeRect,
            lassoPoints,
            laserTrail,
            nowMs: now(),
          },
          colors,
        );
      }
      committedDirty = false;
      overlayDirty = false;
    }
  };

  const scheduler = createScheduler(
    drawFrame,
    (callback) => requestAnimationFrame(callback),
    (handle) => {
      cancelAnimationFrame(handle);
    },
  );

  function requestCommitted() {
    committedDirty = true;
    scheduler.request();
  }

  function notifyPreview() {
    const next = isTransformDrag(selectDrag) ? selectDrag.previews : null;
    if (next === lastPreviewSent) return;
    lastPreviewSent = next;
    [...previewListeners].forEach((listener) => {
      listener(next ?? []);
    });
  }

  function requestOverlay() {
    notifyPreview();
    overlayDirty = true;
    scheduler.request();
  }

  const refit = () => {
    dpr = sanitizeDpr(getDpr());
    fitCanvas(canvas, size.width, size.height, dpr);
    if (overlayCanvas) {
      fitCanvas(overlayCanvas, size.width, size.height, dpr);
    }
    tileCache.clear();
    committedDirty = true;
    overlayDirty = true;
    scheduler.cancel();
    drawFrame();
  };

  const setCamera = (next: Camera) => {
    camera = next;
    [...cameraListeners].forEach((listener) => {
      listener(next);
    });
    committedDirty = true;
    if (
      activeSession ||
      snappedShape ||
      activeShapeDrag ||
      selectDrag ||
      selectedIds.size > 0 ||
      laserTrail.getPoints().length > 0
    ) {
      overlayDirty = true;
    }
    scheduler.request();
  };

  const clearHoldTimer = () => {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    holdAnchorScreen = null;
  };

  const scheduleAutoStraighten = (screenPt: Point) => {
    if (!autoStraightenEnabled || !activeSession) return;
    if (holdAnchorScreen && Math.hypot(screenPt.x - holdAnchorScreen.x, screenPt.y - holdAnchorScreen.y) <= AUTO_STRAIGHTEN_RADIUS_PX) {
      return;
    }
    clearHoldTimer();
    holdAnchorScreen = screenPt;
    const session = activeSession;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      if (activeSession !== session || snappedShape) return;
      const recognized = recognizeShape(session.getPreviewPoints());
      if (!recognized) return;
      snappedShape = createShapeElement({
        id: session.id,
        shape: recognized.shape,
        color: session.color,
        size: inkParams.size,
        x1: recognized.x1,
        y1: recognized.y1,
        x2: recognized.x2,
        y2: recognized.y2,
      });
      requestOverlay();
    }, AUTO_STRAIGHTEN_HOLD_MS);
  };

  const cancelActiveStroke = () => {
    clearHoldTimer();
    if (activeSession && activePointerId !== null && activePointerKind !== null) {
      recorder?.recordCancel(activePointerId, activePointerKind);
    }
    activeSession = null;
    activePointerId = null;
    activePointerKind = null;
    snappedShape = null;
    requestOverlay();
  };

  const cancelAllActiveInteractions = () => {
    cancelActiveStroke();
    activeShapeDrag = null;
    if (activeEraser) {
      for (const el of doc.getElements()) {
        if (activeEraser.hitIds.has(el.id)) tileCache.invalidateRect(el.bounds);
      }
      activeEraser = null;
      requestCommitted();
    }
    if (isTransformDrag(selectDrag)) {
      for (const el of selectDrag.originals) tileCache.invalidateRect(el.bounds);
      requestCommitted();
    }
    selectDrag = null;
    activeLaserPointerId = null;
    requestOverlay();
  };

  const localPoint = (e: { clientX: number; clientY: number }): Point => {
    const rect = inputEl.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const capture = (pointerId: number) => {
    try {
      inputEl.setPointerCapture(pointerId);
    } catch {
      // pointer tidak aktif
    }
  };

  const release = (pointerId: number) => {
    try {
      inputEl.releasePointerCapture(pointerId);
    } catch {
      // sudah dilepas
    }
  };

  const eraseSegment = (from: Point, to: Point) => {
    if (!activeEraser) return;
    const radiusWorld = ERASER_RADIUS_PX / camera.zoom;
    const hits = hitTestSegment(doc.getElements(), from, to, radiusWorld);
    let changed = false;
    for (const el of hits) {
      if (!activeEraser.hitIds.has(el.id)) {
        activeEraser.hitIds.add(el.id);
        tileCache.invalidateRect(el.bounds);
        changed = true;
      }
    }
    activeEraser.lastWorld = to;
    if (changed) requestCommitted();
  };

  const startEraser = (pointerId: number, worldPt: Point) => {
    activeEraser = { pointerId, lastWorld: worldPt, hitIds: new Set() };
    capture(pointerId);
    eraseSegment(worldPt, worldPt);
  };

  const startSelectPointer = (pointerId: number, worldPt: Point, shiftKey: boolean, lasso: boolean) => {
    const box = currentSelectionBox();
    if (box) {
      const handle = hitTestSelectionHandle(box, worldPt, camera.zoom);
      const selected = doc.getElements().filter((el) => selectedIds.has(el.id));
      if (handle === 'rotate') {
        for (const el of selected) tileCache.invalidateRect(el.bounds);
        selectDrag = {
          kind: 'rotate',
          pointerId,
          center: box.center,
          startAngle: Math.atan2(worldPt.y - box.center.y, worldPt.x - box.center.x),
          originals: selected,
          previews: selected,
        };
        capture(pointerId);
        requestCommitted();
        requestOverlay();
        return;
      }
      if (handle) {
        const opposite: Record<Exclude<SelectionHandle, 'rotate'>, Point> = {
          nw: box.handles.se,
          ne: box.handles.sw,
          se: box.handles.nw,
          sw: box.handles.ne,
        };
        for (const el of selected) tileCache.invalidateRect(el.bounds);
        selectDrag = {
          kind: 'resize',
          pointerId,
          handle,
          origin: opposite[handle],
          startBox: box.rect,
          originals: selected,
          previews: selected,
        };
        capture(pointerId);
        requestCommitted();
        requestOverlay();
        return;
      }
      // Lasso: menekan area kosong di dalam kotak seleksi memulai lasso baru; geser hanya dari elemen terpilih.
      const insideMovable = lasso
        ? selected.some((el) => hitTestElement(el, worldPt, 8 / camera.zoom))
        : isPointInRect(worldPt, box.rect, 6 / camera.zoom);
      if (insideMovable) {
        for (const el of selected) tileCache.invalidateRect(el.bounds);
        selectDrag = {
          kind: 'move',
          pointerId,
          startWorld: worldPt,
          originals: selected,
          previews: selected,
        };
        capture(pointerId);
        requestCommitted();
        requestOverlay();
        return;
      }
    }

    const hit = lasso ? null : pickTopElement(doc.getElements(), worldPt, 8 / camera.zoom);
    if (hit) {
      const members = expandWithGroups(doc.getElements(), [hit]);
      if (shiftKey) {
        const remove = selectedIds.has(hit.id);
        for (const m of members) {
          if (remove) selectedIds.delete(m.id);
          else selectedIds.add(m.id);
        }
      } else if (!selectedIds.has(hit.id)) {
        selectedIds = new Set(members.map((m) => m.id));
      }
      const selected = doc.getElements().filter((el) => selectedIds.has(el.id));
      for (const el of selected) tileCache.invalidateRect(el.bounds);
      selectDrag = {
        kind: 'move',
        pointerId,
        startWorld: worldPt,
        originals: selected,
        previews: selected,
      };
      capture(pointerId);
      notifyUi();
      requestCommitted();
      requestOverlay();
      return;
    }

    if (!shiftKey) {
      selectedIds.clear();
      notifyUi();
    }
    if (lasso) {
      selectDrag = { kind: 'lasso', pointerId, points: [worldPt], additive: shiftKey };
      capture(pointerId);
      requestOverlay();
      return;
    }
    selectDrag = {
      kind: 'marquee',
      pointerId,
      startWorld: worldPt,
      currentWorld: worldPt,
      additive: shiftKey,
    };
    capture(pointerId);
    requestOverlay();
  };

  const onPointerDown = (e: PointerEvent) => {
    const kind = normalizePointerKind(e.pointerType);
    const local = localPoint(e);

    if (kind === 'mouse' && e.button === 1) {
      middlePanPointerId = e.pointerId;
      gestureTracker.down(e.pointerId, local);
      capture(e.pointerId);
      return;
    }

    if (isPenEraserButton(e)) {
      const worldPt = screenToWorld(camera, local);
      startEraser(e.pointerId, worldPt);
      return;
    }

    if (kind === 'mouse' && e.button !== 0) return;

    if (kind === 'touch') {
      if (gestureTracker.count === 0) touchTapCamera = camera;
      twoFingerTap.onDown(e.pointerId, local, e.timeStamp);
    }

    if (tool === 'pan') {
      if (kind === 'touch') {
        const decision = palmRejection.onPointerDown({
          pointerId: e.pointerId,
          pointerType: kind,
          timeMs: e.timeStamp,
          width: e.width,
          height: e.height,
        });
        if (decision.action === 'ignore') return;
      }
      gestureTracker.down(e.pointerId, local);
      capture(e.pointerId);
      return;
    }

    const decision = palmRejection.onPointerDown({
      pointerId: e.pointerId,
      pointerType: kind,
      timeMs: e.timeStamp,
      width: e.width,
      height: e.height,
    });
    if (decision.action === 'ignore') return;

    if (decision.action === 'gesture') {
      gestureTracker.down(e.pointerId, local);
      capture(e.pointerId);
      return;
    }

    if (decision.cancelTouchIds.length > 0) {
      if (activePointerId !== null && decision.cancelTouchIds.includes(activePointerId)) {
        cancelActiveStroke();
      }
      for (const id of decision.cancelTouchIds) gestureTracker.up(id);
    }

    // Jika jari kedua menyentuh, batalkan aksi sentuh sementara dan beralih ke gestur 2 jari.
    if (kind === 'touch' && (gestureTracker.count >= 1 || (activeSession && activePointerKind === 'touch'))) {
      if (activeSession && activePointerKind === 'touch') cancelActiveStroke();
      if (activeShapeDrag) {
        activeShapeDrag = null;
        requestOverlay();
      }
      if (activeEraser) {
        for (const el of doc.getElements()) {
          if (activeEraser.hitIds.has(el.id)) tileCache.invalidateRect(el.bounds);
        }
        activeEraser = null;
        requestCommitted();
      }
      gestureTracker.down(e.pointerId, local);
      capture(e.pointerId);
      return;
    }

    if (kind === 'touch') {
      gestureTracker.down(e.pointerId, local);
    }

    const worldPt = screenToWorld(camera, local);

    if (tool === 'eraser') {
      startEraser(e.pointerId, worldPt);
      return;
    }

    if (tool === 'laser') {
      activeLaserPointerId = e.pointerId;
      laserTrail.add(worldPt.x, worldPt.y, now());
      capture(e.pointerId);
      requestOverlay();
      return;
    }

    if (tool === 'shape') {
      const id = nextId('b');
      activeShapeDrag = {
        pointerId: e.pointerId,
        startWorld: worldPt,
        shape: createShapeElement({
          id,
          shape: shapeKind,
          color,
          size: inkParams.size,
          x1: worldPt.x,
          y1: worldPt.y,
          x2: worldPt.x,
          y2: worldPt.y,
        }),
      };
      capture(e.pointerId);
      requestOverlay();
      return;
    }

    if (tool === 'select' || tool === 'lasso') {
      startSelectPointer(e.pointerId, worldPt, e.shiftKey, tool === 'lasso');
      return;
    }

    // tool === 'pen' || tool === 'highlighter'
    if (activeSession) return;
    const rect = inputEl.getBoundingClientRect();
    const samples = extractCoalescedPoints(e, rect);
    const strokeTool = tool === 'highlighter' ? 'highlighter' : 'pen';
    const session = createStrokeSession({
      id: nextId('g'),
      color,
      tool: strokeTool,
      pointerType: kind,
      initialPressure: samples[0]?.pressure ?? e.pressure,
      params: inkParams,
    });
    session.addSamples(samples, camera);
    recorder?.recordDown(e.pointerId, kind, samples);

    activeSession = session;
    activePointerId = e.pointerId;
    activePointerKind = kind;
    snappedShape = null;
    capture(e.pointerId);
    scheduleAutoStraighten(local);
    requestOverlay();
  };

  const onPointerMove = (e: PointerEvent) => {
    const local = localPoint(e);
    const kind = normalizePointerKind(e.pointerType);
    if (kind === 'touch') {
      twoFingerTap.onMove(e.pointerId, local);
    }

    if (activeEraser && activeEraser.pointerId === e.pointerId) {
      eraseSegment(activeEraser.lastWorld, screenToWorld(camera, local));
      return;
    }

    if (activeLaserPointerId === e.pointerId) {
      const worldPt = screenToWorld(camera, local);
      laserTrail.add(worldPt.x, worldPt.y, now());
      requestOverlay();
      return;
    }

    if (activeShapeDrag && activeShapeDrag.pointerId === e.pointerId) {
      const endWorld = constrainShapeEnd(
        activeShapeDrag.shape.shape,
        activeShapeDrag.startWorld,
        screenToWorld(camera, local),
        e.shiftKey,
      );
      activeShapeDrag = {
        ...activeShapeDrag,
        shape: createShapeElement({
          id: activeShapeDrag.shape.id,
          shape: activeShapeDrag.shape.shape,
          color: activeShapeDrag.shape.color,
          size: activeShapeDrag.shape.size,
          x1: activeShapeDrag.startWorld.x,
          y1: activeShapeDrag.startWorld.y,
          x2: endWorld.x,
          y2: endWorld.y,
        }),
      };
      requestOverlay();
      return;
    }

    if (selectDrag && selectDrag.pointerId === e.pointerId) {
      const worldPt = screenToWorld(camera, local);
      if (selectDrag.kind === 'move') {
        const dx = worldPt.x - selectDrag.startWorld.x;
        const dy = worldPt.y - selectDrag.startWorld.y;
        selectDrag = {
          ...selectDrag,
          previews: selectDrag.originals.map((el) => translateElement(el, dx, dy)),
        };
      } else if (selectDrag.kind === 'resize') {
        const { startBox, origin, handle } = selectDrag;
        const startW = (handle === 'nw' || handle === 'sw' ? startBox.left : startBox.right) - origin.x;
        const startH = (handle === 'nw' || handle === 'ne' ? startBox.top : startBox.bottom) - origin.y;
        const rawSx = Math.abs(startW) > 4 ? (worldPt.x - origin.x) / startW : 1;
        const rawSy = Math.abs(startH) > 4 ? (worldPt.y - origin.y) / startH : 1;
        const sx = Math.max(0.1, rawSx);
        const sy = e.shiftKey ? sx : Math.max(0.1, rawSy);
        selectDrag = {
          ...selectDrag,
          previews: selectDrag.originals.map((el) => scaleElement(el, origin, sx, sy)),
        };
      } else if (selectDrag.kind === 'rotate') {
        const { center, startAngle } = selectDrag;
        const raw = Math.atan2(worldPt.y - center.y, worldPt.x - center.x) - startAngle;
        const angle = e.shiftKey ? snapAngle(raw) : raw;
        selectDrag = {
          ...selectDrag,
          previews: selectDrag.originals.map((el) => rotateElement(el, center, angle)),
        };
      } else if (selectDrag.kind === 'lasso') {
        const last = selectDrag.points[selectDrag.points.length - 1];
        if (Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 2 / camera.zoom) {
          selectDrag = { ...selectDrag, points: [...selectDrag.points, worldPt] };
        }
      } else {
        selectDrag = { ...selectDrag, currentWorld: worldPt };
      }
      requestOverlay();
      return;
    }

    if (activeSession && activePointerId === e.pointerId) {
      const rect = inputEl.getBoundingClientRect();
      const samples = extractCoalescedPoints(e, rect);
      const predicted = extractPredictedPoints(e, rect);
      if (snappedShape) {
        const worldPt = screenToWorld(camera, local);
        snappedShape = createShapeElement({
          id: snappedShape.id,
          shape: snappedShape.shape,
          color: snappedShape.color,
          size: snappedShape.size,
          x1: snappedShape.x1,
          y1: snappedShape.y1,
          x2: worldPt.x,
          y2: worldPt.y,
        });
      } else {
        activeSession.addSamples(samples, camera);
        activeSession.setPredicted(predicted, camera);
        scheduleAutoStraighten(local);
      }
      recorder?.recordMove(e.pointerId, activePointerKind ?? 'mouse', samples, predicted);
      if (activePointerKind === 'touch') {
        const last = samples[samples.length - 1];
        if (last) gestureTracker.move(e.pointerId, { x: last.x, y: last.y }, camera, false);
      }
      requestOverlay();
      return;
    }

    if (gestureTracker.count === 0) return;
    const allowOnePointerPan = tool === 'pan' || middlePanPointerId === e.pointerId;
    const next = gestureTracker.move(e.pointerId, local, camera, allowOnePointerPan);
    if (next !== camera) setCamera(next);
  };

  const onPointerEnd = (e: PointerEvent) => {
    const kind = normalizePointerKind(e.pointerType);
    palmRejection.onPointerUpOrCancel(e.pointerId, kind, e.timeStamp);
    gestureTracker.up(e.pointerId);
    if (middlePanPointerId === e.pointerId) middlePanPointerId = null;
    release(e.pointerId);

    if (kind === 'touch') {
      if (e.type === 'pointercancel') {
        twoFingerTap.onCancel();
        touchTapCamera = null;
      } else if (twoFingerTap.onUp(e.pointerId, e.timeStamp)) {
        if (touchTapCamera) setCamera(touchTapCamera);
        touchTapCamera = null;
        undo();
        return;
      } else if (gestureTracker.count === 0) {
        touchTapCamera = null;
      }
    }

    if (activeEraser && activeEraser.pointerId === e.pointerId) {
      const hitIds = activeEraser.hitIds;
      activeEraser = null;
      if (e.type === 'pointerup' && hitIds.size > 0) {
        doc.execute(createRemoveCommand(hitIds, 'hapus'));
      } else {
        for (const el of doc.getElements()) {
          if (hitIds.has(el.id)) tileCache.invalidateRect(el.bounds);
        }
        requestCommitted();
      }
      return;
    }

    if (activeLaserPointerId === e.pointerId) {
      activeLaserPointerId = null;
      requestOverlay();
      return;
    }

    if (activeShapeDrag && activeShapeDrag.pointerId === e.pointerId) {
      const shape = activeShapeDrag.shape;
      activeShapeDrag = null;
      if (e.type === 'pointerup' && Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) >= 2) {
        doc.execute(createAddCommand([shape], 'bentuk'));
      } else {
        requestOverlay();
      }
      return;
    }

    if (selectDrag && selectDrag.pointerId === e.pointerId) {
      const finishedDrag = selectDrag;
      selectDrag = null;
      if (finishedDrag.kind === 'marquee') {
        if (e.type === 'pointerup') {
          const hits = expandWithGroups(
            doc.getElements(),
            selectElementsInRect(doc.getElements(), {
              left: finishedDrag.startWorld.x,
              top: finishedDrag.startWorld.y,
              right: finishedDrag.currentWorld.x,
              bottom: finishedDrag.currentWorld.y,
            }),
          );
          if (!finishedDrag.additive) selectedIds.clear();
          for (const h of hits) selectedIds.add(h.id);
          notifyUi();
        }
        requestOverlay();
        return;
      }

      if (finishedDrag.kind === 'lasso') {
        if (e.type === 'pointerup') {
          const xs = finishedDrag.points.map((p) => p.x);
          const ys = finishedDrag.points.map((p) => p.y);
          const tiny =
            Math.max(...xs) - Math.min(...xs) < 5 / camera.zoom && Math.max(...ys) - Math.min(...ys) < 5 / camera.zoom;
          let hits: BoardElement[];
          if (tiny) {
            // Ketukan tanpa lingkaran: pilih elemen teratas di titik itu.
            const tapped = pickTopElement(doc.getElements(), finishedDrag.points[0], 8 / camera.zoom);
            hits = tapped ? [tapped] : [];
          } else {
            hits = selectElementsInLasso(doc.getElements(), finishedDrag.points);
          }
          hits = expandWithGroups(doc.getElements(), hits);
          if (!finishedDrag.additive) selectedIds.clear();
          for (const h of hits) selectedIds.add(h.id);
          notifyUi();
        }
        requestOverlay();
        return;
      }

      if (e.type === 'pointerup') {
        const patches: ElementPatch[] = finishedDrag.originals.map((before, idx) => ({
          before,
          after: finishedDrag.previews[idx],
        }));
        const changed = patches.some((p) => p.before !== p.after);
        if (changed) {
          doc.execute(createUpdateCommand(patches, 'ubah'));
        } else {
          for (const el of finishedDrag.originals) tileCache.invalidateRect(el.bounds);
          requestCommitted();
          requestOverlay();
        }
      } else {
        for (const el of finishedDrag.originals) tileCache.invalidateRect(el.bounds);
        requestCommitted();
        requestOverlay();
      }
      return;
    }

    if (!activeSession || activePointerId !== e.pointerId) return;

    clearHoldTimer();
    if (e.type === 'pointercancel') {
      cancelActiveStroke();
      return;
    }

    const rect = inputEl.getBoundingClientRect();
    const samples = extractCoalescedPoints(e, rect);
    if (!snappedShape && samples.length > 0) {
      activeSession.addSamples(samples, camera);
      activeSession.flush(camera);
    }
    recorder?.recordUp(e.pointerId, activePointerKind ?? kind, samples);

    const committedElement: BoardElement | null = snappedShape ?? activeSession.finish();
    activeSession = null;
    activePointerId = null;
    activePointerKind = null;
    snappedShape = null;

    if (committedElement) {
      doc.execute(createAddCommand([committedElement], 'goresan'));
    } else {
      requestOverlay();
    }
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const factor = wheelZoomFactor(wheelPixels(e.deltaMode, e.deltaY));
      setCamera(zoomAt(camera, localPoint(e), camera.zoom * factor));
    } else {
      const dx = -wheelPixels(e.deltaMode, e.deltaX);
      const dy = -wheelPixels(e.deltaMode, e.deltaY);
      setCamera({ ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom });
    }
  };

  const onContextMenu = (e: Event) => {
    e.preventDefault();
  };

  function undo(): boolean {
    const dirty = doc.undo();
    if (!dirty) return false;
    requestCommitted();
    requestOverlay();
    return true;
  }

  function redo(): boolean {
    const dirty = doc.redo();
    if (!dirty) return false;
    requestCommitted();
    requestOverlay();
    return true;
  }

  function copySelection(): number {
    if (selectedIds.size === 0) return 0;
    clipboard = doc.getElements().filter((el) => selectedIds.has(el.id));
    notifyUi();
    return clipboard.length;
  }

  function pasteSelection(): number {
    if (clipboard.length === 0) return 0;
    const groupMap = new Map<string, string>();
    const clones = clipboard.map((el) => {
      const clone = cloneElement(el, nextId('t'), 24, 24);
      if (!el.groupId) return clone;
      let gid = groupMap.get(el.groupId);
      if (!gid) {
        gid = newGroupId();
        groupMap.set(el.groupId, gid);
      }
      return { ...clone, groupId: gid } as BoardElement;
    });
    doc.execute(createAddCommand(clones, 'tempel'));
    selectedIds = new Set(clones.map((el) => el.id));
    // Geser clipboard juga agar tempel berulang bertingkat rapi
    clipboard = clones;
    notifyUi();
    requestOverlay();
    return clones.length;
  }

  function deleteSelection(): boolean {
    if (selectedIds.size === 0) return false;
    const ids = new Set(selectedIds);
    selectedIds.clear();
    doc.execute(createRemoveCommand(ids, 'hapus'));
    return true;
  }

  function clearSelection(): void {
    if (selectedIds.size === 0) return;
    selectedIds.clear();
    notifyUi();
    requestOverlay();
  }

  function setTool(next: ToolId): void {
    if (tool === next) return;
    cancelAllActiveInteractions();
    if (next !== 'select' && next !== 'lasso' && selectedIds.size > 0) {
      selectedIds.clear();
    }
    tool = next;
    notifyUi();
    requestOverlay();
  }

  /** Ketuk L = laser nyala/mati; tahan lebih lama dari ini = laser sementara. */
  const LASER_HOLD_MS = 350;
  const NUDGE_PX = 10;
  const NUDGE_FAR_PX = 50;
  const PEN_WIDTH_ORDER: readonly PenWidthId[] = ['tipis', 'sedang', 'tebal'];
  let laserReturn: ToolId | null = null;
  let laserKeyAt: number | null = null;
  let spaceReturn: ToolId | null = null;

  function setColorInternal(next: PenColorId): void {
    color = next;
    notifyUi();
  }

  function setWidthInternal(next: PenWidthId): void {
    widthId = next;
    inkParams = { ...inkParams, size: PEN_WIDTH_VALUES[next] };
    notifyUi();
  }

  function selectAll(): void {
    const ids = doc.getElements().map((el) => el.id);
    if (ids.length === 0) return;
    if (tool !== 'lasso') setTool('select');
    selectedIds = new Set(ids);
    notifyUi();
    requestOverlay();
  }

  function newGroupId(): string {
    elementSeq += 1;
    return `grp-${now().toString(36)}-${elementSeq}`;
  }

  function groupSelection(): boolean {
    const selected = selectedElements();
    if (selected.length < 2) return false;
    const first = selected[0].groupId ?? null;
    if (first !== null && selected.every((el) => el.groupId === first)) return false;
    const gid = newGroupId();
    const patches: ElementPatch[] = selected.map((before) => ({
      before,
      after: { ...before, groupId: gid, version: before.version + 1 } as BoardElement,
    }));
    doc.execute(createUpdateCommand(patches, 'grup'));
    return true;
  }

  function ungroupSelection(): boolean {
    const patches: ElementPatch[] = selectedElements()
      .filter((el) => Boolean(el.groupId))
      .map((before) => ({
        before,
        after: { ...before, groupId: null, version: before.version + 1 } as BoardElement,
      }));
    if (patches.length === 0) return false;
    doc.execute(createUpdateCommand(patches, 'lepas grup'));
    return true;
  }

  function rotateSelection(dir: 1 | -1, angleRad = Math.PI / 2): boolean {
    const selected = selectedElements();
    const box = getSelectionBox(selected, camera.zoom);
    if (!box) return false;
    const angle = dir * angleRad;
    const patches: ElementPatch[] = selected.map((before) => ({
      before,
      after: rotateElement(before, box.center, angle),
    }));
    doc.execute(createUpdateCommand(patches, 'putar'));
    return true;
  }

  function nudgeSelection(dx: number, dy: number): void {
    if (selectedIds.size === 0) return;
    const patches: ElementPatch[] = doc
      .getElements()
      .filter((el) => selectedIds.has(el.id))
      .map((before) => ({ before, after: translateElement(before, dx, dy) }));
    if (patches.length === 0) return;
    doc.execute(createUpdateCommand(patches, 'geser'));
  }

  function toggleLaserKey(): void {
    if (tool === 'laser') {
      setTool(laserReturn ?? 'pen');
      laserReturn = null;
      laserKeyAt = null;
      return;
    }
    laserReturn = tool;
    laserKeyAt = now();
    setTool('laser');
  }

  function releaseLaserKey(): void {
    if (laserKeyAt === null) return;
    const heldMs = now() - laserKeyAt;
    laserKeyAt = null;
    if (heldMs >= LASER_HOLD_MS && tool === 'laser') {
      setTool(laserReturn ?? 'pen');
      laserReturn = null;
    }
  }

  function releaseSpace(): void {
    if (spaceReturn === null) return;
    const back = spaceReturn;
    spaceReturn = null;
    if (tool === 'pan') setTool(back);
  }

  /** Ruang yang dipakai toolbar (atas), pil simpan (bawah), dan kontrol di tepi, dalam piksel layar. */
  const FIT_MARGIN = { top: 112, bottom: 80, left: 48, right: 72 };
  const FIT_MAX_ZOOM = 2;

  function fitAll(): void {
    const elements = doc.getElements();
    if (elements.length === 0 || size.width <= 0 || size.height <= 0) {
      setCamera(INITIAL_CAMERA);
      return;
    }
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const el of elements) {
      left = Math.min(left, el.bounds.left);
      top = Math.min(top, el.bounds.top);
      right = Math.max(right, el.bounds.right);
      bottom = Math.max(bottom, el.bounds.bottom);
    }
    const m = FIT_MARGIN;
    const availW = Math.max(1, size.width - m.left - m.right);
    const availH = Math.max(1, size.height - m.top - m.bottom);
    const contentW = Math.max(1, right - left);
    const contentH = Math.max(1, bottom - top);
    const zoom = clampZoom(Math.min(FIT_MAX_ZOOM, availW / contentW, availH / contentH));
    const centerX = m.left + availW / 2;
    const centerY = m.top + availH / 2;
    setCamera({
      x: (left + right) / 2 - centerX / zoom,
      y: (top + bottom) / 2 - centerY / zoom,
      zoom,
    });
  }

  /** Angka warna saat ada yang terpilih mewarnai yang terpilih (goresan, bentuk, rumus). */
  function recolorSelection(next: PenColorId): boolean {
    if (selectedIds.size === 0) return false;
    const patches: ElementPatch[] = [];
    for (const before of doc.getElements()) {
      if (!selectedIds.has(before.id) || !('color' in before) || before.color === next) continue;
      patches.push({ before, after: { ...before, color: next, version: before.version + 1 } as BoardElement });
    }
    if (patches.length > 0) doc.execute(createUpdateCommand(patches, 'warna'));
    return true;
  }

  const isModalOpen = (): boolean =>
    typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]') !== null;

  const onKeyDown = (e: KeyboardEvent) => {
    const action = resolveBoardShortcut(e);
    if (!action) return;
    // Dialog terbuka: pintasan papan jangan menyentuh papan di bawahnya. Simpan dan bantuan (?) tetap jalan.
    if (isModalOpen() && action.type !== 'save' && action.type !== 'help') return;
    e.preventDefault();
    switch (action.type) {
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'copy':
        copySelection();
        break;
      case 'cut':
        if (copySelection() > 0) deleteSelection();
        break;
      case 'paste':
        pasteSelection();
        break;
      case 'duplicate':
        if (copySelection() > 0) pasteSelection();
        break;
      case 'selectAll':
        selectAll();
        break;
      case 'group':
        groupSelection();
        break;
      case 'ungroup':
        ungroupSelection();
        break;
      case 'rotate':
        rotateSelection(action.dir);
        break;
      case 'delete':
        deleteSelection();
        break;
      case 'escape':
        cancelAllActiveInteractions();
        clearSelection();
        break;
      case 'tool':
        setTool(action.tool);
        break;
      case 'color': {
        const next = PEN_COLORS[action.index];
        if (!next) break;
        if (!recolorSelection(next)) setColorInternal(next);
        break;
      }
      case 'fitAll':
        fitAll();
        break;
      case 'width': {
        const at = PEN_WIDTH_ORDER.indexOf(widthId);
        const next = PEN_WIDTH_ORDER[Math.min(PEN_WIDTH_ORDER.length - 1, Math.max(0, at + action.delta))];
        if (next && next !== widthId) setWidthInternal(next);
        break;
      }
      case 'zoom':
        if (action.dir === 'reset') setCamera(INITIAL_CAMERA);
        else setCamera(zoomBy(camera, { x: size.width / 2, y: size.height / 2 }, action.dir === 'in' ? 1.25 : 1 / 1.25));
        break;
      case 'laser':
        if (!e.repeat) toggleLaserKey();
        break;
      case 'holdPan':
        if (!e.repeat && spaceReturn === null && tool !== 'pan') {
          spaceReturn = tool;
          setTool('pan');
        }
        break;
      case 'arrow':
        if (selectedIds.size > 0) {
          const step = (action.far ? NUDGE_FAR_PX : NUDGE_PX) / camera.zoom;
          nudgeSelection(action.dx * step, action.dy * step);
        } else if (action.dx !== 0 && !e.repeat) {
          options.onShortcut?.({ type: 'page', dir: action.dx > 0 ? 1 : -1 });
        }
        break;
      case 'save':
      case 'page':
      case 'newPage':
      case 'graph':
      case 'insert':
      case 'fullscreen':
      case 'help':
        if (!e.repeat) options.onShortcut?.(action);
        break;
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (key === 'l') releaseLaserKey();
    else if (key === ' ' || key === 'spacebar') releaseSpace();
  };

  const onWindowBlur = () => {
    releaseSpace();
    laserKeyAt = null;
  };

  inputEl.addEventListener('pointerdown', onPointerDown);
  inputEl.addEventListener('pointermove', onPointerMove);
  inputEl.addEventListener('pointerup', onPointerEnd);
  inputEl.addEventListener('pointercancel', onPointerEnd);
  inputEl.addEventListener('wheel', onWheel, { passive: false });
  inputEl.addEventListener('contextmenu', onContextMenu);

  const shortcutsEnabled = options.enableShortcuts ?? Boolean(overlayCanvas);
  if (shortcutsEnabled) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
  }

  const stopSize = watchSize(canvas, (width, height) => {
    size = { width, height };
    refit();
  });
  const stopDpr = watchDpr(refit);

  return {
    getCamera: () => camera,
    setCamera,
    subscribe(listener) {
      cameraListeners.add(listener);
      return () => {
        cameraListeners.delete(listener);
      };
    },
    zoomBy(factor) {
      setCamera(zoomBy(camera, { x: size.width / 2, y: size.height / 2 }, factor));
    },
    resetCamera() {
      setCamera(INITIAL_CAMERA);
    },
    fitAll,
    getTool: () => tool,
    setTool,
    getMode: () => (tool === 'pan' ? 'pan' : 'pen'),
    setMode(next) {
      setTool(next);
    },
    getShapeKind: () => shapeKind,
    setShapeKind(kind) {
      shapeKind = kind;
      notifyUi();
    },
    getWidth: () => widthId,
    setWidth(next) {
      widthId = next;
      inkParams = { ...inkParams, size: PEN_WIDTH_VALUES[next] };
      notifyUi();
    },
    getPenOnly: () => palmRejection.getPenOnly(),
    setPenOnly(penOnly) {
      palmRejection.setPenOnly(penOnly);
      notifyUi();
    },
    getColor: () => color,
    setColor(next) {
      color = next;
      notifyUi();
    },
    getInkParams: () => ({ ...inkParams }),
    setInkParams(next) {
      inkParams = { ...inkParams, ...next };
    },
    getElements: () => doc.getElements(),
    setElements(next) {
      selectedIds.clear();
      doc.replaceAll(next);
      requestCommitted();
      requestOverlay();
    },
    addElement(element) {
      doc.execute(createAddCommand([element], 'sisipkan'));
    },
    getStrokes: getStrokeElements,
    setStrokes(next) {
      selectedIds.clear();
      doc.replaceAll(next);
      requestCommitted();
      requestOverlay();
    },
    clearStrokes() {
      const current = doc.getElements();
      cancelAllActiveInteractions();
      selectedIds.clear();
      if (current.length > 0) {
        doc.execute(createRemoveCommand(new Set(current.map((el) => el.id)), 'bersihkan'));
      }
    },
    subscribePreview(listener) {
      previewListeners.add(listener);
      return () => {
        previewListeners.delete(listener);
      };
    },
    subscribeStrokes(listener) {
      strokeListeners.add(listener);
      return () => {
        strokeListeners.delete(listener);
      };
    },
    undo,
    redo,
    canUndo: () => doc.canUndo(),
    canRedo: () => doc.canRedo(),
    copySelection,
    pasteSelection,
    deleteSelection,
    clearSelection,
    groupSelection,
    ungroupSelection,
    rotateSelection,
    getUiState,
    subscribeUi(listener) {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },
    startRecording() {
      recorder = createRecorder(camera);
    },
    stopRecording() {
      if (!recorder) return null;
      const out = recorder.exportRecording();
      recorder = null;
      return out;
    },
    dispose() {
      clearHoldTimer();
      stopSize();
      stopDpr();
      inputEl.removeEventListener('pointerdown', onPointerDown);
      inputEl.removeEventListener('pointermove', onPointerMove);
      inputEl.removeEventListener('pointerup', onPointerEnd);
      inputEl.removeEventListener('pointercancel', onPointerEnd);
      inputEl.removeEventListener('wheel', onWheel);
      inputEl.removeEventListener('contextmenu', onContextMenu);
      if (shortcutsEnabled) {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onWindowBlur);
      }
      scheduler.cancel();
      tileCache.clear();
      cameraListeners.clear();
      strokeListeners.clear();
      previewListeners.clear();
      uiListeners.clear();
    },
  };
}
