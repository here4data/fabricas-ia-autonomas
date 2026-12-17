export const barrio16 = [
  '#f4efe3', '#fffdf7', '#24352b', '#5e6f62', '#2f7d4f', '#c8693b', '#b8432f', '#9cc5b4',
  '#5e8f7c', '#e9c46a', '#f4a261', '#e07a5f', '#c77dba', '#8e7cc3', '#5a8fc9', '#3fa7a0',
] as const;

const letras: Record<string, string> = {
  A:'0e11111f111111', B:'1e11111e11111e', C:'0f10101010100f', D:'1e11111111111e',
  E:'1f10101e10101f', F:'1f10101e101010', G:'0f10101711110f', H:'1111111f111111',
  I:'0e04040404040e', J:'0702020212120c', K:'11121418141211', L:'1010101010101f',
  M:'111b1515111111', N:'11191915131311', O:'0e11111111110e', P:'1e11111e101010',
  Q:'0e11111115120d', R:'1e11111e141211', S:'0f10100e01011e', T:'1f040404040404',
  U:'1111111111110e', V:'111111110a0a04', W:'11111115151b11', X:'11110a040a1111',
  Y:'11110a04040404', Z:'1f01020408101f',
  '0':'0e11131519110e', '1':'040c040404040e', '2':'0e11010204081f', '3':'1e01010601011e',
  '4':'02060a121f0202', '5':'1f10101e01011e', '6':'0e10101e11110e', '7':'1f010204080808',
  '8':'0e11110e11110e', '9':'0e11110f01010e',
  '-':'0000001f000000', ':':'00040400040400', '.':'00000000000606', '/':'01020204080810',
  '+':'0004041f040400', '!':'04040404040004', '▶':'00080c0e0c0800', '◀':'0002060e060200',
  '▲':'00040e1f000000', '▼':'00001f0e040000', '?':'0e110204040004', '×':'00110a040a1100',
};
const glifos = Object.fromEntries(Object.entries(letras).map(([k, v]) =>
  [k, Array.from({ length: 7 }, (_, i) => parseInt(v.slice(i * 2, i * 2 + 2), 16))],
));

export class Pixel {
  constructor(private ctx: CanvasRenderingContext2D) {
    ctx.imageSmoothingEnabled = false;
  }
  rect(x: number, y: number, w: number, h: number, color: number) {
    this.ctx.fillStyle = barrio16[color];
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  texto(s: string, x: number, y: number, c: number, escala = 1, centro = false) {
    if (centro) x -= (s.length * 6 - 1) * escala / 2;
    x = Math.round(x);
    for (const l of s) {
      glifos[l]?.forEach((bits, fila) => {
        for (let col = 0; col < 5; col++) {
          if (bits & (16 >> col)) this.rect(x + col * escala, y + fila * escala, escala, escala, c);
        }
      });
      x += 6 * escala;
    }
  }
  disco(x: number, y: number, r: number, c: number, alto = r) {
    x = Math.round(x);
    y = Math.round(y);
    for (let i = -alto; i <= alto; i++) {
      const w = Math.floor(r * Math.sqrt(1 - (i / alto) ** 2));
      this.rect(x - w, y + i, w * 2 + 1, 1, c);
    }
  }
  linea(x: number, y: number, x2: number, y2: number, c: number, puntos = false) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))));
    for (let i = 0; i <= n; i += puntos ? 3 : 1) this.rect(x + (x2 - x) * i / n, y + (y2 - y) * i / n, 1, 1, c);
  }
  sprite(mapa: string[], x: number, y: number, tintas: number[], espejo = false) {
    mapa.forEach((fila, j) => {
      for (let i = 0; i < fila.length; i++) {
        const tinta = tintas[Number(fila[i]) - 1];
        if (tinta !== undefined) this.rect(x + (espejo ? fila.length - i - 1 : i), y + j, 1, 1, tinta);
      }
    });
  }
}
