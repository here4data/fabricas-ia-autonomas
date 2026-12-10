export class MotorSonido {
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
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) {
          return null;
        }
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  salto(): void {
    const ctx = this.obtenerContexto();
    if (!ctx) return;
    try {
      const ahora = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, ahora);
      osc.frequency.exponentialRampToValueAtTime(580, ahora + 0.11);
      gain.gain.setValueAtTime(0.08, ahora);
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ahora);
      osc.stop(ahora + 0.13);
    } catch {
      // Silencio seguro
    }
  }

  agache(): void {
    const ctx = this.obtenerContexto();
    if (!ctx) return;
    try {
      const ahora = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, ahora);
      osc.frequency.exponentialRampToValueAtTime(160, ahora + 0.06);
      gain.gain.setValueAtTime(0.04, ahora);
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ahora);
      osc.stop(ahora + 0.08);
    } catch {
      // Silencio seguro
    }
  }

  choque(): void {
    const ctx = this.obtenerContexto();
    if (!ctx) return;
    try {
      const ahora = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, ahora);
      osc.frequency.exponentialRampToValueAtTime(72, ahora + 0.22);
      gain.gain.setValueAtTime(0.11, ahora);
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ahora);
      osc.stop(ahora + 0.25);
    } catch {
      // Silencio seguro
    }
  }
}
