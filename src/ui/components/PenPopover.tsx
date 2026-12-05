import type { ShapeKind } from '../../doc';
import type { PenColorId, PenWidthId } from '../../ink';
import type { ToolId } from '../../tools';
import {
  ArrowShapeIcon,
  CircleShapeIcon,
  HighlighterIcon,
  LaserIcon,
  LineShapeIcon,
  PenIcon,
  RectShapeIcon,
  TriangleShapeIcon,
} from '../icons';
import { iconButtonVariants } from '../variants';
import { Popover } from './Popover';

const LEBAR: readonly { id: PenWidthId; label: string; barClass: string }[] = [
  { id: 'tipis', label: 'Tipis', barClass: 'h-0.5 w-7 rounded-pill bg-current' },
  { id: 'sedang', label: 'Sedang', barClass: 'h-1 w-7 rounded-pill bg-current' },
  { id: 'tebal', label: 'Tebal', barClass: 'h-1.5 w-7 rounded-pill bg-current' },
];

// Nama kelas warna ditulis utuh agar Tailwind mendeteksi seluruh token.
const WARNA: readonly { id: PenColorId; label: string; kelas: string; penanda: string }[] = [
  { id: 'hitam', label: 'Hitam', kelas: 'bg-pen-hitam text-surface', penanda: '●' },
  { id: 'ungu', label: 'Ungu', kelas: 'bg-pen-ungu text-surface', penanda: '◆' },
  { id: 'biru', label: 'Biru', kelas: 'bg-pen-biru text-surface', penanda: '■' },
  { id: 'merah', label: 'Merah', kelas: 'bg-pen-merah text-surface', penanda: '▲' },
  { id: 'hijau', label: 'Hijau', kelas: 'bg-pen-hijau text-surface', penanda: '✚' },
  { id: 'oranye', label: 'Oranye', kelas: 'bg-pen-oranye text-surface', penanda: '★' },
];

const BENTUK: readonly { id: ShapeKind; label: string; icon: typeof LineShapeIcon }[] = [
  { id: 'line', label: 'Garis', icon: LineShapeIcon },
  { id: 'arrow', label: 'Panah', icon: ArrowShapeIcon },
  { id: 'rect', label: 'Persegi', icon: RectShapeIcon },
  { id: 'triangle', label: 'Segitiga', icon: TriangleShapeIcon },
  { id: 'circle', label: 'Lingkaran', icon: CircleShapeIcon },
];

export interface PenPopoverProps {
  tool: ToolId;
  width: PenWidthId;
  color: PenColorId;
  shapeKind: ShapeKind;
  onSelectWidth: (width: PenWidthId) => void;
  onSelectColor: (color: PenColorId) => void;
  onSelectShape: (shape: ShapeKind) => void;
  onSelectTool: (tool: ToolId) => void;
  className?: string;
}

/** Popover pena (K9): 3 tebal, 6 warna dengan penanda bentuk, 5 bentuk, serta Stabilo/Laser. */
export function PenPopover({
  tool,
  width,
  color,
  shapeKind,
  onSelectWidth,
  onSelectColor,
  onSelectShape,
  onSelectTool,
  className,
}: PenPopoverProps) {
  return (
    <Popover label="Pengaturan pena" className={className}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Ketebalan pena">
          {LEBAR.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={width === item.id}
              onClick={() => onSelectWidth(item.id)}
              className={iconButtonVariants({
                tone: width === item.id ? 'active' : 'default',
                size: 'control',
              })}
            >
              <span aria-hidden="true" className={item.barClass} />
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2" role="group" aria-label="Warna pena">
          {WARNA.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Warna ${item.label}`}
              aria-pressed={color === item.id}
              onClick={() => onSelectColor(item.id)}
              className={`inline-flex size-control-phone items-center justify-center rounded-pill border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent wide:size-control-wide ${item.kelas} ${
                color === item.id ? 'border-ink ring-2 ring-accent ring-offset-1' : 'border-line'
              }`}
            >
              <span aria-hidden="true">{item.penanda}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-1" role="group" aria-label="Bentuk">
          {BENTUK.map(({ id, label, icon: Icon }) => {
            const active = tool === 'shape' && shapeKind === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={active}
                onClick={() => onSelectShape(id)}
                className={iconButtonVariants({ tone: active ? 'active' : 'default', size: 'control' })}
              >
                <Icon />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 border-t border-line pt-2" role="group" aria-label="Alat tulis lain">
          <button
            type="button"
            aria-pressed={tool === 'pen'}
            onClick={() => onSelectTool('pen')}
            className={iconButtonVariants(
              { tone: tool === 'pen' ? 'active' : 'default', size: 'compact' },
              'flex-1 gap-1',
            )}
          >
            <PenIcon className="size-4" />
            <span>Pena</span>
          </button>
          <button
            type="button"
            aria-pressed={tool === 'highlighter'}
            onClick={() => onSelectTool('highlighter')}
            className={iconButtonVariants(
              { tone: tool === 'highlighter' ? 'active' : 'default', size: 'compact' },
              'flex-1 gap-1',
            )}
          >
            <HighlighterIcon className="size-4" />
            <span>Stabilo</span>
          </button>
          <button
            type="button"
            aria-pressed={tool === 'laser'}
            onClick={() => onSelectTool('laser')}
            className={iconButtonVariants(
              { tone: tool === 'laser' ? 'active' : 'default', size: 'compact' },
              'flex-1 gap-1',
            )}
          >
            <LaserIcon className="size-4" />
            <span>Laser</span>
          </button>
        </div>
      </div>
    </Popover>
  );
}
