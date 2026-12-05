import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { readPenColors, type PenColorMap } from '../../canvas';
import {
  DEFAULT_TRANSFORM_STATE,
  DEFAULT_VIEW_BOX,
  GRAPH_EXAMPLES,
  TRANSFORM_LABELS,
  computeTransformPoints,
  createJsxGraphAdapter,
  findKeyPoints,
  formatCoordLabel,
  KEY_POINT_LABELS,
  formatGraphNumber,
  integrate,
  parseEquation,
  tangentAt,
  type GraphAnnotationStroke,
  type GraphBoardAdapter,
  type GraphDisplayOptions,
  type GraphEquation,
  type GraphParam,
  type GraphViewBox,
  type ParsedCurve,
  type TransformKind,
  type TransformState,
} from '../../graph';
import type { PenColorId } from '../../ink';
import {
  AreaIcon,
  CenterIcon,
  CloseIcon,
  DilateIcon,
  DownloadIcon,
  EraserIcon,
  ExitFullscreenIcon,
  ExponentIcon,
  EyeIcon,
  EyeOffIcon,
  FullscreenIcon,
  GridLinesIcon,
  HighlighterIcon,
  LineShapeIcon,
  MinusIcon,
  ParabolaIcon,
  PenIcon,
  PinIcon,
  PlayIcon,
  PlusIcon,
  CircleShapeIcon,
  ReflectIcon,
  RedoIcon,
  ResetIcon,
  RotateIcon,
  SineIcon,
  SqrtIcon,
  TangentIcon,
  TextSizeIcon,
  TransformIcon,
  TranslateIcon,
  TrashIcon,
  UndoIcon,
  CheckIcon,
} from '../icons';
import { useLayout } from '../useLayout';
import { iconButtonVariants } from '../variants';
import { GraphPreviewDialog } from './GraphPreviewDialog';

export interface GraphWorkspaceProps {
  onClose: () => void;
  onPlaceOnBoard: (svgText: string, svgDataUrl: string) => void;
}

const EQUATION_COLORS: readonly PenColorId[] = ['ungu', 'biru', 'merah', 'hijau', 'oranye', 'hitam'];
const ANNOTATION_COLORS: readonly { id: PenColorId; label: string; kelas: string }[] = [
  { id: 'merah', label: 'Merah', kelas: 'bg-pen-merah' },
  { id: 'biru', label: 'Biru', kelas: 'bg-pen-biru' },
  { id: 'hitam', label: 'Hitam', kelas: 'bg-pen-hitam' },
];

const FALLBACK_COLORS: PenColorMap = {
  hitam: 'black',
  ungu: 'purple',
  biru: 'blue',
  merah: 'red',
  hijau: 'green',
  oranye: 'orange',
};

const EXAMPLE_ICONS: Record<string, typeof ParabolaIcon> = {
  Parabola: ParabolaIcon,
  'Garis lurus': LineShapeIcon,
  Sinus: SineIcon,
  Lingkaran: CircleShapeIcon,
  Eksponen: ExponentIcon,
  Akar: SqrtIcon,
};

const TRANSFORM_ICONS: Record<TransformKind, typeof ParabolaIcon> = {
  translate: TranslateIcon,
  rotate: RotateIcon,
  reflect: ReflectIcon,
  dilate: DilateIcon,
};

// Nama kelas warna ditulis utuh agar Tailwind mendeteksi seluruh token.
const EQUATION_DOT_CLASS: Record<PenColorId, string> = {
  hitam: 'bg-pen-hitam',
  ungu: 'bg-pen-ungu',
  biru: 'bg-pen-biru',
  merah: 'bg-pen-merah',
  hijau: 'bg-pen-hijau',
  oranye: 'bg-pen-oranye',
};

function readThemeColors(el: Element | null): {
  colors: PenColorMap;
  axisColor: string;
  gridColor: string;
  surfaceColor: string;
  accentColor: string;
} {
  if (!el) {
    return {
      colors: FALLBACK_COLORS,
      axisColor: 'black',
      gridColor: 'gray',
      surfaceColor: 'white',
      accentColor: 'purple',
    };
  }
  const style = getComputedStyle(el);
  const pen = readPenColors(el);
  return {
    colors: {
      hitam: pen.hitam || FALLBACK_COLORS.hitam,
      ungu: pen.ungu || FALLBACK_COLORS.ungu,
      biru: pen.biru || FALLBACK_COLORS.biru,
      merah: pen.merah || FALLBACK_COLORS.merah,
      hijau: pen.hijau || FALLBACK_COLORS.hijau,
      oranye: pen.oranye || FALLBACK_COLORS.oranye,
    },
    axisColor: style.getPropertyValue('--color-ink').trim() || 'black',
    gridColor: style.getPropertyValue('--color-grid').trim() || 'gray',
    surfaceColor: style.getPropertyValue('--color-surface').trim() || 'white',
    accentColor: style.getPropertyValue('--color-accent').trim() || 'purple',
  };
}

