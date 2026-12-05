import { describe, expect, it } from 'vitest';
import {
  SAMPLE_RECORDING,
  createRecorder,
  parseRecordingJson,
  replayRecording,
} from './recording';

describe('createRecorder & parseRecordingJson', () => {
  it('merekam down/move/up dan bolak-balik JSON tanpa kehilangan data', () => {
    const rec = createRecorder({ x: -20, y: 10, zoom: 1.5 });
    rec.recordDown(1, 'pen', [{ x: 10, y: 20, pressure: 0.4, t: 0 }]);
    rec.recordMove(
      1,
      'pen',
      [
        { x: 20, y: 30, pressure: 0.6, t: 8 },
        { x: 30, y: 40, pressure: 0.7, t: 16 },
      ],
      [{ x: 40, y: 50, pressure: 0.7, t: 24 }],
    );
    rec.recordUp(1, 'pen', [{ x: 35, y: 45, pressure: 0.2, t: 24 }]);

    const exported = rec.exportRecording();
    const roundTrip = parseRecordingJson(JSON.stringify(exported));
    expect(roundTrip).toEqual(exported);
  });

  it('menolak JSON rekaman yang rusak', () => {
    expect(() => parseRecordingJson('{}')).toThrow();
    expect(() => parseRecordingJson('{"version":1,"camera":{"x":0,"y":0,"zoom":0},"events":[]}')).toThrow();
  });
});

describe('replayRecording (uji regresi K6)', () => {
  it('input yang sama menghasilkan kontur dan path SVG yang identik persis', () => {
    const run1 = replayRecording(SAMPLE_RECORDING);
    const run2 = replayRecording(parseRecordingJson(JSON.stringify(SAMPLE_RECORDING)));

    expect(run1.strokes).toHaveLength(1);
    expect(run1.strokes).toEqual(run2.strokes);
    expect(run1.svgPaths).toEqual(run2.svgPaths);
    expect(run1.svgPaths[0]).toMatchSnapshot();
  });

  it('mengubah parameter filter menghasilkan kontur yang berbeda pada titik tengah', () => {
    const sharp = replayRecording(SAMPLE_RECORDING, { params: { minCutoff: 12, beta: 0.1 } });
    const smooth = replayRecording(SAMPLE_RECORDING, { params: { minCutoff: 0.5, beta: 0.001 } });
    expect(sharp.svgPaths[0]).not.toBe(smooth.svgPaths[0]);
  });

  it('event cancel membuang goresan tanpa menambahkannya ke hasil', () => {
    const rec = createRecorder({ x: 0, y: 0, zoom: 1 });
    rec.recordDown(1, 'touch', [{ x: 0, y: 0, pressure: 0.5, t: 0 }]);
    rec.recordMove(1, 'touch', [{ x: 10, y: 10, pressure: 0.5, t: 16 }]);
    rec.recordCancel(1, 'touch');

    const result = replayRecording(rec.exportRecording());
    expect(result.strokes).toHaveLength(0);
    expect(result.rawPointCount).toBe(2);
  });
});
