import { gradient, line, polygon, text, type GameId, type Point, type View } from './core.ts';

export const games = [
  {
    id: 'circo', title: 'Circus Reimagined', category: 'Pista de variedades', color: '#ffa398',
    short: 'Equilibrio · Globos · Reflejos',
    summary: 'Dos acróbatas y un balancín. Recibe, lanza y limpia las tres filas.',
    help: 'Mueve el pivote con el puntero, A/D o ←/→; en táctil, arrastra o usa las flechas. Pulsa Espacio o toca la pista para girar. Recibe siempre en el lado señalado. Globos: rojo 10, azul 5, dorado 2. La fila roja completa da una vida (máximo 9).',
  },
  {
    id: 'pinball', title: 'Retro Space Pinball', category: 'Observatorio orbital', color: '#9be6e1',
    short: 'Órbita · Rebotes · Precisión',
    summary: 'Lanza tres bolas y cruza A, B y C para duplicar tu puntuación.',
    help: 'Mantén ↓ o Espacio y suelta para lanzar. Z/← y M/→ accionan los flippers por separado. T activa Tilt: 2 s sin flippers ni puntos. Cada bumper suma 100; rampas, carriles y slingshots no puntúan; ABC activa ×2 hasta perder la bola.',
  },
  {
    id: 'tiro', title: 'Galería Alada', category: 'Pradera de latón', color: '#ffd197',
    short: 'Puntería · Oleadas · Bruma',
    summary: 'Acompaña a Bruma y captura patos mecánicos en la pradera.',
    help: 'Apunta con el ratón y haz clic izquierdo o toca al pato. Tienes 3 balas por oleada; cada captura vale 100. Llegan 10 patos por nivel: captura 6 en el primero, 7 en el segundo, 8 en el tercero y 9 desde el cuarto.',
  },
] as const;

export const menuItems = games.map(({ id }, i) => ({ juego: id, x: 45, y: 189 + i * 109, w: 710, h: 95 }));
export function itemAt(p: Point) {
  return menuItems.findIndex(({ x, y, w, h }) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h);
}

export function drawMenu(ctx: CanvasRenderingContext2D, selected: number, records: Record<GameId, number>, view: View) {
  gradient(ctx, '#291c39', '#151126');
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 800, 182);
  ctx.clip();
  for (let x = -550; x <= 1000; x += 65) {
    line(ctx, [{ x: 593 + x / 10, y: 78 }, { x: 600 + x, y: 204 }], '#6a467c78');
  }
  for (let y = 104, gap = 10; y < 190; y += gap, gap *= 1.37) {
    line(ctx, [{ x: 0, y }, { x: 800, y }], '#73518173');
  }
  const float = view.reducedMotion ? 0 : Math.sin(view.tick / 25) * 5;
  const x = 660, y = 86 + float;
  for (let i = 3; i >= 0; i--) {
    const r = 30 + i * 19;
    const corners = [
      { x, y: y - r / 1.5 }, { x: x + r, y }, { x, y: y + r / 1.5 }, { x: x - r, y },
    ];
    if (i === 0) polygon(ctx, corners, '#ed9bb7');
    line(ctx, [...corners, corners[0]], ['#ffd197', '#ffc192', '#af719c', '#795282'][i], 2);
  }
  ctx.restore();
  ctx.fillStyle = '#211730cf';
  ctx.fillRect(32, 18, 535, 150);
  ctx.fillStyle = '#f9cc90';
  ctx.fillRect(45, 37, 19, 3);
  text(ctx, 'SALÓN 06 / SELECCIÓN DE JUEGO', 75, 38, 17, '#ffcb93');
  text(ctx, 'Retro Arcade', 44, 94, 58, '#fff0de', 'left', 900);
  text(ctx, 'TRES MÁQUINAS · UNA SOLA FICHA', 48, 147, 18, '#dcc7e5');
  games.forEach((g, i) => {
    const { x, y, w, h } = menuItems[i];
    const active = selected === i;
    ctx.fillStyle = active ? '#3d2c49' : '#261e35';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = active ? g.color : '#584666';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = g.color;
    ctx.fillRect(x, y, active ? 6 : 3, h);
    ctx.fillStyle = '#1c152e';
    ctx.fillRect(x + 24, y + 23, 55, 49);
    text(ctx, `0${i + 1}`, x + 51, y + 47, 21, g.color, 'center');
    text(ctx, g.title, x + 99, y + 34, 30, '#fcf2e7', 'left', 800);
    text(ctx, g.short, x + 101, y + 66, 17, '#dfcce4');
    text(ctx, 'RÉCORD', x + w - 39, y + 30, 13, g.color, 'right');
    text(ctx, String(records[g.id]).padStart(5, '0'), x + w - 39, y + 57, 22, '#fff3de', 'right');
    if (active) {
      const shift = view.reducedMotion ? 0 : Math.round(Math.sin(view.tick / 10) * 3);
      polygon(ctx, [{ x: 19 + shift, y: y + 39 }, { x: 32 + shift, y: y + 47 },
        { x: 19 + shift, y: y + 55 }], g.color);
    }
  });
  line(ctx, [{ x: 45, y: 532 }, { x: 755, y: 532 }], '#584666');
  text(ctx, '↑ ↓  ELEGIR    ENTER  ABRIR    O TOCA UN JUEGO', 45, 560, 17, '#f2d8e6');
  text(ctx, '◆', 752, 560, 18, '#9de7d0', 'right');
  ctx.fillStyle = '#0f0a1720';
  for (let y = 0; y < 600; y += 4) ctx.fillRect(0, y, 800, 1);
}
