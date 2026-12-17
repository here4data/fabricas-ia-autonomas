import { BARRIO_16_ABGR } from '../nucleo/paleta';

export const ANCHO_PANTALLA = 320;
export const ALTO_PANTALLA = 240;

export class LienzoIndexado {
  readonly ancho = ANCHO_PANTALLA;
  readonly alto = ALTO_PANTALLA;
  private readonly indices = new Uint8Array(ANCHO_PANTALLA * ALTO_PANTALLA);
  private imageData: ImageData | null = null;
  private rgba32: Uint32Array | null = null;
  private offsetX = 0;
  private offsetY = 0;

  fijarDesplazamiento(ox: number, oy: number): void {
    this.offsetX = Math.trunc(ox);
    this.offsetY = Math.trunc(oy);
  }

  limpiar(colorIdx: number): void {
    this.indices.fill(colorIdx & 0x0f);
  }

  pixel(x: number, y: number, colorIdx: number): void {
    const px = Math.floor(x) + this.offsetX;
    const py = Math.floor(y) + this.offsetY;
    if (px < 0 || px >= ANCHO_PANTALLA || py < 0 || py >= ALTO_PANTALLA) return;
    this.indices[py * ANCHO_PANTALLA + px] = colorIdx & 0x0f;
  }

  rect(x: number, y: number, w: number, h: number, colorIdx: number): void {
    const c = colorIdx & 0x0f;
    const x0 = Math.max(0, Math.floor(x) + this.offsetX);
    const y0 = Math.max(0, Math.floor(y) + this.offsetY);
    const x1 = Math.min(ANCHO_PANTALLA, Math.floor(x + w) + this.offsetX);
    const y1 = Math.min(ALTO_PANTALLA, Math.floor(y + h) + this.offsetY);
    if (x0 >= x1 || y0 >= y1) return;
    for (let py = y0; py < y1; py++) {
      const fila = py * ANCHO_PANTALLA;
      this.indices.fill(c, fila + x0, fila + x1);
    }
  }

  rectBorde(x: number, y: number, w: number, h: number, colorIdx: number): void {
    const wi = Math.floor(w);
    const hi = Math.floor(h);
    if (wi <= 0 || hi <= 0) return;
    this.rect(x, y, wi, 1, colorIdx);
    this.rect(x, y + hi - 1, wi, 1, colorIdx);
    this.rect(x, y, 1, hi, colorIdx);
    this.rect(x + wi - 1, y, 1, hi, colorIdx);
  }

  circuloRelleno(cx: number, cy: number, r: number, colorIdx: number): void {
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const ir = Math.round(r);
    if (ir <= 0) {
      this.pixel(icx, icy, colorIdx);
      return;
    }
    const r2 = ir * ir;
    for (let dy = -ir; dy <= ir; dy++) {
      const dxMax = Math.floor(Math.sqrt(r2 - dy * dy));
      this.rect(icx - dxMax, icy + dy, dxMax * 2 + 1, 1, colorIdx);
    }
  }

  circuloBorde(cx: number, cy: number, r: number, colorIdx: number): void {
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    let x = Math.round(r);
    let y = 0;
    let err = 1 - x;
    while (x >= y) {
      this.pixel(icx + x, icy + y, colorIdx);
      this.pixel(icx + y, icy + x, colorIdx);
      this.pixel(icx - y, icy + x, colorIdx);
      this.pixel(icx - x, icy + y, colorIdx);
      this.pixel(icx - x, icy - y, colorIdx);
      this.pixel(icx - y, icy - x, colorIdx);
      this.pixel(icx + y, icy - x, colorIdx);
      this.pixel(icx + x, icy - y, colorIdx);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  lineaPunteada(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    pasoOn: number,
    pasoOff: number,
    colorIdx: number
  ): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const periodo = Math.max(1, pasoOn + pasoOff);
    let paso = 0;

    for (let iter = 0; iter < 600; iter++) {
      if (paso % periodo < pasoOn) {
        this.pixel(ix0, iy0, colorIdx);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
      paso++;
    }
  }

  sprite(
    matriz: readonly string[],
    x: number,
    y: number,
    c1: number,
    c2: number,
    c3: number,
    flipX = false
  ): void {
    const baseX = Math.round(x);
    const baseY = Math.round(y);
    const alto = matriz.length;
    for (let fy = 0; fy < alto; fy++) {
      const fila = matriz[fy];
      const ancho = fila.length;
      for (let fx = 0; fx < ancho; fx++) {
        const ch = fila[fx];
        if (ch === '.' || ch === '0' || ch === ' ') continue;
        const col = ch === '1' ? c1 : ch === '2' ? c2 : c3;
        const dx = flipX ? ancho - 1 - fx : fx;
        this.pixel(baseX + dx, baseY + fy, col);
      }
    }
  }

  volcar(ctx: CanvasRenderingContext2D): void {
    if (!this.imageData || !this.rgba32) {
      this.imageData = ctx.createImageData(ANCHO_PANTALLA, ALTO_PANTALLA);
      this.rgba32 = new Uint32Array(this.imageData.data.buffer);
    }
    const dst = this.rgba32;
    const src = this.indices;
    const len = src.length;
    for (let i = 0; i < len; i++) {
      dst[i] = BARRIO_16_ABGR[src[i]];
    }
    ctx.putImageData(this.imageData, 0, 0);
  }
}
