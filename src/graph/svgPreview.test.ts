import { describe, expect, it } from 'vitest';
import type { PenColorMap } from '../canvas/tiles';
import { findKeyPoints } from './analysis';
import { parseEquation } from './parser';
import { buildCleanGraphSvg } from './svgPreview';
import { DEFAULT_VIEW_BOX } from './types';

const COLORS: PenColorMap = {
  hitam: '#1c1c28',
  ungu: '#7c3aed',
  biru: '#2563eb',
  merah: '#dc2626',
  hijau: '#16a34a',
  oranye: '#ea580c',
};

describe('buildCleanGraphSvg (K19)', () => {
  it('menghasilkan SVG transparan tanpa grid/latar dengan Sumbu x, Sumbu y, dan titik penting opsional', () => {
    const parsed = parseEquation('q1', 'y = x^2 - 4');
    if (!parsed.ok) throw new Error('parse failed');
    const keyPoints = findKeyPoints([parsed.curve], DEFAULT_VIEW_BOX, {});

    const svgNoPts = buildCleanGraphSvg({
      curves: [{ curve: parsed.curve, color: 'ungu' }],
      params: {},
      box: DEFAULT_VIEW_BOX,
      options: { showXAxis: true, showYAxis: true, showKeyPoints: false },
      keyPoints,
      colors: COLORS,
      axisColor: '#2a2933',
      surfaceColor: '#ffffff',
    });

    expect(svgNoPts).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svgNoPts).toContain('>x</text>');
    expect(svgNoPts).toContain('>y</text>');
    expect(svgNoPts).not.toContain('<circle');
    expect(svgNoPts).not.toContain('<rect');

    const svgWithPts = buildCleanGraphSvg({
      curves: [{ curve: parsed.curve, color: 'ungu' }],
      params: {},
      box: DEFAULT_VIEW_BOX,
      options: { showXAxis: false, showYAxis: false, showKeyPoints: true },
      keyPoints,
      colors: COLORS,
      axisColor: '#2a2933',
      surfaceColor: '#ffffff',
    });
    expect(svgWithPts).not.toContain('>x</text>');
    expect(svgWithPts).toContain('<circle');
    expect(svgWithPts).toContain('(−2, 0)');
  });
});
