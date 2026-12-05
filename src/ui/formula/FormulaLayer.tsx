import type { Camera } from '../../canvas/camera';
import type { FormulaElement } from '../../doc/types';
import type { PenColorId } from '../../ink/types';
import { cx } from '../variants';
import { renderLatexToHtml } from './katexRenderer';

const COLOR_CLASS: Record<PenColorId, string> = {
  hitam: 'text-pen-hitam',
  ungu: 'text-pen-ungu',
  biru: 'text-pen-biru',
  merah: 'text-pen-merah',
  hijau: 'text-pen-hijau',
  oranye: 'text-pen-oranye',
};

export interface FormulaLayerProps {
  formulas: readonly FormulaElement[];
  camera: Camera;
}

/** Lapisan DOM untuk merender objek rumus KaTeX mengikuti posisi & zoom kamera. */
export function FormulaLayer({ formulas, camera }: FormulaLayerProps) {
  if (formulas.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {formulas.map((el) => {
        const left = (el.x - camera.x) * camera.zoom;
        const top = (el.y - camera.y) * camera.zoom;
        const width = el.width * camera.zoom;
        const height = el.height * camera.zoom;
        const { html } = renderLatexToHtml(el.latex);

        return (
          <div
            key={`${el.id}-${el.version}`}
            className={cx(
              'pointer-events-none absolute flex items-center justify-center select-none',
              COLOR_CLASS[el.color],
            )}
            style={{
              left: `${left}px`,
              top: `${top}px`,
              width: `${width}px`,
              height: `${height}px`,
              fontSize: `${el.fontSize * camera.zoom}px`,
              transform: el.rotation !== 0 ? `rotate(${el.rotation}rad)` : undefined,
              transformOrigin: 'center center',
            }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}
