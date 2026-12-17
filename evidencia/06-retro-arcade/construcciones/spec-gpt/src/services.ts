import type { Sound, Title } from './core.ts'

const keys: Record<Title, string> = {
  circo: 'retroArcade.v1.circus', pinball: 'retroArcade.v1.pinball', tiro: 'retroArcade.v1.duck',
}

export class Records {
  private storage: Storage | null = null
  private values: Record<Title, number> = { circo: 0, pinball: 0, tiro: 0 }

  constructor(store: () => Storage) {
    try {
      this.storage = store()
      for (const title of Object.keys(keys) as Title[]) {
        const raw = this.storage.getItem(keys[title])
        if (raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) this.values[title] = Number(raw)
      }
    } catch {
      this.storage = null
    }
  }

  mode() { return this.storage ? 'local' as const : 'memoria' as const }
  state() { return { ...this.values } }
  save(title: Title, score: number) {
    if (score <= this.values[title]) return
    this.values[title] = score
    try {
      this.storage?.setItem(keys[title], String(score))
    } catch {
      this.storage = null
    }
  }
}

type Tone = [startHz: number, endHz: number, seconds: number, shape: OscillatorType, volume: number]
const TONES: Record<Sound, Tone> = {
  select: [510, 700, .075, 'triangle', .10],
  boing: [155, 459, .19, 'triangle', .19],
  pop: [720, 254, .065, 'sine', .14],
  fall: [354, 70, .36, 'triangle', .19],
  reward: [465, 930, .25, 'triangle', .17],
  spring: [105, 535, .15, 'sawtooth', .075],
  bumper: [380, 730, .13, 'triangle', .18],
  sling: [780, 340, .08, 'square', .06],
  tilt: [101, 67, .30, 'sawtooth', .09],
  shot: [97, 43, .08, 'triangle', .09],
  hit: [310, 675, .14, 'triangle', .17],
  hoot: [211, 158, .28, 'sine', .20],
}

export class ArcadeAudio {
  private ctx: AudioContext | null = null
  private output: GainNode | null = null
  private noise: AudioBuffer | null = null
  private sources = new Set<AudioScheduledSourceNode>()
  private unavailable = false
  muted = false

  gesture() {
    if (this.muted || this.unavailable) return
    try {
      if (!this.ctx) {
        if (typeof AudioContext === 'undefined') { this.unavailable = true; return }
        this.ctx = new AudioContext()
        this.output = this.ctx.createGain()
        this.output.gain.value = .65
        this.output.connect(this.ctx.destination)
        this.noise = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * .09), this.ctx.sampleRate)
        const samples = this.noise.getChannelData(0)
        let seed = 1979
        for (let i = 0; i < samples.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          samples[i] = seed / 2147483648 - 1
        }
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {
        // La política del navegador puede permitir reintentar con el siguiente gesto.
      })
    } catch (error) {
      this.unavailable = true
      console.info('Audio no disponible; la partida sigue en silencio.', error)
    }
  }

  toggle() {
    this.muted = !this.muted
    if (this.muted) this.silence()
    else this.gesture()
  }

  silence() {
    for (const source of this.sources) source.stop()
    this.sources.clear()
  }

  play(name: Sound) {
    const ctx = this.ctx
    const output = this.output
    if (this.muted || this.unavailable || !ctx || !output || ctx.state !== 'running') return
    const [from, to, seconds, shape, level] = TONES[name]
    const oscillator = ctx.createOscillator()
    oscillator.type = shape
    oscillator.frequency.setValueAtTime(from, ctx.currentTime)
    oscillator.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + seconds)
    this.start(ctx, output, oscillator, seconds, level)
    if ((name === 'shot' || name === 'pop') && this.noise) {
      const noise = ctx.createBufferSource()
      noise.buffer = this.noise
      this.start(ctx, output, noise, seconds, name === 'shot' ? .12 : .034)
    }
  }

  private start(ctx: AudioContext, output: GainNode, node: AudioScheduledSourceNode, seconds: number, level: number) {
    const now = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(.001, now)
    gain.gain.linearRampToValueAtTime(level, now + .006)
    gain.gain.exponentialRampToValueAtTime(.001, now + seconds)
    node.connect(gain).connect(output)
    this.sources.add(node)
    node.onended = () => {
      node.disconnect()
      gain.disconnect()
      this.sources.delete(node)
    }
    node.start(now)
    node.stop(now + seconds + .008)
  }
}
