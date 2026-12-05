import type { PenColorMap } from '../canvas/tiles';
import type { PenColorId } from '../ink/types';
import { formatCoordLabel, uniqueByPosition, type GraphKeyPoint } from './analysis';
import type { GraphPreviewOptions, GraphViewBox, ParsedCurve } from './types';

export interface PreviewCurveEntry {
  curve: ParsedCurve;
  color: PenColorId;
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function sampleFunctionPaths(
  fn: (x: number) => number,
  box: GraphViewBox,
  width: number,
  height: number,
  steps = 360,
): string[] {
  const paths: string[] = [];
  let current = '';
  let prevPy: number | null = null;
  const spanX = box.xmax - box.xmin;
  const spanY = box.ymax - box.ymin;
  const toPxX = (x: number) => ((x - box.xmin) / spanX) * width;
  const toPxY = (y: number) => height - ((y - box.ymin) / spanY) * height;

  for (let i = 0; i <= steps; i += 1) {
    const x = box.xmin + (spanX * i) / steps;
    const y = fn(x);
    if (!Number.isFinite(y)) {
      if (current) {
        paths.push(current);
        current = '';
      }
      prevPy = null;
      continue;
    }
    const px = toPxX(x);
    const py = toPxY(y);
    if (py < -height * 2 || py > height * 3) {
      if (current) {
        paths.push(current);
        current = '';
      }
      prevPy = null;
      continue;
    }
    if (prevPy !== null && Math.abs(py - prevPy) > height * 0.85) {
      if (current) {
        paths.push(current);
        current = '';
      }
      prevPy = null;
    }
    current += current === '' ? `M${px.toFixed(1)},${py.toFixed(1)}` : ` L${px.toFixed(1)},${py.toFixed(1)}`;
    prevPy = py;
  }
  if (current) paths.push(current);
  return paths;
}

/** Sampling sederhana kurva implisit F(x, y) = 0 dengan segmen kontur sel (marching squares). */
export function sampleImplicitSegments(
  fn: (x: number, y: number) => number,
  box: GraphViewBox,
  width: number,
  height: number,
  gridN = 70,
): string {
  const spanX = box.xmax - box.xmin;
  const spanY = box.ymax - box.ymin;
  const toPxX = (x: number) => ((x - box.xmin) / spanX) * width;
  const toPxY = (y: number) => height - ((y - box.ymin) / spanY) * height;
  const vals: number[][] = [];

  for (let ix = 0; ix <= gridN; ix += 1) {
    const col: number[] = [];
    const x = box.xmin + (spanX * ix) / gridN;
    for (let iy = 0; iy <= gridN; iy += 1) {
      const y = box.ymin + (spanY * iy) / gridN;
      col.push(fn(x, y));
    }
    vals.push(col);
  }

  const parts: string[] = [];
  const interp = (a: number, b: number, va: number, vb: number) => {
    const denom = va - vb;
    if (Math.abs(denom) < 1e-12) return (a + b) / 2;
    return a + (va / denom) * (b - a);
  };

  for (let ix = 0; ix < gridN; ix += 1) {
    const x0 = box.xmin + (spanX * ix) / gridN;
    const x1 = box.xmin + (spanX * (ix + 1)) / gridN;
    for (let iy = 0; iy < gridN; iy += 1) {
      const y0 = box.ymin + (spanY * iy) / gridN;
      const y1 = box.ymin + (spanY * (iy + 1)) / gridN;
      const v00 = vals[ix][iy];
      const v10 = vals[ix + 1][iy];
      const v11 = vals[ix + 1][iy + 1];
      const v01 = vals[ix][iy + 1];
      if (![v00, v10, v11, v01].every(Number.isFinite)) continue;

      const pts: [number, number][] = [];
      if ((v00 <= 0) !== (v10 <= 0)) pts.push([interp(x0, x1, v00, v10), y0]);
      if ((v10 <= 0) !== (v11 <= 0)) pts.push([x1, interp(y0, y1, v10, v11)]);
      if ((v11 <= 0) !== (v01 <= 0)) pts.push([interp(x1, x0, v11, v01), y1]);
      if ((v01 <= 0) !== (v00 <= 0)) pts.push([x0, interp(y1, y0, v01, v00)]);

      if (pts.length >= 2) {
        parts.push(
          `M${toPxX(pts[0][0]).toFixed(1)},${toPxY(pts[0][1]).toFixed(1)} L${toPxX(pts[1][0]).toFixed(1)},${toPxY(pts[1][1]).toFixed(1)}`,
        );
      }
      if (pts.length === 4) {
        parts.push(
          `M${toPxX(pts[2][0]).toFixed(1)},${toPxY(pts[2][1]).toFixed(1)} L${toPxX(pts[3][0]).toFixed(1)},${toPxY(pts[3][1]).toFixed(1)}`,
        );
      }
    }
  }
  return parts.join(' ');
}

export interface CleanSvgInput {
  curves: readonly PreviewCurveEntry[];
  params: Record<string, number>;
  box: GraphViewBox;
  options: GraphPreviewOptions;
  keyPoints: readonly GraphKeyPoint[];
  colors: PenColorMap;
  axisColor: string;
  surfaceColor: string;
  width?: number;
  height?: number;
}

/**
 * Bangun SVG bersih untuk Pratinjau gambar (K19):
 * tanpa grid, tanpa angka sumbu, dan tanpa latar belakang (transparan).
 */
export function buildCleanGraphSvg(input: CleanSvgInput): string {
  const width = input.width ?? 480;
  const height = input.height ?? 360;
  const { box, options, colors } = input;
  const spanX = box.xmax - box.xmin;
  const spanY = box.ymax - box.ymin;
  const toPxX = (x: number) => ((x - box.xmin) / spanX) * width;
  const toPxY = (y: number) => height - ((y - box.ymin) / spanY) * height;
  const axis = escapeXml(input.axisColor);
  const surface = escapeXml(input.surfaceColor);

  const lines: string[] = [];

  if (options.showXAxis && box.ymin <= 0 && box.ymax >= 0) {
    const y0 = toPxY(0);
    lines.push(
      `<line x1="8" y1="${y0.toFixed(1)}" x2="${width - 8}" y2="${y0.toFixed(1)}" stroke="${axis}" stroke-width="1.5" />`,
      `<path d="M${width - 16},${(y0 - 5).toFixed(1)} L${width - 8},${y0.toFixed(1)} L${width - 16},${(y0 + 5).toFixed(1)}" fill="none" stroke="${axis}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />`,
      `<text x="${width - 16}" y="${(y0 + 18).toFixed(1)}" fill="${axis}" font-size="13" font-style="italic" font-family="sans-serif">x</text>`,
    );
  }

  if (options.showYAxis && box.xmin <= 0 && box.xmax >= 0) {
    const x0 = toPxX(0);
    lines.push(
      `<line x1="${x0.toFixed(1)}" y1="${height - 8}" x2="${x0.toFixed(1)}" y2="8" stroke="${axis}" stroke-width="1.5" />`,
      `<path d="M${(x0 - 5).toFixed(1)},16 L${x0.toFixed(1)},8 L${(x0 + 5).toFixed(1)},16" fill="none" stroke="${axis}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />`,
      `<text x="${(x0 + 10).toFixed(1)}" y="18" fill="${axis}" font-size="13" font-style="italic" font-family="sans-serif">y</text>`,
    );
  }

  for (const entry of input.curves) {
    const stroke = escapeXml(colors[entry.color]);
    const c = entry.curve;
    if (c.kind === 'function') {
      const ds = sampleFunctionPaths((x) => c.fn(x, input.params), box, width, height);
      for (const d of ds) {
        lines.push(
          `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />`,
        );
      }
    } else if (c.kind === 'vertical') {
      const xv = c.xValue(input.params);
      if (Number.isFinite(xv)) {
        const px = toPxX(xv);
        lines.push(`<line x1="${px.toFixed(1)}" y1="0" x2="${px.toFixed(1)}" y2="${height}" stroke="${stroke}" stroke-width="2.5" />`);
      }
    } else {
      const d = sampleImplicitSegments((x, y) => c.fn(x, y, input.params), box, width, height);
      if (d) {
        lines.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" />`);
      }
    }
  }

  if (options.showKeyPoints) {
    for (const pt of uniqueByPosition(input.keyPoints)) {
      const px = toPxX(pt.x);
      const py = toPxY(pt.y);
      const curveColor = input.curves[pt.curveIndex]?.color ?? 'ungu';
      const stroke = escapeXml(colors[curveColor]);
      lines.push(
        `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${surface}" stroke="${stroke}" stroke-width="2.2" />`,
        `<text x="${(px + 8).toFixed(1)}" y="${(py - 8).toFixed(1)}" fill="${axis}" font-size="12" font-family="sans-serif">${escapeXml(formatCoordLabel(pt.x, pt.y))}</text>`,
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    ...lines,
    '</svg>',
  ].join('\n');
}
