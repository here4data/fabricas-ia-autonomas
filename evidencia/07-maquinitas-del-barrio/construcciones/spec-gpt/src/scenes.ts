import type { Acro } from './acro';
import type { Calle } from './calle';
import type { Canicas } from './canicas';
import { carts, titles, type Cartucho, type Effect, type Modo } from './core';
import type { Pixel } from './pixel';

export type Game = Calle | Acro | Canicas;
export interface Spark { x: number; y: number; life: number; effect: Effect; }
const hues = [5, 10, 7];
const subtitles = ['PELEA POR TRAMOS', 'LONA Y GLOBOS', 'PUNTERIA Y TIZA'];
const numbers = ['01', '02', '03'];
const centered = (p: Pixel, text: string, y: number, c = 8, s = 1) => p.text(text, 160, y, c, s, 'center');

function backdrop(p: Pixel) {
  p.box(0, 0, 320, 240, 0);
  for (let y = 0; y < 240; y += 12) p.box(0, y, 320, 1, 1);
  for (let x = 8; x < 318; x += 16) for (let y = 7; y < 237; y += 12) p.box(x, y, 1, 1, 2);
  p.frame(6, 6, 308, 228, 2, 0);
  p.box(7, 7, 306, 39, 1);
  p.box(7, 216, 306, 17, 1);
  for (const x of [10, 305]) for (const y of [10, 226]) p.box(x, y, 4, 4, 4);
}
function badge(p: Pixel, x: number, y: number, n: number) {
  const c = hues[n];
  if (n === 0) {
    p.box(x - 14, y - 4, 29, 9, 8);
    p.box(x - 9, y - 10, 17, 20, c);
    p.box(x + 2, y - 3, 13, 7, c);
    for (let i = 0; i < 4; i++) p.box(x - 7 + i * 4, y - 8, 1, 6, 4);
    p.box(x - 8, y + 4, 11, 3, 4);
  } else if (n === 1) {
    p.oval(x, y - 4, 8, 10, c);
    p.box(x - 3, y - 10, 2, 6, 8);
    p.box(x, y + 6, 2, 7, c);
    p.box(x - 14, y + 10, 7, 2, 8);
    p.box(x - 12, y + 8, 2, 6, 8);
    p.box(x + 12, y - 10, 2, 3, 7);
  } else {
    p.oval(x, y, 15, 12, 8);
    p.oval(x, y, 13, 10, 2);
    p.oval(x - 4, y - 3, 4, 4, c);
    p.oval(x + 5, y + 3, 4, 4, 10);
    p.box(x - 5, y - 6, 2, 2, 8);
    p.box(x + 4, y + 1, 2, 2, 8);
  }
}
export function boot(p: Pixel, tick: number) {
  backdrop(p);
  const growth = Math.min(112, tick * 2);
  p.box(104, 151, 112, 3, 2);
  p.box(104, 151, growth, 3, 10);
  badge(p, 160, 64, 2);
  centered(p, 'LAS MAQUINITAS', 92, 8, 3);
  centered(p, 'DEL BARRIO', 116, 7, 3);
  centered(p, 'SISTEMA DE 8 BITS', 172, 15, 1);
  centered(p, 'PULSA UN BOTON', 222, 14);
}
export function selector(p: Pixel, selected: number) {
  backdrop(p);
  p.text('01 / CONSOLA DEL BARRIO', 23, 17, 15);
  centered(p, 'ELIGE CARTUCHO', 31, 8, 2);
  for (let i = 0; i < 3; i++) {
    const x = 22 + i * 95, y = i === selected ? 70 : 79;
    p.box(x + 4, y + 5, 85, 102, 1);
    p.frame(x + 4, y, 77, 100, i === selected ? 8 : 3, 2);
    p.box(x, y + 11, 85, 81, i === selected ? hues[i] : 3);
    p.box(x + 7, y + 17, 71, 61, 0);
    p.box(x + 9, y + 19, 67, 2, hues[i]);
    p.text(numbers[i], x + 12, y + 25, hues[i]);
    badge(p, x + 42, y + 44, i);
    p.text(titles[carts[i]], x + 42, y + 65, 8, 1, 'center');
    for (let tab = 0; tab < 8; tab++) p.box(x + 14 + tab * 8, y + 91, 4, 7, 7);
    if (i === selected) p.text('▶', x + 40, y + 111, 7);
  }
  centered(p, subtitles[selected], 198, hues[selected], 2);
  p.text('◀ ▶ ELEGIR', 23, 222, 14);
  p.text('A INSERTAR', 297, 222, 8, 1, 'right');
}
export function modes(p: Pixel, chosen: number, selected: number, available: Modo[], insert: number) {
  backdrop(p);
  p.text('02 / CARTUCHO INSERTADO', 23, 17, 15);
  centered(p, titles[carts[chosen]], 32, hues[chosen], 2);
  if (insert) {
    const y = 64 + Math.floor((30 - insert) * 1.65);
    p.frame(105, 153, 110, 25, 3, 2);
    p.frame(117, y, 86, 64, hues[chosen], 1);
    badge(p, 160, y + 26, chosen);
    centered(p, 'INSERTANDO', 205, 7);
    return;
  }
  const options: Modo[] = ['1J', '2J', 'RETO'];
  const labels = ['JUEGO EN SOLITARIO', chosen === 0 ? 'COOPERATIVO LOCAL' : 'TURNOS LOCALES', 'RETO POR CODIGO'];
  options.forEach((option, i) => {
    const y = 63 + i * 44;
    const allowed = available.includes(option), focus = i === selected;
    p.frame(39, y, 242, 33, focus ? hues[chosen] : 2, focus ? 2 : 1);
    if (focus) p.text('▶', 49, y + 13, hues[chosen]);
    p.text(option, 63, y + 11, allowed ? 8 : 3, 2);
    p.text(labels[i], 264, y + 13, allowed ? 14 : 3, 1, 'right');
  });
  if (!available.includes('2J')) centered(p, '2J SIMULTANEO: USA TECLADO', 202, 7);
  p.text('B VOLVER', 23, 222, 14);
  p.text('A CONFIRMAR', 297, 222, 8, 1, 'right');
}
export function overlay(p: Pixel, heading: string, detail: string) {
  p.frame(37, 91, 246, 55, 8, 0);
  p.frame(41, 95, 238, 47, 3, 1);
  centered(p, heading, 104, 7, 2);
  centered(p, detail, 126, 8);
}
export function resultScreen(p: Pixel, cart: Cartucho, lines: string[], code?: string | null) {
  backdrop(p);
  p.text('04 / MARCADOR FINAL', 23, 17, 15);
  centered(p, titles[cart], 33, hues[carts.indexOf(cart)], 2);
  lines.forEach((line, i) => centered(p, line, 61 + i * 20, i === 0 ? 7 : 8, i === 0 ? 2 : 1));
  if (code) centered(p, code, 189, 10, 2);
  p.text('B MENU', 23, 222, 14);
  p.text('A REPETIR', 297, 222, 8, 1, 'right');
}
export function challengeScreen(p: Pixel, code: string, cart: Cartucho, practice: boolean, message: string) {
  backdrop(p);
  p.text('03 / RETO DEL BARRIO', 23, 17, 15);
  centered(p, titles[cart], 32, hues[carts.indexOf(cart)], 2);
  badge(p, 160, 76, carts.indexOf(cart));
  p.frame(32, 100, 256, 53, 3, 1);
  centered(p, code || 'CREA O CARGA UN CODIGO', 119, 7, 2);
  centered(p, code && practice ? 'PRACTICA / 60 SEGUNDOS' : '1 JUGADOR / 60 SEGUNDOS', 162, 14);
  centered(p, message, 192, 10);
  p.text('B VOLVER', 23, 222, 14);
  if (code) p.text('A PARA JUGAR', 297, 222, 8, 1, 'right');
}

