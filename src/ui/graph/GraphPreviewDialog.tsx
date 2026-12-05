import { useState } from 'react';
import type { PenColorMap } from '../../canvas/tiles';
import {
  buildCleanGraphSvg,
  type GraphKeyPoint,
  type GraphPreviewOptions,
  type GraphViewBox,
  type PreviewCurveEntry,
} from '../../graph';
import { downloadBlob } from '../../storage';
import { Dialog } from '../components/Dialog';
import { DownloadIcon, PlusIcon } from '../icons';
import { iconButtonVariants } from '../variants';

export interface GraphPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  curves: readonly PreviewCurveEntry[];
  params: Record<string, number>;
  box: GraphViewBox;
  keyPoints: readonly GraphKeyPoint[];
  colors: PenColorMap;
  axisColor: string;
  surfaceColor: string;
  onPlaceOnBoard: (svgText: string, svgDataUrl: string) => void;
}

/**
 * Dialog Pratinjau gambar grafik (K19):
 * tanpa grid, tanpa angka sumbu, tanpa latar belakang (transparan).
 */
export function GraphPreviewDialog({
  open,
  onClose,
  curves,
  params,
  box,
  keyPoints,
  colors,
  axisColor,
  surfaceColor,
  onPlaceOnBoard,
}: GraphPreviewDialogProps) {
  const [options, setOptions] = useState<GraphPreviewOptions>({
    showXAxis: true,
    showYAxis: true,
    showKeyPoints: false,
  });

  if (!open) return null;

  const svgText = buildCleanGraphSvg({
    curves,
    params,
    box,
    options,
    keyPoints,
    colors,
    axisColor,
    surfaceColor,
  });

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;

  const handleDownloadSvg = () => {
    downloadBlob(new Blob([svgText], { type: 'image/svg+xml' }), 'grafik.svg');
  };

  const handlePlace = () => {
    onPlaceOnBoard(svgText, svgDataUrl);
    onClose();
  };

  return (
    <Dialog open={open} title="Pratinjau gambar" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-center overflow-hidden rounded-panel border border-line bg-chip p-2">
          <img src={svgDataUrl} alt="Pratinjau gambar grafik" className="h-44 w-full object-contain" />
        </div>

        <p className="text-xs text-ink-muted">Tanpa grid, angka sumbu, dan latar.</p>

        <div className="flex flex-col gap-2 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.showXAxis}
              onChange={(e) => setOptions((o) => ({ ...o, showXAxis: e.target.checked }))}
              className="accent-accent"
            />
            <span>Sumbu x</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.showYAxis}
              onChange={(e) => setOptions((o) => ({ ...o, showYAxis: e.target.checked }))}
              className="accent-accent"
            />
            <span>Sumbu y</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.showKeyPoints}
              onChange={(e) => setOptions((o) => ({ ...o, showKeyPoints: e.target.checked }))}
              className="accent-accent"
            />
            <span>Tampilkan titik penting</span>
          </label>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'flex-1 gap-1.5 border border-line')}
          >
            <DownloadIcon className="size-4" />
            <span>Unduh SVG</span>
          </button>
          <button
            type="button"
            onClick={handlePlace}
            className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'flex-1 gap-1.5')}
          >
            <PlusIcon className="size-4" />
            <span>Taruh di papan</span>
          </button>
        </div>
      </div>
    </Dialog>
  );
}
