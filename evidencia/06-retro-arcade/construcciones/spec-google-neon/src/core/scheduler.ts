export interface SchedulerCallbacks {
  onTick: () => void;
  onRender: () => void;
}

export class Scheduler {
  private readonly manual: boolean;
  private readonly callbacks: SchedulerCallbacks;
  private accTicks = 0;
  private rafId: number | null = null;
  private lastTimestamp: number | null = null;
  private running = false;

  constructor(manual: boolean, callbacks: SchedulerCallbacks) {
    this.manual = manual;
    this.callbacks = callbacks;
  }

  public isManual(): boolean {
    return this.manual;
  }

  public paso(ms: number): number {
    if (!Number.isFinite(ms) || ms <= 0) return 0;
    this.accTicks += (ms * 60) / 1000;
    const ticks = Math.floor(this.accTicks + 1e-9);
    if (ticks > 0) {
      this.accTicks = Math.max(0, this.accTicks - ticks);
      for (let i = 0; i < ticks; i++) {
        this.callbacks.onTick();
      }
    }
    return ticks;
  }

  public resetAccumulator(): void {
    this.accTicks = 0;
    this.lastTimestamp = null;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = null;
    if (typeof requestAnimationFrame === 'function') {
      const loop = (now: number) => {
        if (!this.running) return;
        if (!this.manual) {
          if (this.lastTimestamp !== null) {
            const dt = Math.min(50, Math.max(0, now - this.lastTimestamp));
            this.paso(dt);
          }
          this.lastTimestamp = now;
        }
        this.callbacks.onRender();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    this.lastTimestamp = null;
  }
}