const headings = ['MERCADO', 'CANCHA', 'AZOTEAS'];
function street(p: Pixel, n: number, x: number) {
  const box = (a: number, y: number, w: number, h: number, c: number) => p.box(a + x, y, w, h, c);
  box(0, 0, 320, 240, n === 1 ? 14 : n === 2 ? 13 : 3);
  p.oval(x + 260, 57, 22, 22, n === 3 ? 6 : 7);
  for (let i = 0; i < 11; i++) {
    const h = 38 + (i * 29) % 67;
    box(i * 30, 145 - h, 27, h, n === 3 ? 2 : 12);
    box(i * 30 + 3, 148 - h, 3, 7, 4);
    box(i * 30 + 13, 148 - h, 3, 7, n === 3 ? 7 : 14);
  }
  if (n === 1) {
    for (let i = 0; i < 4; i++) {
      const a = 7 + i * 83;
      box(a, 82 + (i % 2) * 13, 65, 81, 3);
      box(a + 4, 119, 57, 45, 1);
      box(a - 3, 108, 71, 12, 5);
      for (let k = 0; k < 5; k++) box(a + k * 13, 108, 6, 12, i % 2 ? 10 : 7);
      box(a + 4, 143, 57, 3, 6);
      for (let k = 0; k < 7; k++) box(a + 5 + k * 8, 139, 5, 4, k % 2 ? 7 : 10);
    }
  } else if (n === 2) {
    box(0, 99, 320, 64, 9);
    for (let i = 0; i < 320; i += 8) {
      box(i, 99, 1, 64, 10);
      box(i, 107, 8, 1, 10);
      box(i, 126, 8, 1, 10);
      box(i, 145, 8, 1, 10);
    }
    for (const a of [39, 265]) {
      box(a, 106, 4, 55, 1);
      box(a - 14, 96, 30, 18, 8);
      box(a - 7, 109, 18, 3, 6);
      box(a - 3, 112, 1, 7, 8);
      box(a + 7, 112, 1, 7, 8);
    }
  } else {
    box(0, 136, 320, 27, 4);
    for (let i = 0; i < 320; i += 20) box(i, 138, 16, 4, 5);
    for (const a of [37, 142, 222]) {
      box(a, 112, 32, 29, 12);
      box(a + 3, 106, 26, 7, 13);
      box(a + 8, 140, 3, 9, 1);
      box(a + 23, 140, 3, 9, 1);
      box(a + 12, 83, 2, 24, 1);
      box(a + 7, 84, 14, 2, 1);
    }
  }
  box(0, 163, 320, 43, 3);
  box(0, 163, 320, 3, 6);
  box(0, 190, 320, 1, 4);
  for (let i = 0; i < 320; i += 32) box(i, 192 + (i % 5), 9, 1, 4);
  box(0, 206, 320, 34, 1);
  box(0, 206, 320, 2, 8);
  for (let i = 3; i < 320; i += 38) box(i, 224, 18, 2, 3);
}

