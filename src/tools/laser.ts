export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export const LASER_TTL_MS = 700;

/** Jejak laser sementara di overlay: memudar otomatis dan tidak masuk dokumen. */
export class LaserTrail {
  private points: LaserPoint[] = [];

  add(x: number, y: number, nowMs: number): void {
    this.points.push({ x, y, t: nowMs });
  }

  /** Buang titik yang melewati TTL; mengembalikan true jika masih ada jejak aktif. */
  prune(nowMs: number, ttlMs = LASER_TTL_MS): boolean {
    const cutoff = nowMs - ttlMs;
    let firstValid = 0;
    while (firstValid < this.points.length && this.points[firstValid].t < cutoff) {
      firstValid += 1;
    }
    if (firstValid > 0) {
      this.points = this.points.slice(firstValid);
    }
    return this.points.length > 0;
  }

  getPoints(): readonly LaserPoint[] {
    return this.points;
  }

  clear(): void {
    this.points = [];
  }

  draw(ctx: CanvasRenderingContext2D, zoom: number, nowMs: number, colorCss: string, ttlMs = LASER_TTL_MS): boolean {
    if (!this.prune(nowMs, ttlMs)) return false;
    const safeZoom = zoom > 0 ? zoom : 1;

    ctx.save();
    ctx.strokeStyle = colorCss;
    ctx.fillStyle = colorCss;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < this.points.length; i += 1) {
      const a = this.points[i - 1];
      const b = this.points[i];
      const life = Math.max(0, Math.min(1, 1 - (nowMs - b.t) / ttlMs));
      ctx.globalAlpha = life;
      ctx.lineWidth = (4 * life + 1.5) / safeZoom;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    const tip = this.points[this.points.length - 1];
    if (tip) {
      const life = Math.max(0, Math.min(1, 1 - (nowMs - tip.t) / ttlMs));
      ctx.globalAlpha = life;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 4 / safeZoom, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return true;
  }
}
