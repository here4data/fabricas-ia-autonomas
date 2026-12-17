const UNIDADES_POR_TICK = 1000;
const TICKS_POR_SEGUNDO = 60;
const EPSILON = 1e-7;

export class RelojFijo {
  private acumulador = 0;

  avanzar(ms: number): number {
    if (!Number.isFinite(ms) || ms <= 0) {
      return 0;
    }
    this.acumulador += ms * TICKS_POR_SEGUNDO;
    const ticks = Math.floor((this.acumulador + EPSILON) / UNIDADES_POR_TICK);
    this.acumulador -= ticks * UNIDADES_POR_TICK;
    return ticks;
  }

  reiniciar(): void {
    this.acumulador = 0;
  }
}
