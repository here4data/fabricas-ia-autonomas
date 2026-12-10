export class GestorSonido {
  private ctx: AudioContext | null = null;
  private silenciado = false;

  estaSilenciado(): boolean {
    return this.silenciado;
  }

  alternarSilencio(): boolean {
    this.silenciado = !this.silenciado;
    return this.silenciado;
  }

  private obtenerContexto(): AudioContext | null {
    if (this.silenciado || typeof window === 'undefined') {
      return null;
    }
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          return null;
        }
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tono(
    frecuenciaInicio: number,
    frecuenciaFin: number,
    duracionSeg: number,
    tipo: OscillatorType,
    volumen: number
  ): void {
    const ctx = this.obtenerContexto();
    if (!ctx) return;
    try {
      const ahora = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tipo;
      osc.frequency.setValueAtTime(frecuenciaInicio, ahora);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, frecuenciaFin), ahora + duracionSeg);

      gain.gain.setValueAtTime(0.0001, ahora);
      gain.gain.linearRampToValueAtTime(volumen, ahora + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ahora + duracionSeg);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ahora);
      osc.stop(ahora + duracionSeg + 0.01);
    } catch {
      // Silencio seguro si el navegador bloquea Web Audio
    }
  }

  salto(): void {
    this.tono(340, 620, 0.11, 'sine', 0.08);
  }

  agache(): void {
    this.tono(240, 170, 0.07, 'triangle', 0.05);
  }

  choque(): void {
    this.tono(180, 75, 0.22, 'triangle', 0.12);
  }
}
