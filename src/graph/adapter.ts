import type { PenColorMap } from '../canvas/tiles';
import type { PenColorId } from '../ink/types';
import { uniqueByPosition, type GraphKeyPoint, type TangentResult } from './analysis';
import { computeTransformPoints } from './transformMath';
import type {
  AreaState,
  GraphDisplayOptions,
  GraphViewBox,
  ParsedCurve,
  TransformState,
} from './types';

export interface GraphRenderModel {
  curves: readonly { curve: ParsedCurve; color: PenColorId }[];
  params: Record<string, number>;
  box: GraphViewBox;
  display: GraphDisplayOptions;
  keyPoints: readonly GraphKeyPoint[];
  tangent: TangentResult | null;
  area: AreaState;
  transform: TransformState;
  colors: PenColorMap;
  axisColor: string;
  gridColor: string;
  surfaceColor: string;
  accentColor: string;
}

export interface GraphBoardAdapter {
  mount(container: HTMLElement, onBoxChange: (box: GraphViewBox) => void): Promise<void>;
  render(model: GraphRenderModel): void;
  setBox(box: GraphViewBox): void;
  setLocked(locked: boolean): void;
  dispose(): void;
}

interface JxgBoardLike {
  suspendUpdate(): void;
  unsuspendUpdate(): void;
  create(type: string, parents: unknown[], attrs?: Record<string, unknown>): unknown;
  removeObject(obj: unknown): void;
  resizeContainer(w: number, h: number, dontSet?: boolean, dontSetBoundingBox?: boolean): void;
  setBoundingBox(bbox: [number, number, number, number], keepaspect?: boolean): void;
  getBoundingBox(): [number, number, number, number];
  on(event: string, fn: () => void): void;
  off(event: string, fn?: () => void): void;
}

interface JxgModuleLike {
  JSXGraph: {
    initBoard(el: string | HTMLElement, attrs: Record<string, unknown>): JxgBoardLike;
    freeBoard(board: JxgBoardLike): void;
  };
}

let boardSeq = 0;

/**
 * Adaptor mesin gambar JSXGraph (dimuat malas lewat dynamic import).
 * Menyimpan `lastModel` agar render awal tetap jalan setelah `import('jsxgraph')` selesai,
 * serta menjaga `suppressBoxEvent` selama `resizeContainer`/`setBoundingBox` agar tidak berloop.
 */
