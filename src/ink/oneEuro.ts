import type { InkFilterParams } from './types';

const TWO_PI = 2 * Math.PI;
/** Selang waktu minimum (detik): event gabungan sering punya stempel waktu sama. */
const MIN_DT_SEC = 0.002;

function alphaForCutoff(cutoff: number, dtSeconds: number): number {
  const safeCutoff = Math.max(0.0001, cutoff);
  const tau = 1 / (TWO_PI * safeCutoff);
  return 1 / (1 + tau / dtSeconds);
}

/** Penapis lolos-rendah eksponensial 1 dimensi. */
export class LowPassFilter {
  private initialized = false;
  private y = 0;
  private s = 0;

  filter(value: number, alpha: number): number {
    if (!this.initialized) {
      this.initialized = true;
      this.y = value;
      this.s = value;
      return value;
    }
    this.s = alpha * value + (1 - alpha) * this.s;
    this.y = value;
    return this.s;
  }

  lastRaw(): number {
    return this.y;
  }

  lastFiltered(): number {
    return this.s;
  }

  hasValue(): boolean {
    return this.initialized;
  }

  clone(): LowPassFilter {
    const copy = new LowPassFilter();
    copy.initialized = this.initialized;
    copy.y = this.y;
    copy.s = this.s;
    return copy;
  }
}

/**
 * One Euro Filter (Casiez dkk.) untuk penghalusan 1D berbasis kecepatan.
 * Tenang saat gerakan pelan, responsif saat gerakan cepat.
 */
export class OneEuroFilter1D {
  private readonly xFilter = new LowPassFilter();
  private readonly dxFilter = new LowPassFilter();
  private lastTimeMs: number | null = null;
  private params: Pick<InkFilterParams, 'minCutoff' | 'beta' | 'derivCutoff'>;

  constructor(params: Pick<InkFilterParams, 'minCutoff' | 'beta' | 'derivCutoff'>) {
    this.params = { ...params };
  }

  filter(value: number, timeMs: number): number {
    if (this.lastTimeMs === null) {
      this.lastTimeMs = timeMs;
      this.dxFilter.filter(0, 1);
      return this.xFilter.filter(value, 1);
    }

    const dtMs = timeMs - this.lastTimeMs;
    if (dtMs < 0) {
      // Stempel waktu mundur: jaga determinisme tanpa pembagian nol.
      return this.xFilter.lastFiltered();
    }

    const dtSec = Math.max(MIN_DT_SEC, dtMs / 1000);
    this.lastTimeMs = timeMs;

    const dValue = (value - this.xFilter.lastFiltered()) / dtSec;
    const edx = this.dxFilter.filter(dValue, alphaForCutoff(this.params.derivCutoff, dtSec));
    const cutoff = this.params.minCutoff + this.params.beta * Math.abs(edx);
    return this.xFilter.filter(value, alphaForCutoff(cutoff, dtSec));
  }

  clone(): OneEuroFilter1D {
    const copy = new OneEuroFilter1D(this.params);
    copy.lastTimeMs = this.lastTimeMs;
    Object.assign(copy.xFilter, this.xFilter.clone());
    Object.assign(copy.dxFilter, this.dxFilter.clone());
    return copy;
  }
}

/**
 * One Euro Filter 2D di ruang layar (piksel CSS), disalin dari mesin tinta lama (engine/inkFilter.ts).
 * Beda dengan dua filter 1D terpisah:
 * - Kecepatan dihitung dari selisih titik MENTAH berurutan, bukan dari jarak ke titik halus yang tertinggal,
 *   jadi frekuensi potong tidak melonjak palsu.
 * - Satu frekuensi potong dipakai untuk X dan Y (dari panjang vektor kecepatan), jadi garis miring tidak
 *   disaring lebih kuat di satu sumbu dan menimbulkan gerigi atau lengkung palsu.
 */
export class OneEuroFilter2D {
  private params: Pick<InkFilterParams, 'minCutoff' | 'beta' | 'derivCutoff'>;
  private initialized = false;
  private rawX = 0;
  private rawY = 0;
  private smoothX = 0;
  private smoothY = 0;
  private speedX = 0;
  private speedY = 0;
  private lastTimeMs = 0;

  constructor(params: Pick<InkFilterParams, 'minCutoff' | 'beta' | 'derivCutoff'>) {
    this.params = { ...params };
  }

  filter(x: number, y: number, timeMs: number): { x: number; y: number } {
    if (!this.initialized) {
      this.initialized = true;
      this.rawX = this.smoothX = x;
      this.rawY = this.smoothY = y;
      this.lastTimeMs = timeMs;
      return { x, y };
    }

    const dtMs = timeMs - this.lastTimeMs;
    if (dtMs < 0) {
      // Stempel waktu mundur: jaga determinisme tanpa pembagian nol.
      return { x: this.smoothX, y: this.smoothY };
    }
    const dt = Math.max(MIN_DT_SEC, dtMs / 1000);
    this.lastTimeMs = timeMs;

    const dAlpha = alphaForCutoff(this.params.derivCutoff, dt);
    this.speedX += ((x - this.rawX) / dt - this.speedX) * dAlpha;
    this.speedY += ((y - this.rawY) / dt - this.speedY) * dAlpha;
    const cutoff = this.params.minCutoff + this.params.beta * Math.hypot(this.speedX, this.speedY);
    const alpha = alphaForCutoff(cutoff, dt);

    this.smoothX += (x - this.smoothX) * alpha;
    this.smoothY += (y - this.smoothY) * alpha;
    this.rawX = x;
    this.rawY = y;
    return { x: this.smoothX, y: this.smoothY };
  }

  clone(): OneEuroFilter2D {
    const copy = new OneEuroFilter2D(this.params);
    Object.assign(copy, {
      initialized: this.initialized,
      rawX: this.rawX,
      rawY: this.rawY,
      smoothX: this.smoothX,
      smoothY: this.smoothY,
      speedX: this.speedX,
      speedY: this.speedY,
      lastTimeMs: this.lastTimeMs,
    });
    return copy;
  }
}
