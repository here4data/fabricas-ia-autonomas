export const palette = [
  '#151126', '#2a2040', '#493457', '#744c69', '#af6772', '#e98186', '#f3a969', '#f6d47c',
  '#fff0cd', '#4e8b89', '#69c5a1', '#8de4b1', '#3c5686', '#648ac0', '#99bbdc', '#c79bc0'
] as const;

const font: Record<string, string> = {
  A:'25755', B:'65656', C:'34443', D:'65556', E:'74647', F:'74644', G:'34553',
  H:'55755', I:'72227', J:'31152', K:'55655', L:'44447', M:'57755', N:'57775',
  O:'25552', P:'65644', Q:'25573', R:'65655', S:'34216', T:'72222', U:'55557',
  V:'55552', W:'55775', X:'55255', Y:'55522', Z:'71247',
  '0':'25552', '1':'26227', '2':'61247', '3':'61216', '4':'55711', '5':'74616',
  '6':'34652', '7':'71122', '8':'25252', '9':'25316', ' ':'00000',
  '-':'00700', '+':'02720', ':':'02020', '.':'00002', '/':'11244',
  '!':'22202', '?':'61202', '▶':'46440', '◀':'13110', '×':'50205'
};

export class Pixel {
  constructor(readonly ctx: CanvasRenderingContext2D) { ctx.imageSmoothingEnabled = false; }
  box(x: number, y: number, w: number, h: number, c: number) {
    this.ctx.fillStyle = palette[c];
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  frame(x: number, y: number, w: number, h: number, c: number, fill: number) {
    this.box(x, y, w, h, c);
    this.box(x + 1, y + 1, w - 2, h - 2, fill);
  }
  text(text: string, x: number, y: number, c = 8, s = 1, align: 'left' | 'center' | 'right' = 'left') {
    const width = (text.length * 4 - 1) * s;
    let start = x - (align === 'center' ? width / 2 : align === 'right' ? width : 0);
    for (const ch of text) {
      const rows = font[ch] ?? font['?'];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          if (Number(rows[row]) & (4 >> col)) this.box(start + col * s, y + row * s, s, s, c);
        }
      }
      start += 4 * s;
    }
  }
  oval(x: number, y: number, rx: number, ry: number, c: number) {
    for (let j = -ry; j <= ry; j++) {
      const span = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
      this.box(Math.round(x) - span, Math.round(y) + j, span * 2 + 1, 1, c);
    }
  }
  sprite(rows: string[], x: number, y: number, colors: number[], flip = false) {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '.') this.box(x + (flip ? 15 - i : i), y + j, 1, 1, colors[Number(row[i])]);
      }
    }
  }
}
