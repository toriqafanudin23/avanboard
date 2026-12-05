import { buildStrokeOutline, svgPathFromOutline } from './contour';
import { createStrokeSession } from './session';
import type {
  CameraSnapshot,
  InkEngineParams,
  PenColorId,
  PointerKind,
  RawInputPoint,
  RecordedPointerEvent,
  StrokeData,
  StrokeRecording,
} from './types';

export interface Recorder {
  recordDown(pointerId: number, pointerType: PointerKind, samples: RawInputPoint[]): void;
  recordMove(
    pointerId: number,
    pointerType: PointerKind,
    samples: RawInputPoint[],
    predicted?: RawInputPoint[],
  ): void;
  recordUp(pointerId: number, pointerType: PointerKind, samples: RawInputPoint[]): void;
  recordCancel(pointerId: number, pointerType: PointerKind): void;
  exportRecording(): StrokeRecording;
  readonly eventCount: number;
}

export function createRecorder(camera: CameraSnapshot): Recorder {
  const events: RecordedPointerEvent[] = [];
  const clonePoints = (pts: readonly RawInputPoint[]) => pts.map((p) => ({ ...p }));

  return {
    get eventCount() {
      return events.length;
    },
    recordDown(pointerId, pointerType, samples) {
      events.push({ type: 'down', pointerId, pointerType, samples: clonePoints(samples) });
    },
    recordMove(pointerId, pointerType, samples, predicted) {
      events.push({
        type: 'move',
        pointerId,
        pointerType,
        samples: clonePoints(samples),
        ...(predicted && predicted.length > 0 ? { predicted: clonePoints(predicted) } : {}),
      });
    },
    recordUp(pointerId, pointerType, samples) {
      events.push({ type: 'up', pointerId, pointerType, samples: clonePoints(samples) });
    },
    recordCancel(pointerId, pointerType) {
      events.push({ type: 'cancel', pointerId, pointerType, samples: [] });
    },
    exportRecording() {
      return {
        version: 1,
        camera: { ...camera },
        events: events.map((ev) => ({
          ...ev,
          samples: clonePoints(ev.samples),
          ...(ev.predicted ? { predicted: clonePoints(ev.predicted) } : {}),
        })),
      };
    },
  };
}

export interface ReplayResult {
  strokes: StrokeData[];
  svgPaths: string[];
  rawPointCount: number;
  keptPointCount: number;
}

