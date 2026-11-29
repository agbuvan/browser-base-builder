/** Tiny pixel canvas helpers for hand-authored sprite generation. */

export class Pix {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  clear(): void {
    this.data.fill(0);
  }

  /** Parse #rrggbb into RGBA. */
  static rgba(hex: string, a = 255): [number, number, number, number] {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  }

  set(x: number, y: number, hex: string, a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const [r, g, b, aa] = Pix.rgba(hex, a);
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = aa;
  }

  /** Fill rect inclusive of x0,y0 exclusive of x1,y1 in pixel coords. */
  fill(x0: number, y0: number, x1: number, y1: number, hex: string, a = 255): void {
    const xa = Math.max(0, Math.min(x0, x1));
    const xb = Math.min(this.w, Math.max(x0, x1));
    const ya = Math.max(0, Math.min(y0, y1));
    const yb = Math.min(this.h, Math.max(y0, y1));
    for (let y = ya; y < yb; y++) {
      for (let x = xa; x < xb; x++) {
        this.set(x, y, hex, a);
      }
    }
  }

  rect(x0: number, y0: number, x1: number, y1: number, hex: string, a = 255): void {
    for (let x = x0; x < x1; x++) {
      this.set(x, y0, hex, a);
      this.set(x, y1 - 1, hex, a);
    }
    for (let y = y0; y < y1; y++) {
      this.set(x0, y, hex, a);
      this.set(x1 - 1, y, hex, a);
    }
  }

  /** Dither checker / noise based on seed for terrain variation. */
  dither(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    hex: string,
    density: number,
    seed: number,
  ): void {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const h = hash2(x + seed * 17, y + seed * 31);
        if (h < density) this.set(x, y, hex);
      }
    }
  }

  circle(cx: number, cy: number, r: number, hex: string, a = 255): void {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) this.set(x, y, hex, a);
      }
    }
  }

  /** Copy this buffer into ImageData at (dx, dy) on a canvas context. */
  blitTo(ctx: CanvasRenderingContext2D, dx: number, dy: number): void {
    const img = ctx.createImageData(this.w, this.h);
    img.data.set(this.data);
    ctx.putImageData(img, dx, dy);
  }
}

export function hash2(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  n = n ^ (n >> 16);
  return (n >>> 0) / 4294967295;
}

/** Deterministic 0..n-1 from tile coords. */
export function variantIndex(x: number, y: number, n: number): number {
  return Math.floor(hash2(x * 3 + 1, y * 7 + 2) * n) % n;
}
