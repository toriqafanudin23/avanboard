import { useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { BoardUiState } from '../../canvas';
import type { ShapeKind } from '../../doc';
import type { PenColorId, PenWidthId } from '../../ink';
import type { SaveStatus } from '../../storage';
import type { ToolId } from '../../tools';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClearBoardIcon,
  CodeFileIcon,
  CopyIcon,
  DockBottomIcon,
  DockLeftIcon,
  DockRightIcon,
  DockTopIcon,
  DownloadIcon,
  EraserIcon,
  FolderOpenIcon,
  FormulaIcon,
  GraphIcon,
  GripIcon,
  HideUiIcon,
  HighlighterIcon,
  ImageFileIcon,
  InsertIcon,
  LaserIcon,
  MenuLinesIcon,
  MinusIcon,
  MoreDotsIcon,
  PageDeleteIcon,
  PageIcon,
  PanIcon,
  PasteIcon,
  PdfFileIcon,
  PenIcon,
  PlusIcon,
  RedoIcon,
  ResetIcon,
  SaveIcon,
  SelectIcon,
  LassoIcon,
  GroupIcon,
  UngroupIcon,
  RotateIcon,
  ShapeToolIcon,
  ShowUiIcon,
  SlidersIcon,
  StylusIcon,
  TrashIcon,
  UndoIcon,
  WarningIcon,
} from '../icons';
import { useLayout } from '../useLayout';
import { iconButtonVariants } from '../variants';
import { BottomSheet } from './BottomSheet';
import { PenPopover } from './PenPopover';
import { Popover } from './Popover';
import { ToolbarPill } from './ToolbarPill';
import { DOCK_LABELS, resolveNearestDock, type DockSide } from './docking';

export interface BoardToolbarProps {
  ui: BoardUiState;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  pageIndex?: number;
  pageCount?: number;
  saveStatus?: SaveStatus;
  updateAvailable?: boolean;
  onSelectTool: (tool: ToolId) => void;
  onSelectWidth: (width: PenWidthId) => void;
  onSelectColor: (color: PenColorId) => void;
  onSelectShape: (shape: ShapeKind) => void;
  onTogglePenOnly: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDeleteSelection: () => void;
  onGroup?: () => void;
  onUngroup?: () => void;
  onRotate?: () => void;
  onClearBoard: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onAddPage?: () => void;
  onDeletePage?: () => void;
  onExportPng?: () => void;
  onExportSvg?: () => void;
  onExportPdf?: () => void;
  onExportPapan?: () => void;
  onImportPapanFile?: (file: File) => void;
  onReloadUpdate?: () => void;
  onOpenGraph?: () => void;
  onOpenFormula?: () => void;
  onOpenInsert?: () => void;
}

const PEN_TOOLS: readonly ToolId[] = ['pen', 'highlighter', 'shape', 'laser'];

function activePenIcon(tool: ToolId) {
  if (tool === 'highlighter') return <HighlighterIcon />;
  if (tool === 'shape') return <ShapeToolIcon />;
  if (tool === 'laser') return <LaserIcon />;
  return <PenIcon />;
}

const DOCK_WRAPPER: Record<DockSide, string> = {
  bottom: 'bottom-3 left-1/2 -translate-x-1/2 flex-col items-center',
  top: 'top-3 left-1/2 -translate-x-1/2 flex-col items-center',
  left: 'left-3 top-1/2 -translate-y-1/2 flex-row items-start',
  right: 'right-3 top-1/2 -translate-y-1/2 flex-row items-start',
};

const POPOVER_ANCHOR: Record<DockSide, string> = {
  bottom: 'bottom-full mb-2 left-0',
  top: 'top-full mt-2 left-0',
  left: 'left-full ml-2 top-0',
  right: 'right-full mr-2 top-0',
};

// Menu ⋯ ada di ujung pil, jadi menu menempel ke sisi ujung agar tetap di dalam layar.
const MENU_ANCHOR: Record<DockSide, string> = {
  bottom: 'bottom-full mb-2 right-0',
  top: 'top-full mt-2 right-0',
  left: 'left-full ml-2 bottom-0',
  right: 'right-full mr-2 bottom-0',
};

const SAVE_LABELS: Record<SaveStatus, string> = {
  saved: 'Tersimpan',
  dirty: 'Belum tersimpan',
  saving: 'Menyimpan...',
  error: 'Gagal menyimpan',
};