export function replayRecording(
  recording: StrokeRecording,
  options: {
    params?: Partial<InkEngineParams>;
    color?: PenColorId;
    idPrefix?: string;
  } = {},
): ReplayResult {
  const color = options.color ?? 'hitam';
  const idPrefix = options.idPrefix ?? 'replay';
  const sessions = new Map<number, ReturnType<typeof createStrokeSession>>();
  const strokes: StrokeData[] = [];
  const svgPaths: string[] = [];
  let strokeSeq = 0;
  let rawPointCount = 0;
  let keptPointCount = 0;

  for (const ev of recording.events) {
    if (ev.type === 'down') {
      strokeSeq += 1;
      const session = createStrokeSession({
        id: `${idPrefix}-${strokeSeq}`,
        color,
        pointerType: ev.pointerType,
        initialPressure: ev.samples[0]?.pressure,
        params: options.params,
      });
      session.addSamples(ev.samples, recording.camera);
      sessions.set(ev.pointerId, session);
    } else if (ev.type === 'move') {
      const session = sessions.get(ev.pointerId);
      if (!session) continue;
      session.addSamples(ev.samples, recording.camera);
      if (ev.predicted) {
        session.setPredicted(ev.predicted, recording.camera);
      }
    } else if (ev.type === 'up') {
      const session = sessions.get(ev.pointerId);
      if (!session) continue;
      if (ev.samples.length > 0) {
        session.addSamples(ev.samples, recording.camera);
      }
      session.flush(recording.camera);
      rawPointCount += session.rawPointCount;
      keptPointCount += session.keptPointCount;
      const stroke = session.finish();
      sessions.delete(ev.pointerId);
      if (stroke) {
        strokes.push(stroke);
        const outline = buildStrokeOutline(stroke.points, stroke.size, stroke.options, true);
        svgPaths.push(svgPathFromOutline(outline, true));
      }
    } else if (ev.type === 'cancel') {
      const session = sessions.get(ev.pointerId);
      if (session) {
        rawPointCount += session.rawPointCount;
      }
      sessions.delete(ev.pointerId);
    }
  }

  return { strokes, svgPaths, rawPointCount, keptPointCount };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRawPoint(value: unknown): value is RawInputPoint {
  if (!isRecord(value)) return false;
  return (
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    typeof value.y === 'number' &&
    Number.isFinite(value.y) &&
    typeof value.pressure === 'number' &&
    Number.isFinite(value.pressure) &&
    typeof value.t === 'number' &&
    Number.isFinite(value.t)
  );
}

/** Validasi dan parse JSON rekaman masukan dengan pesan kesalahan yang jelas. */
export function parseRecordingJson(raw: string): StrokeRecording {
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.camera) || !Array.isArray(parsed.events)) {
    throw new Error('Format JSON rekaman tidak valid');
  }
  const { x, y, zoom } = parsed.camera;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof zoom !== 'number' || !(zoom > 0)) {
    throw new Error('Kamera rekaman tidak valid');
  }

  const events: RecordedPointerEvent[] = parsed.events.map((ev) => {
    if (!isRecord(ev)) throw new Error('Event rekaman tidak valid');
    const { type, pointerId, pointerType, samples, predicted } = ev;
    if (type !== 'down' && type !== 'move' && type !== 'up' && type !== 'cancel') {
      throw new Error('Jenis event rekaman tidak valid');
    }
    if (typeof pointerId !== 'number') throw new Error('pointerId tidak valid');
    if (pointerType !== 'pen' && pointerType !== 'mouse' && pointerType !== 'touch') {
      throw new Error('pointerType tidak valid');
    }
    if (!Array.isArray(samples) || !samples.every(isRawPoint)) {
      throw new Error('Daftar titik rekaman tidak valid');
    }
    if (predicted !== undefined && (!Array.isArray(predicted) || !predicted.every(isRawPoint))) {
      throw new Error('Titik prediksi rekaman tidak valid');
    }
    return { type, pointerId, pointerType, samples, ...(predicted ? { predicted } : {}) };
  });

  return {
    version: 1,
    camera: { x, y, zoom },
    events,
  };
}

/** Rekaman contoh bawaan untuk pengujian regresi dan pratinjau cepat di halaman Penyetel. */
export const SAMPLE_RECORDING: StrokeRecording = {
  version: 1,
  camera: { x: 0, y: 0, zoom: 1 },
  events: [
    {
      type: 'down',
      pointerId: 1,
      pointerType: 'pen',
      samples: [{ x: 40, y: 80, pressure: 0.35, t: 0 }],
    },
    {
      type: 'move',
      pointerId: 1,
      pointerType: 'pen',
      samples: [
        { x: 52, y: 92, pressure: 0.5, t: 8 },
        { x: 66, y: 112, pressure: 0.65, t: 16 },
        { x: 80, y: 134, pressure: 0.72, t: 24 },
      ],
      predicted: [{ x: 96, y: 152, pressure: 0.72, t: 32 }],
    },
    {
      type: 'move',
      pointerId: 1,
      pointerType: 'pen',
      samples: [
        { x: 94, y: 146, pressure: 0.7, t: 32 },
        { x: 112, y: 140, pressure: 0.68, t: 40 },
        { x: 132, y: 118, pressure: 0.62, t: 48 },
        { x: 154, y: 92, pressure: 0.55, t: 56 },
      ],
    },
    {
      type: 'move',
      pointerId: 1,
      pointerType: 'pen',
      samples: [
        { x: 176, y: 74, pressure: 0.48, t: 64 },
        { x: 198, y: 68, pressure: 0.42, t: 72 },
        { x: 220, y: 72, pressure: 0.36, t: 80 },
      ],
    },
    {
      type: 'up',
      pointerId: 1,
      pointerType: 'pen',
      samples: [{ x: 228, y: 76, pressure: 0.2, t: 88 }],
    },
  ],
};
