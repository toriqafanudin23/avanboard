import { describe, expect, it } from 'vitest';
import type { PenColorMap } from '../canvas/tiles';
import { createShapeElement } from '../tools/shapes';
import { buildPdfFromJpegPages, exportPageToSvg } from './export';
import { createBlankPage } from './pages';

const COLORS: PenColorMap = {
  hitam: 'black',
  ungu: 'purple',
  biru: 'blue',
  merah: 'red',
  hijau: 'green',
  oranye: 'orange',
};

describe('exportPageToSvg', () => {
  it('menghasilkan SVG valid dengan latar, goresan, dan bentuk', () => {
    const page = createBlankPage('p1', 'Halaman 1');
    page.elements.push(
      {
        kind: 'stroke',
        tool: 'pen',
        id: 's1',
        version: 1,
        anchor: null,
        color: 'ungu',
        size: 4,
        points: [
          { x: 10, y: 10, pressure: 0.5, t: 0 },
          { x: 60, y: 40, pressure: 0.6, t: 16 },
        ],
        options: { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false },
        bounds: { left: 8, top: 8, right: 62, bottom: 42 },
      },
      createShapeElement({
        id: 'sh1',
        shape: 'arrow',
        color: 'biru',
        size: 4,
        x1: 100,
        y1: 20,
        x2: 180,
        y2: 80,
      }),
    );

    const svg = exportPageToSvg(page, COLORS, 'white');
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('fill="white"');
    expect(svg).toContain('fill="purple"');
    expect(svg).toContain('stroke="blue"');
  });
});

describe('buildPdfFromJpegPages', () => {
  it('menghasilkan header PDF 1.4, Pages count, xref, dan EOF yang valid', () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = buildPdfFromJpegPages([
      { widthPt: 600, heightPt: 450, pixelWidth: 800, pixelHeight: 600, jpegBytes: fakeJpeg },
      { widthPt: 600, heightPt: 450, pixelWidth: 800, pixelHeight: 600, jpegBytes: fakeJpeg },
    ]);
    const text = new TextDecoder().decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Type /Pages /Kids [3 0 R 6 0 R] /Count 2');
    expect(text).toContain('xref');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});