const SAVE_DOT_CLASS: Record<SaveStatus, string> = {
  saved: 'bg-saved',
  dirty: 'bg-pen-oranye',
  saving: 'bg-pen-oranye',
  error: 'bg-pen-merah',
};

const DOCK_ICONS: Record<DockSide, typeof DockBottomIcon> = {
  bottom: DockBottomIcon,
  top: DockTopIcon,
  left: DockLeftIcon,
  right: DockRightIcon,
};

/** Ikon status simpan: centang hijau hanya saat benar-benar tersimpan. */
function SaveStatusIcon({ status, className = 'size-5' }: { status: SaveStatus; className?: string }) {
  if (status === 'saved') return <CheckIcon className={`${className} text-saved`} />;
  if (status === 'error') return <WarningIcon className={`${className} text-pen-merah`} />;
  if (status === 'saving') return <ResetIcon className={`${className} animate-spin text-pen-oranye`} />;
  return <SaveIcon className={`${className} text-pen-oranye`} />;
}

function DockZoneIcon({ side }: { side: DockSide }) {
  const Icon = DOCK_ICONS[side];
  return <Icon className="size-4" />;
}

const MENU_ITEM = 'w-full justify-start gap-3';

/**
 * Toolbar adaptif:
 * - Ponsel (< 768px): pil kecil bawah + popover pena + menu ⋯ (bottom sheet) + mode sembunyi.
 * - Layar lebar (>= 768px): pil satu baris, dok 4 sisi (seret untuk pindah), popover pena, mode sembunyi.
 */
