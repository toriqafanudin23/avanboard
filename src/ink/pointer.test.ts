import { describe, expect, it } from 'vitest';
import {
  extractCoalescedPoints,
  extractPredictedPoints,
  hasRealPressure,
  normalizePointerKind,
} from './pointer';

describe('normalizePointerKind & hasRealPressure', () => {
  it('mengenali pen, touch, dan jatuh ke mouse', () => {
    expect(normalizePointerKind('pen')).toBe('pen');
    expect(normalizePointerKind('touch')).toBe('touch');
    expect(normalizePointerKind('mouse')).toBe('mouse');
    expect(normalizePointerKind(undefined)).toBe('mouse');
  });

  it('tekanan asli hanya untuk pena dengan pressure > 0', () => {
    expect(hasRealPressure('pen', 0.4)).toBe(true);
    expect(hasRealPressure('pen', 0)).toBe(false);
    expect(hasRealPressure('mouse', 0.5)).toBe(false);
    expect(hasRealPressure('touch', 0.5)).toBe(false);
  });
});

describe('extractCoalescedPoints', () => {
  const origin = { left: 10, top: 20 };

  it('memakai getCoalescedEvents bila tersedia dan tidak kosong', () => {
    const pts = extractCoalescedPoints(
      {
        clientX: 50,
        clientY: 60,
        pressure: 0.8,
        timeStamp: 100,
        getCoalescedEvents: () => [
          { clientX: 20, clientY: 30, pressure: 0.3, timeStamp: 92 },
          { clientX: 35, clientY: 45, pressure: 0.6, timeStamp: 96 },
          { clientX: 50, clientY: 60, pressure: 0.8, timeStamp: 100 },
        ],
      },
      origin,
    );
    expect(pts).toEqual([
      { x: 10, y: 10, pressure: 0.3, t: 92 },
      { x: 25, y: 25, pressure: 0.6, t: 96 },
      { x: 40, y: 40, pressure: 0.8, t: 100 },
    ]);
  });

  it('jatuh balik ke event utama bila getCoalescedEvents kosong atau tidak ada', () => {
    expect(
      extractCoalescedPoints(
        { clientX: 25, clientY: 35, pressure: 0.5, timeStamp: 10, getCoalescedEvents: () => [] },
        origin,
      ),
    ).toEqual([{ x: 15, y: 15, pressure: 0.5, t: 10 }]);

    expect(extractCoalescedPoints({ clientX: 25, clientY: 35 }, origin)).toEqual([
      { x: 15, y: 15, pressure: 0.5, t: 0 },
    ]);
  });

  it('menjepit pressure ke [0, 1]', () => {
    expect(extractCoalescedPoints({ clientX: 10, clientY: 20, pressure: 2.5 }, origin)[0]?.pressure).toBe(1);
    expect(extractCoalescedPoints({ clientX: 10, clientY: 20, pressure: -0.4 }, origin)[0]?.pressure).toBe(0);
  });
});

describe('extractPredictedPoints', () => {
  const origin = { left: 5, top: 5 };

  it('mengembalikan [] bila tidak didukung atau melempar', () => {
    expect(extractPredictedPoints({ clientX: 10, clientY: 10 }, origin)).toEqual([]);
    expect(
      extractPredictedPoints(
        {
          clientX: 10,
          clientY: 10,
          getPredictedEvents: () => {
            throw new Error('unsupported');
          },
        },
        origin,
      ),
    ).toEqual([]);
  });

  it('mengekstrak titik prediksi relatif terhadap elemen', () => {
    expect(
      extractPredictedPoints(
        {
          clientX: 15,
          clientY: 25,
          timeStamp: 50,
          getPredictedEvents: () => [
            { clientX: 20, clientY: 30, pressure: 0.7, timeStamp: 58 },
            { clientX: 25, clientY: 35, pressure: 0.7, timeStamp: 66 },
          ],
        },
        origin,
      ),
    ).toEqual([
      { x: 15, y: 25, pressure: 0.7, t: 58 },
      { x: 20, y: 30, pressure: 0.7, t: 66 },
    ]);
  });
});
