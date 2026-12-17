import type { Sound } from './core.ts';

const tones: Record<Sound, readonly [number, number, number, OscillatorType]> = {
  select: [390, 630, 0.09, 'sine'], bounce: [170, 490, 0.16, 'triangle'],
  pop: [710, 300, 0.07, 'triangle'], miss: [350, 78, 0.29, 'triangle'],
  reward: [430, 860, 0.32, 'sine'], launch: [100, 430, 0.23, 'triangle'],
  flip: [135, 85, 0.045, 'square'], bumper: [300, 650, 0.13, 'triangle'],
  shot: [90, 43, 0.09, 'triangle'], hit: [530, 920, 0.13, 'sine'],
  owl: [285, 179, 0.32, 'sine'],
};

export class ArcadeAudio {
  muted = false;
  private unavailable = false;
  private context?: AudioContext;
  private output?: GainNode;
  private noise?: AudioBuffer;
  private voices = new Set<AudioScheduledSourceNode>();

  unlock() {
    if (this.muted || this.unavailable || navigator.userActivation?.isActive === false) return;
    try {
      if (!this.context) {
        if (typeof AudioContext !== 'function') { this.unavailable = true; return; }
        this.context = new AudioContext();
        this.output = this.context.createGain();
        this.output.gain.value = 0.4;
        this.output.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') {
        void this.context.resume().catch(() => { this.unavailable = true; });
      }
    } catch {
      this.unavailable = true;
    }
  }

  toggle() {
    this.muted = !this.muted;
    if (this.muted) this.stop();
    else this.unlock();
  }

  stop() {
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
  }

  play = (sound: Sound) => {
    const ctx = this.context;
    if (this.muted || this.unavailable || !ctx || !this.output || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const [start, end, duration, type] = tones[sound];
    if (sound === 'shot') {
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        let bits = 9173;
        for (let i = 0; i < samples.length; i++) {
          bits = (Math.imul(bits, 1664525) + 1013904223) | 0;
          samples[i] = bits / 2147483648;
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      this.voice(ctx, this.output, source, now, duration, 0.14);
    }
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + duration);
    this.voice(ctx, this.output, osc, now, duration, sound === 'flip' ? 0.04 : 0.25);
  };

  private voice(ctx: AudioContext, output: GainNode, source: AudioScheduledSourceNode,
    now: number, duration: number, volume: number) {
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.linearRampToValueAtTime(volume, now + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(envelope);
    envelope.connect(output);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      envelope.disconnect();
    };
    source.start(now);
    source.stop(now + duration);
  }
}