const head = ['.....000000.....','....00000000....','....00111110....','....01110110....','....01111110....',
  '.....111111.....','......1111......'];
const chest = ['....22222222....','...2222222222...','...2222222222...','...1122222211...',
  '...1122222211...','....12222221....','.....222222.....','.....000000.....'];
const punch = ['....22222222....','...222222222211.','...2222222222111','...1122222222111',
  '...11222222.....','....1222222.....','.....222222.....','.....000000.....'];
const stride = [
  ['....000..000....','....000..000....','....000..000....','....000..000....','....000..000....','...0000..0000...','...0000..0000...'],
  ['.....000000.....','.....000000.....','....000..000....','...000....000...','..000......000..','..0000.....0000.','..0000.....0000.'],
  ['.....000000.....','.....000000.....','....000.00000000','....000....00000','....000.........','...0000.........','...0000.........']
];
function figure(p: Pixel, x: number, y: number, colors: number[], face: number, pose: number) {
  p.sprite(['......0000......', ...head, '......2222......', ...(pose === 3 ? punch : chest),
    ...stride[pose === 3 ? 0 : pose]], x - 8, y - 24, colors, face < 0);
}
function heart(p: Pixel, x: number, y: number, c: number) {
  p.box(x, y + 1, 7, 3, c);
  p.box(x + 1, y, 2, 1, c);
  p.box(x + 4, y, 2, 1, c);
  p.box(x + 1, y + 4, 5, 1, c);
  p.box(x + 2, y + 5, 3, 1, c);
  p.box(x + 3, y + 6, 1, 1, c);
}
function calle(p: Pixel, g: Calle) {
  const shift = g.scroll ? Math.round((60 - g.scroll) * 320 / 60) : 0;
  street(p, g.tramo, -shift);
  if (g.scroll) street(p, g.tramo % 3 + 1, 320 - shift);
  for (const c of g.churros) {
    p.box(c.x - 5, c.y - 5, 10, 5, 6);
    p.box(c.x - 3, c.y - 4, 6, 1, 8);
  }
  if (!g.scroll) {
    const actors = [
      ...g.players.filter(j => j.corazones || j.fall).map(j => ({
        x: j.x, y: j.ground, draw: () => {
          if (j.inv && Math.floor(j.inv / 5) % 2) return;
          if (!j.corazones) {
            p.box(j.x - 9, j.ground - 7, 18, 6, j.n === 1 ? 5 : 10);
            return;
          }
          figure(p, j.x, j.ground + j.height, [0, 8, j.n === 1 ? 5 : 10], j.face,
            j.accion === 'puno' ? 3 : j.accion === 'patada' ? 2 : j.accion === 'salta' ? 1 : j.cuadro);
          if (g.count === 2) p.text(`J${j.n}`, j.x, j.ground + j.height - 30, 8, 1, 'center');
        }
      })),
      ...g.enemies.map(e => ({
        x: e.x, y: e.y, draw: () => {
          const c = e.tipo === 'jefe' ? 7 : e.tipo === 'bruto' ? 15 : e.tipo === 'rapido' ? 6 : 13;
          figure(p, e.x, e.y, [0, 14, e.tell && e.tell % 10 >= 5 ? 8 : c], e.face, e.tell ? 3 : Math.floor(g.age / 9) % 2);
          if (e.tell) p.text('!', e.x, e.y - 32, 7, 1, 'center');
          if (e.tipo === 'jefe') p.text('JEFE', e.x, e.y - 40, 8, 1, 'center');
        }
      }))
    ];
    for (const a of actors.sort((a, b) => a.y - b.y)) {
      p.oval(a.x, a.y, 8, 2, 2);
      a.draw();
    }
  }
  p.box(0, 0, 320, 26, 0);
  p.box(0, 25, 320, 1, 5);
  for (const j of g.players) {
    const x = j.n === 1 ? 9 : 243;
    p.text(`J${j.n} ${j.puntaje}`, x, 6, j.n === 1 ? 5 : 10, 1);
    for (let i = 0; i < 5; i++) heart(p, x + i * 9, 14, i < j.corazones ? 5 : 2);
  }
  centered(p, `${g.tramo} / ${headings[g.tramo - 1]}`, 10, 8);
  p.text(`${Math.min(g.bajasTramo, 8)}/8 BAJAS`, 10, 221, 14);
  if (g.scroll) centered(p, 'SIGUE ▶', 216, 7, 2);
  else p.text('A PUNO / B PATADA', 311, 221, 8, 1, 'right');
}

