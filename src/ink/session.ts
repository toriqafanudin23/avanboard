import { screenToWorld, type Camera } from '../canvas/camera';
import {
  buildStrokeOutline,
  computeOutlineBounds,
  isFarEnough,
  type OutlinePoint,
} from './contour';
import { OneEuroFilter2D } from './oneEuro';
import { hasRealPressure } from './pointer';
import {
  DEFAULT_INK_PARAMS,
  HIGHLIGHTER_WIDTH_MULTIPLIER,
  type InkContourOptions,
  type InkEngineParams,
  type PenColorId,
  type PointerKind,
  type RawInputPoint,
  type StrokeData,
  type StrokeToolKind,
  type WorldStrokePoint,
} from './types';

export interface StrokeSessionConfig {
  id: string;
  color: PenColorId;
  tool?: StrokeToolKind;
  pointerType: PointerKind;
  initialPressure?: number;
  params?: Partial<InkEngineParams>;
}

export interface StrokeSession {
  readonly id: string;
  readonly color: PenColorId;
  readonly tool: StrokeToolKind;
  readonly rawPointCount: number;
  readonly keptPointCount: number;
  addSamples(samples: readonly RawInputPoint[], camera: Camera): void;
  setPredicted(samples: readonly RawInputPoint[], camera: Camera): void;
  /** Pastikan titik mentah terakhir tercatat saat pena diangkat agar ujung goresan tidak tertinggal. */
  flush(camera: Camera): void;
  /** Kontur sementara untuk overlay (titik tersimpan + titik prediksi). */
  getPreviewOutline(): OutlinePoint[];
  /** Jumlah titik dunia yang saat ini ada di pratinjau (termasuk prediksi). */
  getPreviewPoints(): WorldStrokePoint[];
  finish(): StrokeData | null;
}

export function resolveContourOptions(
  pointerType: PointerKind,
  initialPressure: number | undefined,
  params: InkEngineParams,
  tool: StrokeToolKind = 'pen',
): InkContourOptions {
  if (tool === 'highlighter') {
    return {
      thinning: 0,
      smoothing: params.smoothing,
      streamline: params.streamline,
      simulatePressure: false,
    };
  }
  const realPressure = hasRealPressure(pointerType, initialPressure);
  return {
    thinning: realPressure ? params.thinningPen : params.thinningSimulated,
    smoothing: params.smoothing,
    streamline: params.streamline,
    simulatePressure: !realPressure,
  };
}

/**
 * Mengelola satu goresan aktif:
 * 1. One Euro Filter di ruang layar (piksel CSS)
 * 2. Buang titik terlalu dekat (< minStepPx) di ruang layar
 * 3. Konversi ke koordinat dunia
 * 4. Prediksi ujung garis tanpa memutasi titik tersimpan
 */
export function createStrokeSession(config: StrokeSessionConfig): StrokeSession {
  const tool: StrokeToolKind = config.tool ?? 'pen';
  const params: InkEngineParams = { ...DEFAULT_INK_PARAMS, ...config.params };
  const strokeSize = tool === 'highlighter' ? params.size * HIGHLIGHTER_WIDTH_MULTIPLIER : params.size;
  const contourOptions = resolveContourOptions(config.pointerType, config.initialPressure, params, tool);
  const filter = new OneEuroFilter2D({
    minCutoff: params.minCutoff,
    beta: params.beta,
    derivCutoff: params.derivCutoff,
  });

  const worldPoints: WorldStrokePoint[] = [];
  let lastKeptScreen: { x: number; y: number } | undefined;
  let lastRawSample: RawInputPoint | undefined;
  let smoothedPressure = 0.5;
  let lastPressureTimeMs: number | null = null;
  let predictedWorldPoints: WorldStrokePoint[] = [];
  let rawCount = 0;

  const smoothPressure = (rawPressure: number, timeMs: number): number => {
    const target = Number.isFinite(rawPressure) && rawPressure > 0 ? rawPressure : smoothedPressure;
    if (lastPressureTimeMs === null) {
      lastPressureTimeMs = timeMs;
      smoothedPressure = target;
      return smoothedPressure;
    }
    const dtMs = Math.max(2, timeMs - lastPressureTimeMs);
    lastPressureTimeMs = timeMs;
    if (params.pressureMs > 0) {
      smoothedPressure += (target - smoothedPressure) * (dtMs / (dtMs + params.pressureMs));
    } else {
      smoothedPressure = target;
    }
    return smoothedPressure;
  };

  const pushSample = (sample: RawInputPoint, camera: Camera) => {
    rawCount += 1;
    lastRawSample = sample;
    const pressure = smoothPressure(sample.pressure, sample.t);
    const filtered = filter.filter(sample.x, sample.y, sample.t);
    if (!isFarEnough(lastKeptScreen, filtered, params.minStepPx)) return;
    lastKeptScreen = filtered;
    const world = screenToWorld(camera, filtered);
    worldPoints.push({
      x: world.x,
      y: world.y,
      pressure,
      t: sample.t,
    });
  };

  return {
    id: config.id,
    color: config.color,
    tool,
    get rawPointCount() {
      return rawCount;
    },
    get keptPointCount() {
      return worldPoints.length;
    },
    addSamples(samples, camera) {
      for (const sample of samples) {
        pushSample(sample, camera);
      }
      predictedWorldPoints = [];
    },
    setPredicted(samples, camera) {
      if (samples.length === 0 || worldPoints.length === 0) {
        predictedWorldPoints = [];
        return;
      }
      const previewFilter = filter.clone();
      let prevScreen = lastKeptScreen;
      const nextPredicted: WorldStrokePoint[] = [];
      for (const sample of samples) {
        const filtered = previewFilter.filter(sample.x, sample.y, sample.t);
        if (!isFarEnough(prevScreen, filtered, params.minStepPx)) continue;
        prevScreen = filtered;
        const world = screenToWorld(camera, filtered);
        nextPredicted.push({
          x: world.x,
          y: world.y,
          pressure: sample.pressure,
          t: sample.t,
        });
      }
      predictedWorldPoints = nextPredicted;
    },
    flush(camera) {
      if (!lastRawSample || !lastKeptScreen) return;
      if (Math.hypot(lastRawSample.x - lastKeptScreen.x, lastRawSample.y - lastKeptScreen.y) < 0.05) return;
      lastKeptScreen = { x: lastRawSample.x, y: lastRawSample.y };
      const world = screenToWorld(camera, lastKeptScreen);
      worldPoints.push({
        x: world.x,
        y: world.y,
        pressure: smoothedPressure,
        t: lastRawSample.t,
      });
    },
    getPreviewPoints() {
      if (predictedWorldPoints.length === 0) return worldPoints.slice();
      return [...worldPoints, ...predictedWorldPoints];
    },
    getPreviewOutline() {
      const pts = this.getPreviewPoints();
      return buildStrokeOutline(pts, strokeSize, contourOptions, false);
    },
    finish() {
      if (worldPoints.length === 0) return null;
      const outline = buildStrokeOutline(worldPoints, strokeSize, contourOptions, true);
      const bounds = computeOutlineBounds(outline, worldPoints, strokeSize / 2);
      return {
        kind: 'stroke',
        tool,
        id: config.id,
        version: 1,
        anchor: null,
        color: config.color,
        size: strokeSize,
        points: worldPoints.slice(),
        options: contourOptions,
        bounds,
      };
    },
  };
}
