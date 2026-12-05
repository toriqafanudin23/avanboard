import { useMemo, useRef, useState } from 'react';
import type { FormulaElement } from '../../doc/types';
import type { PenColorId } from '../../ink/types';
import { Dialog } from '../components/Dialog';
import {
  CheckIcon,
  CloseIcon,
  DerivativeIcon,
  FormulaIcon,
  FractionIcon,
  IntegralIcon,
  LimitIcon,
  LogIcon,
  MatrixIcon,
  NRootIcon,
  PlusMinusIcon,
  PowerIcon,
  SqrtIcon,
  TrigIcon,
} from '../icons';
import { cx, iconButtonVariants } from '../variants';
import { renderLatexToHtml } from './katexRenderer';
import { FORMULA_TEMPLATES, insertTemplateAtCursor } from './templates';

export interface FormulaDraft {
  latex: string;
  color: PenColorId;
  fontSize: number;
}

export interface FormulaWorkspaceProps {
  open: boolean;
  initialFormula?: FormulaElement | null;
  onClose: () => void;
  onSubmit: (draft: FormulaDraft) => void;
}

const FORMULA_COLORS: readonly { id: PenColorId; label: string; dotClass: string; textClass: string }[] = [
  { id: 'hitam', label: 'Hitam', dotClass: 'bg-pen-hitam', textClass: 'text-pen-hitam' },
  { id: 'ungu', label: 'Ungu', dotClass: 'bg-pen-ungu', textClass: 'text-pen-ungu' },
  { id: 'biru', label: 'Biru', dotClass: 'bg-pen-biru', textClass: 'text-pen-biru' },
  { id: 'merah', label: 'Merah', dotClass: 'bg-pen-merah', textClass: 'text-pen-merah' },
  { id: 'hijau', label: 'Hijau', dotClass: 'bg-pen-hijau', textClass: 'text-pen-hijau' },
  { id: 'oranye', label: 'Oranye', dotClass: 'bg-pen-oranye', textClass: 'text-pen-oranye' },
];

const TEMPLATE_ICONS: Record<string, typeof FormulaIcon> = {
  frac: FractionIcon,
  pow: PowerIcon,
  sqrt: SqrtIcon,
  nroot: NRootIcon,
  abc: PlusMinusIcon,
  integral: IntegralIcon,
  sigma: FormulaIcon,
  limit: LimitIcon,
  deriv: DerivativeIcon,
  matrix: MatrixIcon,
  trig: TrigIcon,
  log: LogIcon,
};

const FORMULA_SIZES: readonly { label: string; value: number }[] = [
  { label: 'Kecil', value: 20 },
  { label: 'Sedang', value: 28 },
  { label: 'Besar', value: 38 },
];

export function FormulaWorkspace({ open, initialFormula, onClose, onSubmit }: FormulaWorkspaceProps) {
  const [latex, setLatex] = useState(initialFormula?.latex ?? 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
  const [color, setColor] = useState<PenColorId>(initialFormula?.color ?? 'hitam');
  const [fontSize, setFontSize] = useState<number>(initialFormula?.fontSize ?? 28);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const rendered = useMemo(() => renderLatexToHtml(latex), [latex]);
  const colorMeta = FORMULA_COLORS.find((c) => c.id === color) ?? FORMULA_COLORS[0];

  const handleInsertTemplate = (snippet: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? latex.length;
    const end = el?.selectionEnd ?? latex.length;
    const { nextValue, nextCursor } = insertTemplateAtCursor(latex, start, end, snippet);
    setLatex(nextValue);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleSubmit = () => {
    const trimmed = latex.trim();
    if (!trimmed) return;
    onSubmit({ latex: trimmed, color, fontSize });
  };

  return (
    <Dialog
      open={open}
      title={initialFormula ? 'Ubah rumus' : 'Editor rumus'}
      onClose={onClose}
      className="max-w-lg wide:max-w-xl"
      icon={<FormulaIcon />}
    >
      <div className="flex flex-col gap-3">
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-muted">Templat cepat</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 wide:flex-wrap wide:overflow-visible">
            {FORMULA_TEMPLATES.map((tpl) => {
              const TemplateIcon = TEMPLATE_ICONS[tpl.id] ?? FormulaIcon;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleInsertTemplate(tpl.snippet)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-line bg-chip py-1 pr-3 pl-2 text-xs font-medium text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
                >
                  <TemplateIcon className="size-4 shrink-0" />
                  {tpl.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-ink-muted">Ekspresi LaTeX</span>
          <textarea
            ref={inputRef}
            rows={3}
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
            placeholder="Contoh: \\int_{0}^{1} x^2\\,dx"
            className="w-full rounded-panel border border-line bg-surface p-3 font-mono text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
          />
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Pratinjau rumus</span>
            {rendered.error ? <span className="text-xs text-pen-merah">Periksa sintaks LaTeX</span> : null}
          </div>
          <div
            aria-label="Pratinjau rumus"
            className={cx(
              'flex min-h-20 items-center justify-center overflow-x-auto rounded-panel border border-line bg-chip p-3',
              colorMeta.textClass,
            )}
            style={{ fontSize: `${fontSize}px` }}
          >
            {rendered.html ? (
              <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: rendered.html }} />
            ) : (
              <span className="text-sm text-placeholder">Rumus akan tampil di sini</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Warna rumus">
            {FORMULA_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Warna ${c.label}`}
                aria-pressed={color === c.id}
                onClick={() => setColor(c.id)}
                className={cx(
                  'flex h-control-phone w-control-phone items-center justify-center rounded-pill border wide:h-control-wide wide:w-control-wide',
                  color === c.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface',
                )}
              >
                <span className={cx('size-4 rounded-pill', c.dotClass)} />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Ukuran rumus">
            {FORMULA_SIZES.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={fontSize === s.value}
                onClick={() => setFontSize(s.value)}
                className={iconButtonVariants({
                  tone: fontSize === s.value ? 'active' : 'default',
                  size: 'compact',
                })}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5')}
          >
            <CloseIcon className="size-4" />
            Batal
          </button>
          <button
            type="button"
            disabled={!latex.trim()}
            onClick={handleSubmit}
            className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5')}
          >
            <CheckIcon className="size-4" />
            {initialFormula ? 'Simpan perubahan' : 'Taruh di papan'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