function acro(p: Pixel, g: Acro) {
  p.box(0, 0, 320, 240, 0);
  p.box(0, 99, 320, 86, 1);
  p.oval(260, 54, 15, 15, 7);
  p.oval(267, 49, 13, 13, 0);
  for (let i = 0; i < 32; i++) {
    const x = (i * 83 + 9) % 320, y = 32 + (i * 21) % 91;
    p.box(x, y, i % 7 === 0 ? 3 : 1, 1, i % 2 ? 14 : 3);
  }
  for (let i = 0; i < 9; i++) {
    const x = i * 39 - 7, y = 157 + i % 3 * 7;
    p.box(x, y, 28, 61, 2);
    p.box(x + 4, y - 5, 21, 6, 3);
    p.box(x + 6, y + 12, 5, 8, 6);
    p.box(x + 17, y + 12, 5, 8, i % 2 ? 6 : 3);
  }
  for (let i = 0; i < 320; i += 9) {
    const y = 174 + Math.floor(Math.sin(i / 47) * 8);
    p.box(i, y, 9, 1, 3);
    p.box(i + 3, y + 1, 2, 2, i % 2 ? 5 : 7);
  }
  p.box(0, 226, 320, 14, 2);
  for (const n of g.nubes) {
    p.oval(n.x - 6, n.y + 1, 6, 4, 14);
    p.oval(n.x + 1, n.y, 8, 5, 14);
    p.oval(n.x + 8, n.y + 2, 4, 3, 14);
    p.box(n.x - 7, n.y + 3, 15, 2, 13);
  }
  for (const b of g.globos) {
    const c = b.color === 'rojo' ? 5 : b.color === 'azul' ? 13 : 7;
    p.oval(b.x, b.y, 5, 6, c);
    p.box(b.x - 2, b.y - 3, 1, 3, 8);
    p.box(b.x, b.y + 7, 1, 3, c);
    if (b.pesado) p.box(b.x - 4, b.y + 2, 9, 1, b.impactos ? 8 : 0);
  }
  const { x, ancho } = g.lona;
  figure(p, x - ancho / 2, 233, [0, 8, 9], 1, 3);
  figure(p, x + ancho / 2, 233, [0, 8, 9], -1, 3);
  p.box(x - ancho / 2, 215, ancho, 3, 7);
  p.box(x - ancho / 2 + 4, 218, ancho - 8, 2, 5);
  const a = g.acrobata;
  figure(p, a.x, a.y + (a.enLona ? 0 : 7), [0, 8, 5], a.vx < 0 ? -1 : 1,
    a.enLona ? 0 : a.vy < 0 ? 1 : 2);
  p.box(0, 0, 320, 29, 0);
  p.box(0, 28, 320, 1, 10);
  p.text(`OLEADA ${g.oleada}  ${g.reventados}/${g.cuota}`, 9, 5, 7);
  p.text(`J1 ${g.scores[0]} / ${g.vidas[0]} VIDAS`, 9, 17, g.active === 0 ? 8 : 14);
  p.text(g.count === 2 ? `J2 ${g.scores[1]} / ${g.vidas[1]} VIDAS` : 'PUBLICO', 311, 5, g.active === 1 ? 8 : 14, 1, 'right');
  for (let i = 0; i < 10; i++) p.box(243 + i * 7, 17, 5, 5, i < g.publico ? 10 : 2);
  if (g.racha) p.text(`×${g.racha}`, 170, 17, 10);
  if (g.banner) overlay(p, `OLEADA ${g.oleada}`, 'PUBLICO RENOVADO');
  else if (a.enLona) centered(p, `J${g.active + 1} / A LANZA`, 193, 8);
}