export function BoardToolbar({
  ui,
  zoom,
  minZoom,
  maxZoom,
  pageIndex = 0,
  pageCount = 1,
  saveStatus = 'saved',
  updateAvailable = false,
  onSelectTool,
  onSelectWidth,
  onSelectColor,
  onSelectShape,
  onTogglePenOnly,
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  onDeleteSelection,
  onGroup,
  onUngroup,
  onRotate,
  onClearBoard,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onPrevPage,
  onNextPage,
  onAddPage,
  onDeletePage,
  onExportPng,
  onExportSvg,
  onExportPdf,
  onExportPapan,
  onImportPapanFile,
  onReloadUpdate,
  onOpenGraph,
  onOpenFormula,
  onOpenInsert,
}: BoardToolbarProps) {
  const layout = useLayout();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [penPopoverOpen, setPenPopoverOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hiddenUi, setHiddenUi] = useState(false);
  const [dock, setDock] = useState<DockSide>('bottom');
  const [dragState, setDragState] = useState<{
    x: number;
    y: number;
    target: DockSide;
  } | null>(null);

  const isPenGroup = PEN_TOOLS.includes(ui.tool);
  const persen = Math.round(zoom * 100);
  const saveLabel = SAVE_LABELS[saveStatus];
  const saveDotClass = SAVE_DOT_CLASS[saveStatus];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onImportPapanFile?.(file);
      setMenuOpen(false);
    }
  };

  const handlePenButtonClick = () => {
    setMenuOpen(false);
    if (isPenGroup) {
      setPenPopoverOpen((prev) => !prev);
    } else {
      onSelectTool('pen');
      setPenPopoverOpen(true);
    }
  };

  const isSelectTool = ui.tool === 'select' || ui.tool === 'lasso';

  const handleOtherToolClick = (tool: ToolId) => {
    setPenPopoverOpen(false);
    setMenuOpen(false);
    onSelectTool(tool);
  };

  const handleSelectShape = (shape: ShapeKind) => {
    onSelectShape(shape);
    onSelectTool('shape');
    setPenPopoverOpen(false);
  };

  const handleSelectToolFromPopover = (tool: ToolId) => {
    onSelectTool(tool);
    setPenPopoverOpen(false);
  };

  const toggleHiddenMode = () => {
    setPenPopoverOpen(false);
    setMenuOpen(false);
    setHiddenUi((prev) => !prev);
  };

  const onGripPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (layout !== 'wide') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // pointer capture tidak tersedia
    }
    setPenPopoverOpen(false);
    setMenuOpen(false);
    setDragState({
      x: e.clientX,
      y: e.clientY,
      target: resolveNearestDock(e.clientX, e.clientY, window.innerWidth, window.innerHeight),
    });
  };

  const onGripPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragState) return;
    setDragState({
      x: e.clientX,
      y: e.clientY,
      target: resolveNearestDock(e.clientX, e.clientY, window.innerWidth, window.innerHeight),
    });
  };

  const onGripPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragState) return;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // sudah dilepas
    }
    const hasCoords = Number.isFinite(e.clientX) && Number.isFinite(e.clientY);
    setDock(
      hasCoords
        ? resolveNearestDock(e.clientX, e.clientY, window.innerWidth, window.innerHeight)
        : dragState.target,
    );
    setDragState(null);
  };

  const onGripKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDock('top');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDock('bottom');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setDock('left');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setDock('right');
    }
  };

  if (hiddenUi) {
    return (
      <div className="pointer-events-auto absolute right-3 bottom-3 z-30">
        <ToolbarPill label="Kontrol mode sembunyi">
          <button
            type="button"
            aria-label="Geser kanvas"
            aria-pressed={ui.tool === 'pan'}
            onClick={() => onSelectTool(ui.tool === 'pan' ? 'pen' : 'pan')}
            className={iconButtonVariants({ tone: ui.tool === 'pan' ? 'active' : 'default', size: 'control' })}
          >
            <PanIcon />
          </button>
          <span aria-hidden="true" className="h-5 w-px bg-line" />
          <button
            type="button"
            aria-label="Tampilkan antarmuka"
            onClick={toggleHiddenMode}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <ShowUiIcon />
          </button>
        </ToolbarPill>
      </div>
    );
  }

  const updateBanner = updateAvailable ? (
    <div
      role="status"
      className="pointer-events-auto absolute top-3 left-3 z-30 flex items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1 text-sm text-ink"
    >
      <span>Versi baru tersedia</span>
      <button
        type="button"
        onClick={onReloadUpdate}
        className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5')}
      >
        <ResetIcon className="size-4" />
        <span>Muat ulang</span>
      </button>
    </div>
  ) : null;

  const selectionBar =
    ui.selectionCount > 0 || ui.hasClipboard ? (
      <div className="pointer-events-auto absolute top-3 left-1/2 z-20 -translate-x-1/2">
        <ToolbarPill label="Aksi seleksi">
          {ui.selectionCount > 0 ? (
            <>
              <button
                type="button"
                onClick={onCopy}
                className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
              >
                <CopyIcon className="size-4" />
                <span>Salin</span>
              </button>
              {onRotate ? (
                <button
                  type="button"
                  onClick={onRotate}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
                >
                  <RotateIcon className="size-4" />
                  <span>Putar</span>
                </button>
              ) : null}
              {onGroup && ui.canGroup ? (
                <button
                  type="button"
                  onClick={onGroup}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
                >
                  <GroupIcon className="size-4" />
                  <span>Grup</span>
                </button>
              ) : null}
              {onUngroup && ui.canUngroup ? (
                <button
                  type="button"
                  onClick={onUngroup}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
                >
                  <UngroupIcon className="size-4" />
                  <span>Lepas grup</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onDeleteSelection}
                className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
              >
                <TrashIcon className="size-4" />
                <span>Hapus</span>
              </button>
            </>
          ) : null}
          {ui.hasClipboard ? (
            <button
              type="button"
              onClick={onPaste}
              className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
            >
              <PasteIcon className="size-4" />
              <span>Tempel</span>
            </button>
          ) : null}
        </ToolbarPill>
      </div>
    ) : null;

  const exportItems: { label: string; icon: typeof DownloadIcon; run?: () => void }[] = [
    { label: 'Ekspor PNG', icon: ImageFileIcon, run: onExportPng },
    { label: 'Ekspor SVG', icon: CodeFileIcon, run: onExportSvg },
    { label: 'Ekspor PDF', icon: PdfFileIcon, run: onExportPdf },
    { label: 'Simpan .papan', icon: SaveIcon, run: onExportPapan },
  ];

  const exportButtons = (
    <div className="grid grid-cols-2 gap-1 border-t border-line pt-2">
      {exportItems.map(({ label, icon: Icon, run }) => (
        <button
          key={label}
          type="button"
          onClick={() => {
            run?.();
            setMenuOpen(false);
          }}
          className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'justify-start gap-2 px-2')}
        >
          <Icon className="size-4 shrink-0" />
          <span className="whitespace-nowrap">{label}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'col-span-2 justify-start gap-2 px-2')}
      >
        <FolderOpenIcon className="size-4 shrink-0" />
        <span>Buka .papan</span>
      </button>
    </div>
  );

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".papan,application/json"
      aria-label="Impor berkas papan"
      onChange={handleFileChange}
      className="hidden"
    />
  );

  // Layout Ponsel (< 768px)
  if (layout === 'phone') {
    return (
      <>
        {hiddenFileInput}
        {updateBanner}
        {selectionBar}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex flex-col items-center gap-2">
          {penPopoverOpen ? (
            <div className="pointer-events-auto w-full max-w-sm">
              <PenPopover
                tool={ui.tool}
                width={ui.width}
                color={ui.color}
                shapeKind={ui.shapeKind}
                onSelectWidth={onSelectWidth}
                onSelectColor={onSelectColor}
                onSelectShape={handleSelectShape}
                onSelectTool={handleSelectToolFromPopover}
              />
            </div>
          ) : null}

          {menuOpen ? (
            <div className="pointer-events-auto w-full max-w-sm">
              <BottomSheet title="Menu lainnya">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenGraph?.();
                  }}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'w-full justify-start gap-3')}
                >
                  <GraphIcon />
                  <span>Panel grafik</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenInsert?.();
                  }}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'w-full justify-start gap-3')}
                >
                  <InsertIcon />
                  <span>Sisipkan gambar, PDF, video</span>
                </button>
                <button
                  type="button"
                  aria-pressed={ui.tool === 'pan'}
                  onClick={() => handleOtherToolClick(ui.tool === 'pan' ? 'pen' : 'pan')}
                  className={iconButtonVariants(
                    { tone: ui.tool === 'pan' ? 'active' : 'default', size: 'compact' },
                    'w-full justify-start gap-3',
                  )}
                >
                  <PanIcon />
                  <span>Geser kanvas</span>
                </button>
                <button
                  type="button"
                  disabled={!ui.canRedo}
                  onClick={() => {
                    onRedo();
                    setMenuOpen(false);
                  }}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'w-full justify-start gap-3')}
                >
                  <RedoIcon />
                  <span>Ulangi</span>
                </button>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onAddPage?.();
                      setMenuOpen(false);
                    }}
                    className={iconButtonVariants(
                      { tone: 'default', size: 'compact' },
                      'flex-1 justify-start gap-3',
                    )}
                  >
                    <PageIcon />
                    <span>{`Halaman ${pageIndex + 1} / ${pageCount} · tambah`}</span>
                  </button>
                  {pageCount > 1 ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Halaman sebelumnya"
                        disabled={pageIndex <= 0}
                        onClick={() => onPrevPage?.()}
                        className={iconButtonVariants({ tone: 'default', size: 'control' })}
                      >
                        <ChevronLeftIcon />
                      </button>
                      <button
                        type="button"
                        aria-label="Halaman berikutnya"
                        disabled={pageIndex >= pageCount - 1}
                        onClick={() => onNextPage?.()}
                        className={iconButtonVariants({ tone: 'default', size: 'control' })}
                      >
                        <ChevronRightIcon />
                      </button>
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={pageCount <= 1}
                  onClick={() => {
                    onDeletePage?.();
                    setMenuOpen(false);
                  }}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, MENU_ITEM)}
                >
                  <PageDeleteIcon />
                  <span>Hapus halaman ini</span>
                </button>
                <div className="flex h-control-phone items-center gap-3 px-3 text-sm text-ink">
                  <SaveStatusIcon status={saveStatus} />
                  <span>{saveLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={toggleHiddenMode}
                  className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'w-full justify-start gap-3')}
                >
                  <HideUiIcon />
                  <span>Sembunyikan antarmuka</span>
                </button>
                {exportButtons}
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 border-t border-line pt-2">
                  <button
                    type="button"
                    aria-pressed={ui.penOnly}
                    onClick={onTogglePenOnly}
                    className={iconButtonVariants(
                      {
                        tone: ui.penOnly ? 'active' : 'default',
                        size: 'compact',
                      },
                      'gap-1.5',
                    )}
                  >
                    <StylusIcon className="size-4" />
                    <span>Pena saja</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Perkecil"
                      disabled={zoom <= minZoom}
                      onClick={onZoomOut}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <MinusIcon />
                    </button>
                    <button
                      type="button"
                      aria-label={`Atur ulang zoom, sekarang ${persen}%`}
                      onClick={onResetZoom}
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'tabular-nums')}
                    >
                      {`${persen}%`}
                    </button>
                    <button
                      type="button"
                      aria-label="Perbesar"
                      disabled={zoom >= maxZoom}
                      onClick={onZoomIn}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <PlusIcon />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearBoard();
                      setMenuOpen(false);
                    }}
                    aria-label="Bersihkan"
                    className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
                  >
                    <ClearBoardIcon className="size-4" />
                    <span>Bersihkan</span>
                  </button>
                </div>
              </BottomSheet>
            </div>
          ) : null}

          <div className="pointer-events-auto">
            <ToolbarPill label="Toolbar ponsel">
              <button
                type="button"
                aria-label="Pena"
                aria-pressed={isPenGroup}
                aria-expanded={penPopoverOpen}
                onClick={handlePenButtonClick}
                className={iconButtonVariants({ tone: isPenGroup ? 'active' : 'default', size: 'control' })}
              >
                {activePenIcon(ui.tool)}
              </button>
              <button
                type="button"
                aria-label="Penghapus"
                aria-pressed={ui.tool === 'eraser'}
                onClick={() => handleOtherToolClick('eraser')}
                className={iconButtonVariants({
                  tone: ui.tool === 'eraser' ? 'active' : 'default',
                  size: 'control',
                })}
              >
                <EraserIcon />
              </button>
              <button
                type="button"
                aria-label={ui.tool === 'lasso' ? 'Lasso' : 'Pilih'}
                aria-pressed={isSelectTool}
                onClick={() => handleOtherToolClick(ui.tool === 'select' ? 'lasso' : 'select')}
                className={iconButtonVariants({
                  tone: isSelectTool ? 'active' : 'default',
                  size: 'control',
                })}
              >
                {ui.tool === 'lasso' ? <LassoIcon /> : <SelectIcon />}
              </button>
              <button
                type="button"
                aria-label="Rumus"
                onClick={() => {
                  setPenPopoverOpen(false);
                  setMenuOpen(false);
                  onOpenFormula?.();
                }}
                className={iconButtonVariants({ tone: 'default', size: 'control' })}
              >
                <FormulaIcon />
              </button>
              <button
                type="button"
                aria-label="Urungkan"
                disabled={!ui.canUndo}
                onClick={onUndo}
                className={iconButtonVariants({ tone: 'default', size: 'control' })}
              >
                <UndoIcon />
              </button>
              <button
                type="button"
                aria-label="Menu lainnya"
                aria-expanded={menuOpen}
                onClick={() => {
                  setPenPopoverOpen(false);
                  setMenuOpen((prev) => !prev);
                }}
                className={iconButtonVariants(
                  { tone: menuOpen ? 'active' : 'default', size: 'control' },
                  'relative',
                )}
              >
                <MoreDotsIcon />
                <span
                  aria-label={saveLabel}
                  className={`absolute top-1.5 right-1.5 size-2 rounded-pill ${saveDotClass}`}
                />
              </button>
            </ToolbarPill>
          </div>
        </div>
      </>
    );
  }

  // Layout Layar Lebar (>= 768px)
  const isVertical = dock === 'left' || dock === 'right';
  const dividerClass = isVertical ? 'h-px w-6 bg-line' : 'h-6 w-px bg-line';

  return (
    <>
      {hiddenFileInput}
      {updateBanner}
      {selectionBar}

      {dragState ? (
        <div aria-label="Zona dok layar" className="pointer-events-none fixed inset-0 z-20">
          {(['top', 'bottom', 'left', 'right'] as const).map((side) => {
            const active = dragState.target === side;
            const posClass =
              side === 'top'
                ? 'top-3 left-1/2 -translate-x-1/2 h-11 px-12'
                : side === 'bottom'
                  ? 'bottom-3 left-1/2 -translate-x-1/2 h-11 px-12'
                  : side === 'left'
                    ? 'left-3 top-1/2 -translate-y-1/2 w-11 py-12'
                    : 'right-3 top-1/2 -translate-y-1/2 w-11 py-12';
            return (
              <div
                key={side}
                className={`absolute flex items-center justify-center rounded-pill border-2 text-xs font-medium ${posClass} ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-dashed border-placeholder bg-surface text-ink-muted'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    side === 'left' || side === 'right' ? '-rotate-90 whitespace-nowrap' : ''
                  }`}
                >
                  <DockZoneIcon side={side} />
                  <span>{active ? `${DOCK_LABELS[side]} — lepas di sini` : DOCK_LABELS[side]}</span>
                </span>
              </div>
            );
          })}
        </div>
      ) : null}

      <div
        data-dock={dock}
        style={dragState ? { left: dragState.x, top: dragState.y } : undefined}
        className={`pointer-events-auto z-30 flex ${
          dragState
            ? 'fixed -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2'
            : `absolute ${DOCK_WRAPPER[dock]}`
        }`}
      >
        <div className="relative">
          {penPopoverOpen && !dragState ? (
            <div className={`absolute z-40 w-80 ${POPOVER_ANCHOR[dock]}`}>
              <PenPopover
                tool={ui.tool}
                width={ui.width}
                color={ui.color}
                shapeKind={ui.shapeKind}
                onSelectWidth={onSelectWidth}
                onSelectColor={onSelectColor}
                onSelectShape={handleSelectShape}
                onSelectTool={handleSelectToolFromPopover}
              />
            </div>
          ) : null}

          {menuOpen && !dragState ? (
            <div
              style={{ maxHeight: 'calc(100dvh - 6rem)' }}
              className={`absolute z-40 flex w-76 flex-col ${MENU_ANCHOR[dock]}`}
            >
              <Popover label="Menu papan tulis" className="min-h-0 overflow-y-auto">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5 text-ink">
                      <SaveStatusIcon status={saveStatus} className="size-4" />
                      <span>{saveLabel}</span>
                    </span>
                    <span className="tabular-nums">{`Zoom ${persen}%`}</span>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      aria-label="Perkecil"
                      disabled={zoom <= minZoom}
                      onClick={onZoomOut}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <MinusIcon />
                    </button>
                    <button
                      type="button"
                      aria-label={`Atur ulang zoom, sekarang ${persen}%`}
                      onClick={onResetZoom}
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'tabular-nums')}
                    >
                      {`${persen}%`}
                    </button>
                    <button
                      type="button"
                      aria-label="Perbesar"
                      disabled={zoom >= maxZoom}
                      onClick={onZoomIn}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <PlusIcon />
                    </button>
                  </div>

                  {exportButtons}

                  <div className="grid grid-cols-2 gap-1 border-t border-line pt-2">
                    {(['bottom', 'top', 'left', 'right'] as const).map((side) => {
                      const DockIcon = DOCK_ICONS[side];
                      return (
                        <button
                          key={side}
                          type="button"
                          aria-pressed={dock === side}
                          onClick={() => {
                            setDock(side);
                            setMenuOpen(false);
                          }}
                          className={iconButtonVariants(
                            {
                              tone: dock === side ? 'active' : 'default',
                              size: 'compact',
                            },
                            'justify-start gap-2 px-2',
                          )}
                        >
                          <DockIcon className="size-4 shrink-0" />
                          <span className="whitespace-nowrap">{`Dok ${DOCK_LABELS[side]}`}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-1 border-t border-line pt-2">
                    <button
                      type="button"
                      aria-pressed={ui.penOnly}
                      onClick={onTogglePenOnly}
                      className={iconButtonVariants(
                        { tone: ui.penOnly ? 'active' : 'default', size: 'compact' },
                        MENU_ITEM,
                      )}
                    >
                      <StylusIcon />
                      <span>Mode Pena saja</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleHiddenMode}
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, MENU_ITEM)}
                    >
                      <HideUiIcon />
                      <span>Sembunyikan antarmuka</span>
                    </button>
                    <button
                      type="button"
                      disabled={pageCount <= 1}
                      onClick={() => {
                        onDeletePage?.();
                        setMenuOpen(false);
                      }}
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, MENU_ITEM)}
                    >
                      <PageDeleteIcon />
                      <span>Hapus halaman ini</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearBoard();
                        setMenuOpen(false);
                      }}
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, MENU_ITEM)}
                    >
                      <ClearBoardIcon />
                      <span>Bersihkan papan</span>
                    </button>
                    <a
                      href="#/penyetel"
                      className={iconButtonVariants({ tone: 'default', size: 'compact' }, MENU_ITEM)}
                    >
                      <SlidersIcon />
                      <span>Penyetel filter</span>
                    </a>
                  </div>
                </div>
              </Popover>
            </div>
          ) : null}

          <ToolbarPill
            orientation={isVertical && !dragState ? 'vertical' : 'horizontal'}
            dragging={Boolean(dragState)}
            label="Toolbar layar lebar"
          >
            <button
              type="button"
              aria-label="Seret untuk pindah posisi dok"
              onPointerDown={onGripPointerDown}
              onPointerMove={onGripPointerMove}
              onPointerUp={onGripPointerUp}
              onPointerCancel={onGripPointerUp}
              onKeyDown={onGripKeyDown}
              className={iconButtonVariants(
                { tone: 'default', size: 'control' },
                'cursor-grab active:cursor-grabbing text-ink-muted',
              )}
            >
              <GripIcon />
            </button>

            <span aria-hidden="true" className={dividerClass} />

            <button
              type="button"
              aria-label="Pena"
              aria-pressed={isPenGroup}
              aria-expanded={penPopoverOpen}
              onClick={handlePenButtonClick}
              className={iconButtonVariants({ tone: isPenGroup ? 'active' : 'default', size: 'control' })}
            >
              {activePenIcon(ui.tool)}
            </button>
            <button
              type="button"
              aria-label="Penghapus"
              aria-pressed={ui.tool === 'eraser'}
              onClick={() => handleOtherToolClick('eraser')}
              className={iconButtonVariants({ tone: ui.tool === 'eraser' ? 'active' : 'default', size: 'control' })}
            >
              <EraserIcon />
            </button>
            <button
              type="button"
              aria-label={ui.tool === 'lasso' ? 'Lasso' : 'Pilih'}
              aria-pressed={isSelectTool}
              onClick={() => handleOtherToolClick(ui.tool === 'select' ? 'lasso' : 'select')}
              className={iconButtonVariants({ tone: isSelectTool ? 'active' : 'default', size: 'control' })}
            >
              {ui.tool === 'lasso' ? <LassoIcon /> : <SelectIcon />}
            </button>
            <button
              type="button"
              aria-label="Geser"
              aria-pressed={ui.tool === 'pan'}
              onClick={() => handleOtherToolClick('pan')}
              className={iconButtonVariants({ tone: ui.tool === 'pan' ? 'active' : 'default', size: 'control' })}
            >
              <PanIcon />
            </button>
            <button
              type="button"
              aria-label="Rumus"
              onClick={() => {
                setPenPopoverOpen(false);
                setMenuOpen(false);
                onOpenFormula?.();
              }}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <FormulaIcon />
            </button>
            <button
              type="button"
              aria-label="Grafik"
              onClick={() => {
                setPenPopoverOpen(false);
                setMenuOpen(false);
                onOpenGraph?.();
              }}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <GraphIcon />
            </button>
            <button
              type="button"
              aria-label="Sisipkan"
              onClick={() => {
                setPenPopoverOpen(false);
                setMenuOpen(false);
                onOpenInsert?.();
              }}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <InsertIcon />
            </button>

            <span aria-hidden="true" className={dividerClass} />

            <button
              type="button"
              aria-label="Urungkan"
              disabled={!ui.canUndo}
              onClick={onUndo}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <UndoIcon />
            </button>
            <button
              type="button"
              aria-label="Ulangi"
              disabled={!ui.canRedo}
              onClick={onRedo}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <RedoIcon />
            </button>

            <span aria-hidden="true" className={dividerClass} />

            <button
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={pageIndex <= 0}
              onClick={onPrevPage}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <ChevronLeftIcon />
            </button>
            <span className="px-1 text-xs font-medium tabular-nums text-ink">
              {`${pageIndex + 1}/${pageCount}`}
            </span>
            <button
              type="button"
              aria-label="Halaman berikutnya"
              disabled={pageIndex >= pageCount - 1}
              onClick={onNextPage}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <ChevronRightIcon />
            </button>
            <button
              type="button"
              aria-label="Tambah halaman"
              onClick={onAddPage}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <PlusIcon />
            </button>

            <span aria-hidden="true" className={dividerClass} />

            <button
              type="button"
              aria-label="Menu lainnya"
              aria-expanded={menuOpen}
              onClick={() => {
                setPenPopoverOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              className={iconButtonVariants(
                { tone: menuOpen ? 'active' : 'default', size: 'control' },
                'relative',
              )}
            >
              <MenuLinesIcon />
              <span
                aria-label={saveLabel}
                className={`absolute top-1.5 right-1.5 size-2 rounded-pill ${saveDotClass}`}
              />
            </button>
          </ToolbarPill>
        </div>

        {dragState ? (
          <p className="rounded-pill border border-line bg-surface px-3 py-1 text-xs text-accent">
            Tahan titik-titik, seret ke tepi layar
          </p>
        ) : null}
      </div>
    </>
  );
}