export function createJsxGraphAdapter(): GraphBoardAdapter {
  let jxg: JxgModuleLike | null = null;
  let board: JxgBoardLike | null = null;
  let hostEl: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let objects: unknown[] = [];
  let locked = false;
  let disposed = false;
  let boxChangeCb: ((box: GraphViewBox) => void) | null = null;
  let currentBox: GraphViewBox = { xmin: -8, xmax: 8, ymin: -6, ymax: 6 };
  let lastModel: GraphRenderModel | null = null;
  let suppressBoxEvent = false;
  let lastGrid = true;
  let lastLarge = false;
  let lastWidth = 0;
  let lastHeight = 0;

  const toJxgBox = (b: GraphViewBox): [number, number, number, number] => [b.xmin, b.ymax, b.xmax, b.ymin];
  const fromJxgBox = (raw: [number, number, number, number]): GraphViewBox => ({
    xmin: raw[0],
    ymax: raw[1],
    xmax: raw[2],
    ymin: raw[3],
  });

  const applyBoundingBox = (b: GraphViewBox) => {
    if (!board) return;
    suppressBoxEvent = true;
    try {
      board.setBoundingBox(toJxgBox(b), false);
    } finally {
      suppressBoxEvent = false;
    }
  };

  const initBoard = (
    el: HTMLElement,
    mod: JxgModuleLike,
    box: GraphViewBox,
    display: GraphDisplayOptions,
    modelColors?: { axisColor: string; gridColor: string },
  ) => {
    if (board) {
      mod.JSXGraph.freeBoard(board);
      board = null;
    }
    objects = [];
    if (!el.id) {
      boardSeq += 1;
      el.id = `jxg-board-${boardSeq}`;
    }

    const axisColor = modelColors?.axisColor || 'black';
    const gridColor = modelColors?.gridColor || 'lightgray';
    const labelSize = display.largeNumbers ? 14 : 11;

    suppressBoxEvent = true;
    try {
      board = mod.JSXGraph.initBoard(el.id, {
        boundingBox: toJxgBox(box),
        boundingbox: toJxgBox(box),
        axis: true,
        grid: display.showGrid,
        showNavigation: false,
        showCopyright: false,
        keepAspectRatio: false,
        pan: { enabled: !locked, needShift: false, needTwoFingers: false },
        zoom: { enabled: !locked, wheel: !locked, pinchHorizontal: !locked, pinchVertical: !locked },
        defaultAxes: {
          x: {
            strokeColor: axisColor,
            ticks: {
              strokeColor: gridColor,
              label: { fontSize: labelSize, strokeColor: axisColor },
            },
          },
          y: {
            strokeColor: axisColor,
            ticks: {
              strokeColor: gridColor,
              label: { fontSize: labelSize, strokeColor: axisColor },
            },
          },
        },
      });
    } finally {
      suppressBoxEvent = false;
    }

    board.on('boundingbox', () => {
      if (suppressBoxEvent || !board) return;
      const next = fromJxgBox(board.getBoundingBox());
      if (
        Math.abs(next.xmin - currentBox.xmin) < 1e-6 &&
        Math.abs(next.xmax - currentBox.xmax) < 1e-6 &&
        Math.abs(next.ymin - currentBox.ymin) < 1e-6 &&
        Math.abs(next.ymax - currentBox.ymax) < 1e-6
      ) {
        return;
      }
      currentBox = next;
      boxChangeCb?.(currentBox);
    });
  };

  const renderModel = (model: GraphRenderModel) => {
    lastModel = model;
    currentBox = model.box;
    if (!jxg || !hostEl || disposed) return;

    const w = hostEl.clientWidth;
    const h = hostEl.clientHeight;
    if (w < 4 || h < 4) return;
    lastWidth = w;
    lastHeight = h;

    if (!board || model.display.showGrid !== lastGrid || model.display.largeNumbers !== lastLarge) {
      lastGrid = model.display.showGrid;
      lastLarge = model.display.largeNumbers;
      initBoard(hostEl, jxg, model.box, model.display, {
        axisColor: model.axisColor,
        gridColor: model.gridColor,
      });
    }

    if (!board) return;
    board.suspendUpdate();
    for (const obj of objects) {
      try {
        board.removeObject(obj);
      } catch {
        // sudah dihapus
      }
    }
    objects = [];

    for (const entry of model.curves) {
      const strokeColor = model.colors[entry.color];
      const c = entry.curve;
      if (c.kind === 'function') {
        objects.push(
          board.create('functiongraph', [(x: number) => c.fn(x, model.params)], {
            strokeColor,
            strokeWidth: 2.5,
            highlight: false,
          }),
        );
      } else if (c.kind === 'vertical') {
        const xv = c.xValue(model.params);
        if (Number.isFinite(xv)) {
          objects.push(
            board.create('line', [[xv, 0], [xv, 1]], {
              strokeColor,
              strokeWidth: 2.5,
              highlight: false,
            }),
          );
        }
      } else {
        const spanX = model.box.xmax - model.box.xmin;
        const spanY = model.box.ymax - model.box.ymin;
        const n = 55;
        const xs: number[] = [];
        const ys: number[] = [];
        for (let ix = 0; ix < n; ix += 1) {
          const x0 = model.box.xmin + (spanX * ix) / n;
          const x1 = model.box.xmin + (spanX * (ix + 1)) / n;
          for (let iy = 0; iy < n; iy += 1) {
            const y0 = model.box.ymin + (spanY * iy) / n;
            const y1 = model.box.ymin + (spanY * (iy + 1)) / n;
            const v00 = c.fn(x0, y0, model.params);
            const v10 = c.fn(x1, y0, model.params);
            const v01 = c.fn(x0, y1, model.params);
            if (Number.isFinite(v00) && Number.isFinite(v10) && (v00 <= 0) !== (v10 <= 0)) {
              xs.push(x0 + (v00 / (v00 - v10)) * (x1 - x0), NaN);
              ys.push(y0, NaN);
            }
            if (Number.isFinite(v00) && Number.isFinite(v01) && (v00 <= 0) !== (v01 <= 0)) {
              xs.push(x0, NaN);
              ys.push(y0 + (v00 / (v00 - v01)) * (y1 - y0), NaN);
            }
          }
        }
        if (xs.length > 0) {
          objects.push(
            board.create('curve', [xs, ys], {
              strokeColor,
              strokeWidth: 2.5,
              highlight: false,
            }),
          );
        }
      }
    }

    if (model.tangent) {
      const t = model.tangent;
      objects.push(
        board.create(
          'line',
          [
            [t.x0, t.y0],
            [t.x0 + 1, t.y0 + t.slope],
          ],
          { strokeColor: model.colors.oranye, strokeWidth: 2, highlight: false },
        ),
        board.create('point', [t.x0, t.y0], {
          name: `m = ${Number(t.slope.toFixed(2))}`,
          size: 4,
          fillColor: model.colors.oranye,
          strokeColor: model.colors.oranye,
          fixed: true,
        }),
      );
    }

    if (model.area.enabled && model.curves[0]?.curve.kind === 'function') {
      const fn = model.curves[0].curve.fn;
      const graphCurve = board.create('functiongraph', [(x: number) => fn(x, model.params)], {
        visible: false,
      });
      objects.push(
        graphCurve,
        board.create('integral', [[model.area.a, model.area.b], graphCurve], {
          fillColor: model.accentColor,
          fillOpacity: 0.22,
          strokeWidth: 0,
          withLabel: false,
        }),
      );
    }

    if (model.display.showKeyPoints) {
      for (const pt of uniqueByPosition(model.keyPoints)) {
        const curveColor = model.colors[model.curves[pt.curveIndex]?.color ?? 'ungu'];
        objects.push(
          board.create('point', [pt.x, pt.y], {
            name: `(${Number(pt.x.toFixed(2))}, ${Number(pt.y.toFixed(2))})`,
            size: 4,
            fillColor: model.surfaceColor,
            strokeColor: curveColor,
            strokeWidth: 2,
            fixed: true,
          }),
        );
      }
    }

    if (model.transform.enabled) {
      const pairs = computeTransformPoints(model.transform);
      const origPts = pairs.map((p) =>
        board?.create('point', [p.from[0], p.from[1]], {
          name: p.label,
          size: 3.5,
          fillColor: model.colors.biru,
          strokeColor: model.colors.biru,
          fixed: true,
        }),
      );
      const imgPts = pairs.map((p) =>
        board?.create('point', [p.current[0], p.current[1]], {
          name: `${p.label}'`,
          size: 3.5,
          fillColor: model.colors.oranye,
          strokeColor: model.colors.oranye,
          fixed: true,
        }),
      );
      objects.push(
        ...origPts,
        ...imgPts,
        board.create('polygon', origPts, {
          fillColor: model.colors.biru,
          fillOpacity: 0.16,
          borders: { strokeColor: model.colors.biru, strokeWidth: 2 },
        }),
        board.create('polygon', imgPts, {
          fillColor: model.colors.oranye,
          fillOpacity: 0.16,
          borders: { strokeColor: model.colors.oranye, strokeWidth: 2, dash: 2 },
        }),
      );
    }

    board.unsuspendUpdate();
  };

  return {
    async mount(container, onBoxChange) {
      hostEl = container;
      boxChangeCb = onBoxChange;

      if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(() => {
          if (!hostEl || disposed) return;
          const w = hostEl.clientWidth;
          const h = hostEl.clientHeight;
          if (w < 4 || h < 4) return;
          if (Math.abs(w - lastWidth) < 2 && Math.abs(h - lastHeight) < 2) return;
          lastWidth = w;
          lastHeight = h;
          if (board) {
            suppressBoxEvent = true;
            try {
              board.resizeContainer(w, h, true, true);
              board.setBoundingBox(toJxgBox(currentBox), false);
            } finally {
              suppressBoxEvent = false;
            }
          } else if (lastModel && jxg) {
            renderModel(lastModel);
          }
        });
        resizeObserver.observe(container);
      }

      try {
        const mod = (await import('jsxgraph')) as unknown as { default?: JxgModuleLike } & JxgModuleLike;
        if (disposed) return;
        jxg = mod.JSXGraph ? mod : (mod.default ?? null);
        if (!jxg || !hostEl) return;
        if (lastModel) {
          renderModel(lastModel);
        } else if (hostEl.clientWidth >= 4 && hostEl.clientHeight >= 4) {
          initBoard(hostEl, jxg, currentBox, { showKeyPoints: true, showGrid: lastGrid, largeNumbers: lastLarge });
        }
      } catch {
        // Fallback aman di lingkungan tanpa DOM canvas lengkap
      }
    },
    render: renderModel,
    setBox(box) {
      currentBox = box;
      applyBoundingBox(box);
    },
    setLocked(nextLocked) {
      locked = nextLocked;
      if (jxg && hostEl && lastModel) {
        initBoard(hostEl, jxg, currentBox, lastModel.display, {
          axisColor: lastModel.axisColor,
          gridColor: lastModel.gridColor,
        });
        renderModel(lastModel);
      }
    },
    dispose() {
      disposed = true;
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (jxg && board) {
        try {
          jxg.JSXGraph.freeBoard(board);
        } catch {
          // sudah dibersihkan
        }
      }
      board = null;
      hostEl = null;
      objects = [];
    },
  };
}