function canicas(p: Pixel, g: Canicas) {
  p.box(0, 0, 320, 240, 3);
  p.box(8, 24, 304, 208, 4);
  for (let i = 0; i < 10; i++) p.box(i * 38 + 3, 24, 1, 208, 3);
  for (let i = 38; i < 228; i += 38) p.box(8, i, 304, 1, 3);
  for (let i = 0; i < 125; i++) p.box(9 + (i * 151) % 302, 26 + (i * 83) % 204, i % 3 ? 1 : 2, 1, i % 4 ? 3 : 5);
  for (let degrees = 0; degrees < 360; degrees++) {
    const r = degrees * Math.PI / 180;
    p.box(160 + 80 * Math.cos(r), 120 + 80 * Math.sin(r), 2, 2, degrees % 11 ? 8 : 7);
  }
  for (let x = 19; x <= 300; x += 6) p.box(x, 222, 4, 1, 8);
  const marble = (x: number, y: number, r: number, c: number, offset: number) => {
    p.oval(x + 1, y + 2, r, r - 1, 2);
    p.oval(x, y, r, r, 0);
    p.oval(x, y, r - 1, r - 1, c);
    p.box(x - 1 + offset, y - 2, 2, 1, 8);
  };
  for (const t of g.tapitas) {
    p.oval(t.x, t.y, 6, 6, 2);
    p.oval(t.x, t.y, 4, 4, 15);
    p.box(t.x - 2, t.y, 5, 1, 2);
  }
  for (const m of g.canicas) marble(m.x, m.y, m.r, m.dorada ? 7 : m.id % 2 ? 10 : 13,
    Math.hypot(m.vx, m.vy) > 2 ? Math.round(m.x + m.y) % 3 - 1 : 0);
  const t = g.tirita;
  if (g.phase === 'apuntando' || g.phase === 'cargando') {
    const a = g.angulo * Math.PI / 180;
    for (let i = 7; i <= 24; i += 3) p.box(t.x + i * Math.cos(a), t.y + i * Math.sin(a), 2, 2, 8);
  }
  marble(t.x, t.y, t.r, 5, g.phase === 'rodando' ? Math.round(t.x + t.y) % 3 - 1 : 0);
  p.box(0, 0, 320, 24, 0);
  p.box(0, 23, 320, 1, 7);
  p.text(`RONDA ${g.ronda}`, 9, 6, 7);
  p.text(`J1 ${g.scores[0]} / ${g.tiros[0]} TIROS`, 9, 15, g.active === 0 ? 8 : 14);
  if (g.count === 2) p.text(`J2 ${g.scores[1]} / ${g.tiros[1]} TIROS`, 311, 6, g.active === 1 ? 8 : 14, 1, 'right');
  p.text('FUERZA', 240, 15, 8, 1, 'right');
  p.box(246, 14, 65, 7, 2);
  p.box(247, 15, Math.floor(63 * g.fuerza), 5, 7);
  if (g.notice) centered(p, 'TE QUEDASTE', 30, 8);
  else if (g.phase !== 'rodando') centered(p, `TURNO J${g.active + 1}`, 30, 8);
  if (g.banner) overlay(p, `RONDA ${g.ronda}`, 'CIRCULO LIMPIO');
}

export function renderGame(p: Pixel, game: Game, sparks: Spark[], shake: number) {
  p.box(0, 0, 320, 240, 0);
  p.ctx.save();
  if (shake) p.ctx.translate(shake, 0);
  if (game.id === 'callebravo') calle(p, game);
  else if (game.id === 'acropop') acro(p, game);
  else canicas(p, game);
  for (const s of sparks) {
    const spread = Math.floor((16 - s.life) / 2);
    const c = s.effect === 'dano' || s.effect === 'falta' ? 5 : s.effect === 'cura' ? 10 : 7;
    p.box(s.x - 5 - spread, s.y - spread, 3, 2, c);
    p.box(s.x + 4 + spread, s.y - 4 - spread, 2, 3, c);
    p.box(s.x + 1, s.y + 4 + spread, 2, 2, 8);
  }
  p.ctx.restore();
}