/**
 * Ruang kerja Grafik mandiri (K14-K20):
 * - Ponsel: bottom sheet atau layar penuh.
 * - Layar lebar: panel dok kiri atau layar penuh.
 * - Dimuat malas bersama mathjs dan JSXGraph.
 */
export function GraphWorkspace({ onClose, onPlaceOnBoard }: GraphWorkspaceProps) {
  const layout = useLayout();
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const adapterRef = useRef<GraphBoardAdapter | null>(null);
  const animRef = useRef<number | null>(null);

  const [fullscreen, setFullscreen] = useState(false);
  const [equations, setEquations] = useState<GraphEquation[]>([
    { id: 'eq-1', source: 'y = x^2 - 4', hidden: false, color: 'ungu' },
  ]);
  const [newSource, setNewSource] = useState('');
  const [box, setBox] = useState<GraphViewBox>(DEFAULT_VIEW_BOX);
  const [display, setDisplay] = useState<GraphDisplayOptions>({
    showKeyPoints: true,
    showGrid: true,
    largeNumbers: false,
  });
  const [paramValues, setParamValues] = useState<Record<string, GraphParam>>({});
  const [tangentEnabled, setTangentEnabled] = useState(false);
  const [tangentX, setTangentX] = useState(2);
  const [areaEnabled, setAreaEnabled] = useState(false);
  const [areaA, setAreaA] = useState(0);
  const [areaB, setAreaB] = useState(2);
  const [transform, setTransform] = useState<TransformState>(DEFAULT_TRANSFORM_STATE);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Menulis di atas grafik (K20): tampilan terkunci, goresan tersimpan dalam koordinat grafik dengan anchor
  const [writingMode, setWritingMode] = useState(false);
  const [writeTool, setWriteTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [writeColor, setWriteColor] = useState<PenColorId>('merah');
  const [annotations, setAnnotations] = useState<GraphAnnotationStroke[]>([]);
  const [redoAnnotations, setRedoAnnotations] = useState<GraphAnnotationStroke[]>([]);
  const [livePoints, setLivePoints] = useState<{ x: number; y: number }[] | null>(null);

  const parsedEntries = useMemo(() => {
    return equations.map((eq) => ({
      eq,
      result: parseEquation(eq.id, eq.source),
    }));
  }, [equations]);

  const activeCurves = useMemo(() => {
    const list: { curve: ParsedCurve; color: PenColorId }[] = [];
    for (const item of parsedEntries) {
      if (!item.eq.hidden && item.result.ok) {
        list.push({ curve: item.result.curve, color: item.eq.color });
      }
    }
    return list;
  }, [parsedEntries]);

  // Sinkronkan daftar parameter dari semua persamaan aktif (K16)
  const activeParamNames = useMemo(() => {
    const names = new Set<string>();
    for (const entry of activeCurves) {
      for (const p of entry.curve.params) names.add(p);
    }
    return [...names];
  }, [activeCurves]);

  const resolvedParams = useMemo(() => {
    const out: Record<string, number> = {};
    for (const name of activeParamNames) {
      out[name] = paramValues[name]?.value ?? 1;
    }
    return out;
  }, [activeParamNames, paramValues]);

  const keyPoints = useMemo(() => {
    if (!display.showKeyPoints) return [];
    return findKeyPoints(
      activeCurves.map((c) => c.curve),
      box,
      resolvedParams,
    );
  }, [activeCurves, box, display.showKeyPoints, resolvedParams]);

  const tangentResult = useMemo(() => {
    if (!tangentEnabled) return null;
    const firstFn = activeCurves.find((c) => c.curve.kind === 'function');
    if (!firstFn || firstFn.curve.kind !== 'function') return null;
    return tangentAt((x) => firstFn.curve.kind === 'function' ? firstFn.curve.fn(x, resolvedParams) : NaN, tangentX);
  }, [activeCurves, resolvedParams, tangentEnabled, tangentX]);

  const areaValue = useMemo(() => {
    if (!areaEnabled) return null;
    const firstFn = activeCurves.find((c) => c.curve.kind === 'function');
    if (!firstFn || firstFn.curve.kind !== 'function') return null;
    return integrate((x) => firstFn.curve.kind === 'function' ? firstFn.curve.fn(x, resolvedParams) : NaN, areaA, areaB);
  }, [activeCurves, areaA, areaB, areaEnabled, resolvedParams]);

  const transformPairs = useMemo(() => {
    if (!transform.enabled) return [];
    return computeTransformPoints(transform);
  }, [transform]);

  // Pasang adaptor JSXGraph secara malas
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const adapter = createJsxGraphAdapter();
    adapterRef.current = adapter;
    let disposed = false;

    void adapter.mount(el, (nextBox) => {
      if (!disposed) setBox(nextBox);
    });

    return () => {
      disposed = true;
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
      adapter.dispose();
      adapterRef.current = null;
    };
  }, []);

  useEffect(() => {
    const adapter = adapterRef.current;
    if (!adapter) return;
    const theme = readThemeColors(boardContainerRef.current);
    adapter.render({
      curves: activeCurves,
      params: resolvedParams,
      box,
      display,
      keyPoints,
      tangent: tangentResult,
      area: { enabled: areaEnabled, a: areaA, b: areaB },
      transform,
      ...theme,
    });
  }, [activeCurves, areaA, areaB, areaEnabled, box, display, keyPoints, resolvedParams, tangentResult, transform]);

  useEffect(() => {
    adapterRef.current?.setLocked(writingMode);
  }, [writingMode]);

  const addEquationLine = (sourceText: string) => {
    const trimmed = sourceText.trim();
    if (!trimmed) return;
    const color = EQUATION_COLORS[equations.length % EQUATION_COLORS.length];
    setEquations((prev) => [...prev, { id: `eq-${Date.now()}-${prev.length}`, source: trimmed, hidden: false, color }]);
    setNewSource('');
  };

  const updateEquationSource = (id: string, source: string) => {
    setEquations((prev) => prev.map((e) => (e.id === id ? { ...e, source } : e)));
  };

  const toggleEquationHidden = (id: string) => {
    setEquations((prev) => prev.map((e) => (e.id === id ? { ...e, hidden: !e.hidden } : e)));
  };

  const removeEquation = (id: string) => {
    setEquations((prev) => prev.filter((e) => e.id !== id));
  };

  const setParamValue = (name: string, nextVal: number) => {
    setParamValues((prev) => {
      const cur = prev[name] ?? { name, value: 1, min: -10, max: 10, step: 0.5, initial: 1 };
      return { ...prev, [name]: { ...cur, value: Number(nextVal.toFixed(2)) } };
    });
  };

  const resetAllParams = () => {
    setParamValues((prev) => {
      const next: Record<string, GraphParam> = {};
      for (const name of activeParamNames) {
        const cur = prev[name];
        next[name] = cur
          ? { ...cur, value: cur.initial }
          : { name, value: 1, min: -10, max: 10, step: 0.5, initial: 1 };
      }
      return next;
    });
  };

  const zoomGraph = (factor: number) => {
    const cx = (box.xmin + box.xmax) / 2;
    const cy = (box.ymin + box.ymax) / 2;
    const hw = ((box.xmax - box.xmin) / 2) * factor;
    const hh = ((box.ymax - box.ymin) / 2) * factor;
    const next = { xmin: cx - hw, xmax: cx + hw, ymin: cy - hh, ymax: cy + hh };
    setBox(next);
    adapterRef.current?.setBox(next);
  };

  const recenterGraph = () => {
    setBox(DEFAULT_VIEW_BOX);
    adapterRef.current?.setBox(DEFAULT_VIEW_BOX);
  };

  const toggleTransformMode = () => {
    setTransform((prev) => {
      const nextEnabled = !prev.enabled;
      // K17: grid mati bawaan saat masuk mode Transformasi
      setDisplay((d) => ({ ...d, showGrid: !nextEnabled }));
      return { ...prev, enabled: nextEnabled };
    });
  };

  const playTransform = () => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    const start = performance.now();
    const durationMs = 700;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setTransform((prev) => ({ ...prev, progress: t }));
      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        animRef.current = null;
      }
    };
    setTransform((prev) => ({ ...prev, progress: 0 }));
    animRef.current = requestAnimationFrame(step);
  };

  // Konversi koordinat layar <-> koordinat grafik untuk anotasi di atas grafik (K20)
  const screenToGraph = (e: ReactPointerEvent<SVGSVGElement>): { x: number; y: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
    const ry = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0;
    return {
      x: box.xmin + rx * (box.xmax - box.xmin),
      y: box.ymax - ry * (box.ymax - box.ymin),
    };
  };

  const graphToSvgCoord = (pt: { x: number; y: number }): [number, number] => [
    ((pt.x - box.xmin) / (box.xmax - box.xmin)) * 400,
    ((box.ymax - pt.y) / (box.ymax - box.ymin)) * 300,
  ];

  const onOverlayPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!writingMode) return;
    const gPt = screenToGraph(e);
    if (writeTool === 'eraser') {
      const tol = (box.xmax - box.xmin) * 0.04;
      setAnnotations((prev) =>
        prev.filter((st) => !st.points.some((p) => Math.hypot(p.x - gPt.x, p.y - gPt.y) <= tol)),
      );
      return;
    }
    setLivePoints([gPt]);
  };

  const onOverlayPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!writingMode || !livePoints) return;
    const gPt = screenToGraph(e);
    setLivePoints((prev) => (prev ? [...prev, gPt] : null));
  };

  const onOverlayPointerUp = () => {
    if (!writingMode || !livePoints) return;
    if (livePoints.length >= 1) {
      const stroke: GraphAnnotationStroke = {
        kind: 'stroke',
        tool: writeTool === 'highlighter' ? 'highlighter' : 'pen',
        id: `ga-${Date.now()}`,
        version: 1,
        anchor: { targetId: 'grafik-utama', x: livePoints[0].x, y: livePoints[0].y },
        color: writeColor,
        size: writeTool === 'highlighter' ? 14 : 3,
        points: livePoints.map((p, idx) => ({ x: p.x, y: p.y, pressure: 0.5, t: idx * 16 })),
        options: { thinning: 0.2, smoothing: 0.6, streamline: 0.4, simulatePressure: true },
        bounds: { left: 0, top: 0, right: 0, bottom: 0 },
        graphSpace: true,
      };
      setAnnotations((prev) => [...prev, stroke]);
      setRedoAnnotations([]);
    }
    setLivePoints(null);
  };

  const undoAnnotation = () => {
    setAnnotations((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoAnnotations((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  };

  const redoAnnotation = () => {
    setRedoAnnotations((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setAnnotations((a) => [...a, last]);
      return prev.slice(0, -1);
    });
  };

  const theme = readThemeColors(boardContainerRef.current);

  const controlsSection = (
    <div className="flex flex-col gap-3 overflow-y-auto p-3">
      {/* Daftar persamaan (K14) */}
      <div className="flex flex-col gap-2">
        {equations.map((eq, idx) => {
          const parsed = parsedEntries[idx]?.result;
          return (
            <div key={eq.id} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-2 py-1">
                <span aria-hidden="true" className={`size-3 shrink-0 rounded-pill ${EQUATION_DOT_CLASS[eq.color]}`} />
                <input
                  type="text"
                  aria-label={`Persamaan ${idx + 1}`}
                  value={eq.source}
                  onChange={(e) => updateEquationSource(eq.id, e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={eq.hidden ? 'Tampilkan persamaan' : 'Sembunyikan persamaan'}
                  aria-pressed={eq.hidden}
                  onClick={() => toggleEquationHidden(eq.id)}
                  className={iconButtonVariants({ tone: eq.hidden ? 'active' : 'default', size: 'control' })}
                >
                  {eq.hidden ? <EyeOffIcon /> : <EyeIcon />}
                </button>
                <button
                  type="button"
                  aria-label={`Hapus persamaan ${idx + 1}`}
                  onClick={() => removeEquation(eq.id)}
                  className={iconButtonVariants({ tone: 'default', size: 'control' })}
                >
                  <TrashIcon />
                </button>
              </div>
              {parsed && !parsed.ok ? (
                <p className="text-xs text-pen-merah">{parsed.error}</p>
              ) : null}
            </div>
          );
        })}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addEquationLine(newSource);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            aria-label="Ketik persamaan baru"
            placeholder="Ketik persamaan..."
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            className="h-control-phone min-w-0 flex-1 rounded-panel border border-line bg-surface px-3 text-sm text-ink placeholder:text-placeholder focus-visible:outline-2 focus-visible:outline-accent wide:h-control-wide"
          />
          <button type="submit" className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5')}>
            <PlusIcon className="size-4" />
            <span>Tambah</span>
          </button>
        </form>
      </div>

      {/* Contoh persamaan (K14) */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Contoh persamaan">
        {GRAPH_EXAMPLES.map((ex) => {
          const ExampleIcon = EXAMPLE_ICONS[ex.label];
          return (
            <button
              key={ex.label}
              type="button"
              onClick={() => addEquationLine(ex.source)}
              className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'gap-1.5 bg-chip')}
            >
              {ExampleIcon ? <ExampleIcon className="size-4" /> : null}
              <span>{ex.label}</span>
            </button>
          );
        })}
      </div>

      {/* Parameter a, b, c (K16) */}
      {activeParamNames.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">Parameter</span>
            <button
              type="button"
              aria-label="Kembalikan nilai awal"
              onClick={resetAllParams}
              className={iconButtonVariants({ tone: 'default', size: 'control' })}
            >
              <ResetIcon />
            </button>
          </div>
          {activeParamNames.map((name) => {
            const p = paramValues[name] ?? { name, value: 1, min: -10, max: 10, step: 0.5, initial: 1 };
            return (
              <div key={name} className="flex items-center gap-2 text-sm">
                <span className="w-4 font-medium italic text-ink">{name}</span>
                <button
                  type="button"
                  aria-label={`Kurangi ${name}`}
                  onClick={() => setParamValue(name, p.value - p.step)}
                  className={iconButtonVariants({ tone: 'default', size: 'control' })}
                >
                  <MinusIcon />
                </button>
                <input
                  type="range"
                  aria-label={`Slider parameter ${name}`}
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={p.value}
                  onChange={(e) => setParamValue(name, Number(e.target.value))}
                  className="min-w-0 flex-1 accent-accent"
                />
                <button
                  type="button"
                  aria-label={`Tambah ${name}`}
                  onClick={() => setParamValue(name, p.value + p.step)}
                  className={iconButtonVariants({ tone: 'default', size: 'control' })}
                >
                  <PlusIcon />
                </button>
                <span className="w-10 text-right tabular-nums text-ink">{p.value}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Garis singgung (K15) */}
      {tangentEnabled ? (
        <div className="flex flex-wrap items-center gap-2 rounded-panel border border-line bg-surface p-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-medium text-pen-oranye">
            <TangentIcon className="size-4" />
            <span>Singgung x =</span>
          </span>
          <input
            type="number"
            aria-label="Nilai x garis singgung"
            value={tangentX}
            onChange={(e) => setTangentX(Number(e.target.value))}
            className="w-20 rounded-panel border border-line bg-chip px-2 py-1 text-ink"
          />
          <span className="text-ink-muted">
            {tangentResult
              ? `m = ${formatGraphNumber(tangentResult.slope)}; ${tangentResult.equation}`
              : 'Tidak terdefinisi'}
          </span>
        </div>
      ) : null}

      {/* Luas daerah (K15) */}
      {areaEnabled ? (
        <div className="flex flex-wrap items-center gap-2 rounded-panel border border-line bg-surface p-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-medium text-accent">
            <AreaIcon className="size-4" />
            <span>Luas batas</span>
          </span>
          <input
            type="number"
            aria-label="Batas bawah luas"
            value={areaA}
            onChange={(e) => setAreaA(Number(e.target.value))}
            className="w-16 rounded-panel border border-line bg-chip px-2 py-1 text-ink"
          />
          <span>s/d</span>
          <input
            type="number"
            aria-label="Batas atas luas"
            value={areaB}
            onChange={(e) => setAreaB(Number(e.target.value))}
            className="w-16 rounded-panel border border-line bg-chip px-2 py-1 text-ink"
          />
          <span className="font-medium text-ink">
            {areaValue !== null ? `= ${formatGraphNumber(areaValue)}` : 'Tak terhingga'}
          </span>
        </div>
      ) : null}

      {/* Transformasi (K17) */}
      {transform.enabled ? (
        <div className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-3 text-sm">
          <div className="flex flex-wrap gap-1">
            {(['translate', 'rotate', 'reflect', 'dilate'] as TransformKind[]).map((kind) => {
              const KindIcon = TRANSFORM_ICONS[kind];
              return (
              <button
                key={kind}
                type="button"
                aria-pressed={transform.kind === kind}
                onClick={() => setTransform((t) => ({ ...t, kind }))}
                className={iconButtonVariants(
                  { tone: transform.kind === kind ? 'active' : 'default', size: 'compact' },
                  'gap-1.5',
                )}
              >
                <KindIcon className="size-4" />
                <span>{TRANSFORM_LABELS[kind]}</span>
              </button>
              );
            })}
          </div>

          {transform.kind === 'translate' ? (
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1">
                <span>dx</span>
                <input
                  type="number"
                  value={transform.tx}
                  onChange={(e) => setTransform((t) => ({ ...t, tx: Number(e.target.value) }))}
                  className="w-16 rounded-panel border border-line bg-chip px-2 py-1"
                />
              </label>
              <label className="flex items-center gap-1">
                <span>dy</span>
                <input
                  type="number"
                  value={transform.ty}
                  onChange={(e) => setTransform((t) => ({ ...t, ty: Number(e.target.value) }))}
                  className="w-16 rounded-panel border border-line bg-chip px-2 py-1"
                />
              </label>
            </div>
          ) : transform.kind === 'rotate' ? (
            <label className="flex items-center gap-2">
              <span>Sudut (°)</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={15}
                value={transform.angleDeg}
                onChange={(e) => setTransform((t) => ({ ...t, angleDeg: Number(e.target.value) }))}
                className="flex-1 accent-accent"
              />
              <span className="tabular-nums">{`${transform.angleDeg}°`}</span>
            </label>
          ) : transform.kind === 'reflect' ? (
            <label className="flex items-center gap-2">
              <span>Cermin (°)</span>
              <input
                type="range"
                min={0}
                max={180}
                step={15}
                value={transform.mirrorDeg}
                onChange={(e) => setTransform((t) => ({ ...t, mirrorDeg: Number(e.target.value) }))}
                className="flex-1 accent-accent"
              />
              <span className="tabular-nums">{`${transform.mirrorDeg}°`}</span>
            </label>
          ) : (
            <label className="flex items-center gap-2">
              <span>Skala k</span>
              <input
                type="range"
                min={-3}
                max={3}
                step={0.5}
                value={transform.scaleK}
                onChange={(e) => setTransform((t) => ({ ...t, scaleK: Number(e.target.value) }))}
                className="flex-1 accent-accent"
              />
              <span className="tabular-nums">{transform.scaleK}</span>
            </label>
          )}

          <div className="flex flex-wrap gap-2 text-xs text-ink">
            {transformPairs.map((pair) => (
              <span key={pair.label} className="rounded-pill bg-chip px-2 py-1 tabular-nums">
                {`${pair.label}${formatCoordLabel(pair.from[0], pair.from[1])} → ${pair.label}'${formatCoordLabel(pair.to[0], pair.to[1])}`}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={playTransform}
            className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5')}
          >
            <PlayIcon className="size-4" />
            <span>Putar</span>
          </button>
        </div>
      ) : null}

      {/* Ringkasan titik penting */}
      {display.showKeyPoints && keyPoints.length > 0 ? (
        <div className="flex flex-col gap-1 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <PinIcon className="size-4" />
            <span>Titik penting</span>
          </span>
          <ul className="flex flex-col gap-1">
            {keyPoints.slice(0, 8).map((pt, idx) => (
              <li key={`${pt.kind}-${idx}`} className="flex items-center justify-between gap-2">
                <span>{KEY_POINT_LABELS[pt.kind]}</span>
                <span className="rounded-pill bg-chip px-2 py-1 tabular-nums text-ink">
                  {formatCoordLabel(pt.x, pt.y)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'w-full gap-2 border border-line text-accent')}
      >
        <DownloadIcon className="size-4" />
        <span>Sisipkan ke papan</span>
      </button>
    </div>
  );

  const graphViewportContent = (
    <>
      <div role="img" aria-label="Bidang grafik" className="absolute inset-0">
        <div ref={boardContainerRef} className="h-full w-full" />
      </div>

      {/* Lapisan menulis di atas grafik (K20): disimpan dalam koordinat grafik */}
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="none"
        onPointerDown={onOverlayPointerDown}
        onPointerMove={onOverlayPointerMove}
        onPointerUp={onOverlayPointerUp}
        className={`absolute inset-0 h-full w-full ${writingMode ? 'kanvas pointer-events-auto' : 'pointer-events-none'}`}
      >
        {annotations.map((st) => {
          const pts = st.points.map((p) => graphToSvgCoord(p).join(',')).join(' ');
          return (
            <polyline
              key={st.id}
              points={pts}
              fill="none"
              stroke={theme.colors[st.color]}
              strokeWidth={st.tool === 'highlighter' ? 12 : 3}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={st.tool === 'highlighter' ? 0.35 : 1}
            />
          );
        })}
        {livePoints && livePoints.length > 0 ? (
          <polyline
            points={livePoints.map((p) => graphToSvgCoord(p).join(',')).join(' ')}
            fill="none"
            stroke={theme.colors[writeColor]}
            strokeWidth={writeTool === 'highlighter' ? 12 : 3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={writeTool === 'highlighter' ? 0.35 : 1}
          />
        ) : null}
      </svg>

      {/* Kontrol zoom */}
      <div className="absolute right-3 bottom-3 flex flex-col gap-1 rounded-panel border border-line bg-surface p-1">
        <button
          type="button"
          aria-label="Perbesar grafik"
          onClick={() => zoomGraph(0.8)}
          className={iconButtonVariants({ tone: 'default', size: 'control' })}
        >
          <PlusIcon />
        </button>
        <button
          type="button"
          aria-label="Perkecil grafik"
          onClick={() => zoomGraph(1.25)}
          className={iconButtonVariants({ tone: 'default', size: 'control' })}
        >
          <MinusIcon />
        </button>
        <button
          type="button"
          aria-label="Pusatkan grafik"
          onClick={recenterGraph}
          className={iconButtonVariants({ tone: 'default', size: 'control' })}
        >
          <CenterIcon />
        </button>
      </div>

      {/* Bilah menulis di atas grafik (K20) */}
      {writingMode ? (
        <div className="absolute top-3 left-1/2 flex max-w-full -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-pill border border-line bg-surface p-1">
          <button
            type="button"
            aria-label="Pena grafik"
            aria-pressed={writeTool === 'pen'}
            onClick={() => setWriteTool('pen')}
            className={iconButtonVariants({ tone: writeTool === 'pen' ? 'active' : 'default', size: 'control' })}
          >
            <PenIcon />
          </button>
          <button
            type="button"
            aria-label="Stabilo grafik"
            aria-pressed={writeTool === 'highlighter'}
            onClick={() => setWriteTool('highlighter')}
            className={iconButtonVariants({
              tone: writeTool === 'highlighter' ? 'active' : 'default',
              size: 'control',
            })}
          >
            <HighlighterIcon />
          </button>
          <button
            type="button"
            aria-label="Penghapus grafik"
            aria-pressed={writeTool === 'eraser'}
            onClick={() => setWriteTool('eraser')}
            className={iconButtonVariants({ tone: writeTool === 'eraser' ? 'active' : 'default', size: 'control' })}
          >
            <EraserIcon />
          </button>
          {ANNOTATION_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={`Warna ${c.label}`}
              aria-pressed={writeColor === c.id}
              onClick={() => setWriteColor(c.id)}
              className={`size-control-phone rounded-pill border ${c.kelas} ${
                writeColor === c.id ? 'border-ink ring-2 ring-accent' : 'border-line'
              }`}
            />
          ))}
          <button
            type="button"
            aria-label="Urungkan anotasi"
            disabled={annotations.length === 0}
            onClick={undoAnnotation}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <UndoIcon />
          </button>
          <button
            type="button"
            aria-label="Ulangi anotasi"
            disabled={redoAnnotations.length === 0}
            onClick={redoAnnotation}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <RedoIcon />
          </button>
          <button
            type="button"
            onClick={() => setWritingMode(false)}
            className={iconButtonVariants({ tone: 'active', size: 'compact' }, 'gap-1.5')}
          >
            <CheckIcon className="size-4" />
            <span>Selesai</span>
          </button>
        </div>
      ) : (
        <div
          role="group"
          aria-label="Alat grafik"
          className="absolute top-3 left-1/2 flex max-w-full -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-pill border border-line bg-surface p-1"
        >
          <button
            type="button"
            aria-label="Titik penting"
            aria-pressed={display.showKeyPoints}
            onClick={() => setDisplay((d) => ({ ...d, showKeyPoints: !d.showKeyPoints }))}
            className={iconButtonVariants({ tone: display.showKeyPoints ? 'active' : 'default', size: 'control' })}
          >
            <PinIcon />
          </button>
          <button
            type="button"
            aria-label="Garis singgung"
            aria-pressed={tangentEnabled}
            onClick={() => setTangentEnabled((v) => !v)}
            className={iconButtonVariants({ tone: tangentEnabled ? 'active' : 'default', size: 'control' })}
          >
            <TangentIcon />
          </button>
          <button
            type="button"
            aria-label="Luas"
            aria-pressed={areaEnabled}
            onClick={() => setAreaEnabled((v) => !v)}
            className={iconButtonVariants({ tone: areaEnabled ? 'active' : 'default', size: 'control' })}
          >
            <AreaIcon />
          </button>
          <button
            type="button"
            aria-label="Grid"
            aria-pressed={display.showGrid}
            onClick={() => setDisplay((d) => ({ ...d, showGrid: !d.showGrid }))}
            className={iconButtonVariants({ tone: display.showGrid ? 'active' : 'default', size: 'control' })}
          >
            <GridLinesIcon />
          </button>
          <button
            type="button"
            aria-label="Angka besar"
            aria-pressed={display.largeNumbers}
            onClick={() => setDisplay((d) => ({ ...d, largeNumbers: !d.largeNumbers }))}
            className={iconButtonVariants({ tone: display.largeNumbers ? 'active' : 'default', size: 'control' })}
          >
            <TextSizeIcon />
          </button>
          <button
            type="button"
            aria-label="Transformasi"
            aria-pressed={transform.enabled}
            onClick={toggleTransformMode}
            className={iconButtonVariants({ tone: transform.enabled ? 'active' : 'default', size: 'control' })}
          >
            <TransformIcon />
          </button>
          <span aria-hidden="true" className="h-5 w-px shrink-0 bg-line" />
          <button
            type="button"
            aria-label="Menulis di atas grafik"
            onClick={() => setWritingMode(true)}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <PenIcon />
          </button>
        </div>
      )}
    </>
  );

  const isWideFullscreen = fullscreen && layout === 'wide';

  return (
    <div
      role="region"
      aria-label="Panel Grafik"
      className={
        fullscreen || layout === 'phone'
          ? 'fixed inset-0 z-40 flex flex-col bg-surface'
          : 'fixed inset-y-0 left-0 z-40 flex w-96 flex-col border-r border-line bg-surface'
      }
    >
      <header className="flex items-center justify-between border-b border-line px-3 py-2">
        <h2 className="text-base font-semibold text-ink">Grafik</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Pratinjau gambar grafik"
            onClick={() => setPreviewOpen(true)}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <DownloadIcon />
          </button>
          <button
            type="button"
            aria-label={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            aria-pressed={fullscreen}
            onClick={() => setFullscreen((f) => !f)}
            className={iconButtonVariants({ tone: fullscreen ? 'active' : 'default', size: 'control' })}
          >
            {fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
          </button>
          <button
            type="button"
            aria-label="Tutup panel grafik"
            onClick={onClose}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <CloseIcon />
          </button>
        </div>
      </header>

      <div className={isWideFullscreen ? 'flex min-h-0 flex-1 flex-row' : 'flex min-h-0 flex-1 flex-col'}>
        <div
          className={
            isWideFullscreen
              ? 'relative order-2 min-h-0 flex-1 overflow-hidden bg-surface'
              : layout === 'phone'
                ? 'relative order-1 h-64 shrink-0 overflow-hidden border-b border-line bg-surface'
                : 'relative order-1 h-72 shrink-0 overflow-hidden border-b border-line bg-surface'
          }
        >
          {graphViewportContent}
        </div>
        <div
          className={
            isWideFullscreen
              ? 'order-1 w-96 shrink-0 overflow-y-auto border-r border-line'
              : 'order-2 min-h-0 flex-1 overflow-y-auto'
          }
        >
          {controlsSection}
        </div>
      </div>

      <GraphPreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        curves={activeCurves}
        params={resolvedParams}
        box={box}
        keyPoints={keyPoints}
        colors={theme.colors}
        axisColor={theme.axisColor}
        surfaceColor={theme.surfaceColor}
        onPlaceOnBoard={onPlaceOnBoard}
      />
    </div>
  );
}
