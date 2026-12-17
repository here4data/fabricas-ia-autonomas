export const ids = ['callebravo', 'acropop', 'canicazo'] as const;
export const names = ['CALLE BRAVO', 'ACRO-POP', 'CANICAZO'] as const;
export type Cart = typeof ids[number];
export type Mode = '1J' | '2J' | 'RETO';
export type Player = 1 | 2;
export type Button = 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'A' | 'B' | 'START';
export type Controls = {
  down: (p: Player, b: Button) => boolean;
  press: (p: Player, b: Button) => boolean;
  touch: number | null;
};
export type Cue = 'encender' | 'elegir' | 'insertar' | 'inicio' | 'salto' | 'golpe' | 'fuerte' |
  'danio' | 'premio' | 'avance' | 'rebote' | 'pop' | 'escape' | 'tiro' | 'choque' | 'fin';
export type Fx = (cue: Cue, x?: number, y?: number) => void;
export const dt = 1 / 60;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const rnd = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const num = (v: unknown, fallback = 0) => typeof v === 'number' && Number.isFinite(v) ? v : fallback;
export const pair = (n = 0): [number, number] => [n, n];
export const palette = [
  '#141324', '#222540', '#383755', '#5b5570', '#877783', '#c49a83', '#f3cf9a', '#fff1cf',
  '#ad3b53', '#ee6660', '#ed9a47', '#f4d45e', '#346665', '#59aa83', '#4a75ae', '#7bc6ce'
] as const;

const glyphs: Record<string, string> = {
  A:'25755', B:'65656', C:'34443', D:'65556', E:'74647', F:'74644', G:'34553',
  H:'55755', I:'72227', J:'11152', K:'55655', L:'44447', M:'57755', N:'57775',
  O:'25552', P:'65644', Q:'75573', R:'65655', S:'34616', T:'72222', U:'55557',
  V:'55552', W:'55775', X:'55255', Y:'55222', Z:'71247',
  '0':'75557', '1':'26227', '2':'61247', '3':'61216', '4':'55711', '5':'74616',
  '6':'34653', '7':'71122', '8':'25252', '9':'65716', '-':'00700', '+':'02720',
  ':':'02020', '.':'00002', '/':'11244', '!':'22202', '?':'61202', '>':'42124',
  '<':'12421', '=':'07070', ' ':'00000'
};
export class Pix {
  constructor(private ctx: CanvasRenderingContext2D) {}
  box(x: number, y: number, w: number, h: number, c: number) {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = palette[c];
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  frame(x: number, y: number, w: number, h: number, c: number) {
    this.box(x,y,w,1,c); this.box(x,y+h-1,w,1,c);
    this.box(x,y,1,h,c); this.box(x+w-1,y,1,h,c);
  }
  text(str: string, x: number, y: number, c = 7, s = 1) {
    for (const ch of str.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
      const rows = glyphs[ch] ?? glyphs['?'];
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++)
          if (Number(rows[j]) & (4 >> i)) this.box(x+i*s,y+j*s,s,s,c);
      x += 4*s;
    }
  }
  center(s: string, x: number, y: number, c = 7, scale = 1) {
    this.text(s, x - (s.length * 4 - 1) * scale / 2, y, c, scale);
  }
  disc(x: number, y: number, r: number, c: number) {
    for (let j = -r; j <= r; j++) {
      const w = Math.floor(Math.sqrt(r*r - j*j));
      this.box(x-w,y+j,2*w+1,1,c);
    }
  }
  ring(x: number, y: number, r: number, c: number) {
    for (let i = 0; i < 360; i++) {
      const a = i * Math.PI / 180;
      this.box(x+Math.cos(a)*r,y+Math.sin(a)*r,1,1,c);
    }
  }
  offset(x: number, y: number, draw: () => void) {
    this.ctx.save();
    this.ctx.translate(Math.round(x), Math.round(y));
    draw();
    this.ctx.restore();
  }
}

export interface Game {
  done: boolean;
  scores: [number, number];
  tick(input: Controls): void;
  draw(p: Pix): void;
  state(): object;
  fixture(name: string, ...args: unknown[]): void;
}
