export class Reloj {
  tick = 0;
  private unidades = 0;
  private ultimo: number | null = null;

  constructor(readonly manual: boolean, private readonly update: () => void) {}

  paso(ms: number) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.unidades += ms * 60;
    const ticks = Math.floor((this.unidades + 1e-9) / 1000);
    this.unidades = Math.max(0, this.unidades - ticks * 1000);
    if (this.unidades < 1e-9) this.unidades = 0;
    for (let i = 0; i < ticks; i++) {
      this.tick++;
      this.update();
    }
  }

  frame(ahora: number) {
    if (!this.manual && this.ultimo !== null) this.paso(Math.min(100, ahora - this.ultimo));
    this.ultimo = ahora;
  }

  descartarBrecha() {
    this.ultimo = null;
    if (!this.manual) this.unidades = 0;
  }
}
