import { useEffect, useId, useRef, useState } from 'react';
import { createCanvasController, type CanvasController } from '../canvas';
import {
  DEFAULT_INK_PARAMS,
  SAMPLE_RECORDING,
  parseRecordingJson,
  replayRecording,
  type InkEngineParams,
  type StrokeRecording,
} from '../ink';

const BTN_SECONDARY =
  'inline-flex h-control-phone items-center justify-center rounded-pill border border-line bg-surface px-4 text-ink hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent wide:h-control-wide';

const BTN_PRIMARY =
  'inline-flex h-control-phone items-center justify-center rounded-pill bg-accent px-4 text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent wide:h-control-wide';

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function SliderRow({ label, value, min, max, step, onChange }: SliderRowProps) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular-nums text-ink-muted">{value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-accent"
      />
    </label>
  );
}

interface ReplayStats {
  strokes: number;
  rawPoints: number;
  keptPoints: number;
}

export function Penyetel() {
  const committedRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<CanvasController | null>(null);

  const [params, setParams] = useState<InkEngineParams>(DEFAULT_INK_PARAMS);
  const [recording, setRecording] = useState(false);
  const [activeRec, setActiveRec] = useState<StrokeRecording | null>(null);
  const [jsonText, setJsonText] = useState(() => JSON.stringify(SAMPLE_RECORDING, null, 2));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<ReplayStats>({ strokes: 0, rawPoints: 0, keptPoints: 0 });

  useEffect(() => {
    const committed = committedRef.current;
    const overlay = overlayRef.current;
    if (!committed || !overlay) return;

    const controller = createCanvasController(committed, {
      overlayCanvas: overlay,
      mode: 'pen',
      autoStraighten: false,
      enableShortcuts: false,
      inkParams: DEFAULT_INK_PARAMS,
    });
    controllerRef.current = controller;

    const unsubStrokes = controller.subscribeStrokes((strokes) => {
      setStats((prev) => ({
        ...prev,
        strokes: strokes.length,
        keptPoints: strokes.reduce((sum, s) => sum + s.points.length, 0),
      }));
    });

    return () => {
      unsubStrokes();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const applyReplay = (rec: StrokeRecording, nextParams: InkEngineParams) => {
    const result = replayRecording(rec, { params: nextParams });
    controllerRef.current?.setStrokes(result.strokes);
    setStats({
      strokes: result.strokes.length,
      rawPoints: result.rawPointCount,
      keptPoints: result.keptPointCount,
    });
  };

  const updateParam = <K extends keyof InkEngineParams>(key: K, value: InkEngineParams[K]) => {
    const next = { ...params, [key]: value };
    setParams(next);
    controllerRef.current?.setInkParams(next);
    if (activeRec) {
      applyReplay(activeRec, next);
    }
  };

  const toggleRecording = () => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (!recording) {
      setErrorMsg(null);
      controller.clearStrokes();
      setActiveRec(null);
      controller.startRecording();
      setRecording(true);
    } else {
      const captured = controller.stopRecording();
      setRecording(false);
      if (captured) {
        setActiveRec(captured);
        setJsonText(JSON.stringify(captured, null, 2));
        applyReplay(captured, params);
      }
    }
  };

  const handleReplay = () => {
    try {
      const parsed = parseRecordingJson(jsonText);
      setErrorMsg(null);
      setActiveRec(parsed);
      applyReplay(parsed, params);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca JSON rekaman');
    }
  };

  const handleLoadSample = () => {
    setErrorMsg(null);
    setJsonText(JSON.stringify(SAMPLE_RECORDING, null, 2));
    setActiveRec(SAMPLE_RECORDING);
    applyReplay(SAMPLE_RECORDING, params);
  };

  const handleClear = () => {
    setErrorMsg(null);
    setActiveRec(null);
    controllerRef.current?.clearStrokes();
    setStats({ strokes: 0, rawPoints: 0, keptPoints: 0 });
  };

  const handleResetParams = () => {
    setParams(DEFAULT_INK_PARAMS);
    controllerRef.current?.setInkParams(DEFAULT_INK_PARAMS);
    if (activeRec) {
      applyReplay(activeRec, DEFAULT_INK_PARAMS);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-ink">Penyetel Filter Goresan</h1>
          <p className="text-sm text-ink-muted">
            Uji One Euro Filter, perfect-freehand, dan rekam/putar ulang masukan JSON.
          </p>
        </div>
        <a href="#/kanvas" className={BTN_SECONDARY}>
          Kembali ke kanvas
        </a>
      </header>

      <div className="flex flex-col gap-4 wide:grid wide:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="relative h-64 w-full overflow-hidden rounded-panel border border-line bg-surface wide:h-96">
            <canvas
              ref={committedRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 block h-full w-full"
            />
            <canvas
              ref={overlayRef}
              role="img"
              aria-label="Area uji goresan"
              className="kanvas absolute inset-0 block h-full w-full"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={toggleRecording} className={BTN_PRIMARY}>
              {recording ? 'Hentikan rekam' : 'Rekam'}
            </button>
            <button type="button" onClick={handleReplay} className={BTN_SECONDARY}>
              Putar ulang
            </button>
            <button type="button" onClick={handleLoadSample} className={BTN_SECONDARY}>
              Muat contoh
            </button>
            <button type="button" onClick={handleClear} className={BTN_SECONDARY}>
              Bersihkan
            </button>
          </div>

          <p className="text-sm tabular-nums text-ink-muted">
            {`Goresan: ${stats.strokes} · Titik mentah: ${stats.rawPoints} · Titik tersaring: ${stats.keptPoints}`}
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Parameter</h2>
            <button type="button" onClick={handleResetParams} className={BTN_SECONDARY}>
              Kembalikan bawaan
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 wide:grid-cols-2">
            <SliderRow
              label="minCutoff"
              value={params.minCutoff}
              min={0.5}
              max={12}
              step={0.1}
              onChange={(v) => updateParam('minCutoff', v)}
            />
            <SliderRow
              label="beta"
              value={params.beta}
              min={0}
              max={0.2}
              step={0.005}
              onChange={(v) => updateParam('beta', v)}
            />
            <SliderRow
              label="thinning"
              value={params.thinningPen}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => updateParam('thinningPen', v)}
            />
            <SliderRow
              label="streamline"
              value={params.streamline}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => updateParam('streamline', v)}
            />
            <SliderRow
              label="smoothing"
              value={params.smoothing}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => updateParam('smoothing', v)}
            />
            <SliderRow
              label="minStepPx"
              value={params.minStepPx}
              min={0}
              max={5}
              step={0.1}
              onChange={(v) => updateParam('minStepPx', v)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="rekaman-json" className="text-sm font-medium text-ink">
              JSON Rekaman Masukan
            </label>
            <textarea
              id="rekaman-json"
              rows={6}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              className="w-full rounded-panel border border-line bg-chip p-3 font-mono text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            {errorMsg ? (
              <p role="alert" className="text-sm text-pen-merah">
                {errorMsg}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
