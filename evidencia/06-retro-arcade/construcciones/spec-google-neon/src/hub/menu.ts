import { drawCrtScanlines } from '../core/sprites.js';
import type { JuegoId, MenuItemRect, PantallaId, Records } from '../types.js';

export const MENU_ORDER: readonly JuegoId[] = ['circo', 'pinball', 'tiro'];

export const MENU_ITEMS: readonly MenuItemRect[] = [
  { juego: 'circo', x: 140, y: 176, w: 520, h: 92 },
  { juego: 'pinball', x: 140, y: 288, w: 520, h: 92 },
  { juego: 'tiro', x: 140, y: 400, w: 520, h: 92 }
];

interface GameMeta {
  title: string;
  subtitle: string;
  accent: string;
}

const GAME_META: Record<JuegoId, GameMeta> = {
  circo: {
    title: 'CIRCO · ACRÓBATAS DEL CIELO COBALTO',
    subtitle: 'Balancín de latón, 2 acróbatas 16×16 y 3 filas de orbes (10/5/2)',
    accent: '#38bdf8'
  },
  pinball: {
    title: 'PINBALL · SONDA ASTRAL',
    subtitle: 'Física 2D de 4 substeps, bumpers +100, carriles A-B-C (x2) y Tilt',
    accent: '#e879f9'
  },
  tiro: {
    title: 'GALERÍA ALADA DE BRUMA',
    subtitle: '3 balas por oleada, 10 autómatas por nivel y compañero búho Bruma',
    accent: '#facc15'
  }
};

export function hitTestMenu(lx: number, ly: number): JuegoId | null {
  for (const item of MENU_ITEMS) {
    if (lx >= item.x && lx <= item.x + item.w && ly >= item.y && ly <= item.y + item.h) {
      return item.juego;
    }
  }
  return null;
}

export function getHelpHtml(pantalla: PantallaId): string {
  if (pantalla === 'circo') {
    return [
      '<h3>Ayuda · Circo (Acróbatas del Cielo Cobalto)</h3>',
      '<p><strong>Objetivo:</strong> Mueve el balancín para recibir al acróbata que cae sobre el extremo libre y lanzar a su compañero contra las 3 filas de orbes (10, 5 y 2 puntos). Limpiar la fila roja superior otorga +1 vida (máx. 9).</p>',
      '<ul>',
      '<li><strong>Mover balancín:</strong> Ratón/arrastre, <code>A</code>/<code>D</code>, <code>←</code>/<code>→</code> o botones táctiles.</li>',
      '<li><strong>Girar orientación:</strong> Clic, <code>Espacio</code> o botón táctil Girar.</li>',
      '<li><strong>Globales:</strong> <code>ESC</code> vuelve al menú, <code>U</code> silencia audio.</li>',
      '</ul>'
    ].join('');
  }
  if (pantalla === 'pinball') {
    return [
      '<h3>Ayuda · Pinball (Sonda Astral)</h3>',
      '<p><strong>Objetivo:</strong> Lanza la bola con el émbolo, golpea los 3 bumpers (+100), la rampa izquierda (+150) y enciende los carriles A-B-C para activar multiplicador x2. Tienes 3 bolas.</p>',
      '<ul>',
      '<li><strong>Flipper izquierdo:</strong> <code>Z</code> o <code>←</code> (o botón táctil).</li>',
      '<li><strong>Flipper derecho:</strong> <code>M</code> o <code>→</code> (o botón táctil).</li>',
      '<li><strong>Émbolo:</strong> Mantén y suelta <code>↓</code> o <code>Espacio</code>.</li>',
      '<li><strong>Tilt:</strong> <code>T</code> (bloquea flippers y puntos durante 2 s).</li>',
      '<li><strong>Globales:</strong> <code>ESC</code> menú, <code>U</code> silencio.</li>',
      '</ul>'
    ].join('');
  }
  if (pantalla === 'tiro') {
    return [
      '<h3>Ayuda · Galería Alada de Bruma</h3>',
      '<p><strong>Objetivo:</strong> Apunta y dispara a los patos mecánicos con 3 balas por oleada. Cada nivel lanza 10 patos; alcanza la meta (6/10 en nivel 1, luego 7, 8 y 9) para avanzar.</p>',
      '<ul>',
      '<li><strong>Apuntar y disparar:</strong> Clic del ratón o toque directo sobre el lienzo.</li>',
      '<li><strong>Accesibilidad:</strong> Activa «Reducir destellos» abajo para sustituir el destello de pantalla completa por un pulso local.</li>',
      '<li><strong>Globales:</strong> <code>ESC</code> menú, <code>U</code> silencio.</li>',
      '</ul>'
    ].join('');
  }
  return [
    '<h3>Ayuda · Retro Arcade (Crónicas del Éter)</h3>',
    '<p>Elige cualquiera de los tres juegos arcade clásicos con arte y síntesis sonora 100% originales.</p>',
    '<ul>',
    '<li><strong>Navegar menú:</strong> <code>↑</code>/<code>↓</code> + <code>Enter</code>, clic o toque directo.</li>',
    '<li><strong>Volver al menú:</strong> <code>ESC</code> o botón «Menú» desde cualquier pantalla.</li>',
    '<li><strong>Silenciar audio:</strong> <code>U</code> o botón «Audio».</li>',
    '</ul>'
  ].join('');
}

export function renderMenu(
  ctx: CanvasRenderingContext2D,
  seleccion: 0 | 1 | 2,
  records: Records,
  tick: number,
  reducirMovimiento: boolean
): void {
  // Fondo CRT abisal
  const bg = ctx.createLinearGradient(0, 0, 0, 600);
  bg.addColorStop(0, '#070b16');
  bg.addColorStop(0.5, '#0b1020');
  bg.addColorStop(1, '#111827');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 600);

  // Rejilla de perspectiva attract mode
  const offset = reducirMovimiento ? 0 : (tick * 0.6) % 40;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 800; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 600);
    ctx.stroke();
  }
  for (let y = offset; y <= 600; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
    ctx.stroke();
  }

  // Engranajes astrales decorativos en esquinas
  const rot = reducirMovimiento ? 0 : tick * 0.015;
  drawGear(ctx, 72, 82, 34, rot, 'rgba(250, 204, 21, 0.28)');
  drawGear(ctx, 728, 82, 34, -rot, 'rgba(56, 189, 248, 0.28)');

  // Encabezado del gabinete
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 34px "Courier New", ui-monospace, monospace';
  ctx.fillText('RETRO ARCADE', 400, 68);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 14px "Courier New", ui-monospace, monospace';
  ctx.fillText('GABINETE «CRÓNICAS DEL ÉTER» · SELECCIONA UN JUEGO', 400, 108);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px "Courier New", ui-monospace, monospace';
  ctx.fillText('↑ / ↓ + ENTER  ·  CLIC O TOQUE DIRECTO  ·  ESC MENÚ  ·  U AUDIO', 400, 140);

  // Tarjetas interactivas (coordenadas exactas de menuItems())
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    const item = MENU_ITEMS[i]!;
    const meta = GAME_META[item.juego];
    const selected = i === seleccion;
    const rec = records[item.juego];

    ctx.fillStyle = selected ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(item.x, item.y, item.w, item.h);

    ctx.strokeStyle = selected ? '#22d3ee' : '#334155';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.strokeRect(item.x, item.y, item.w, item.h);

    // Indicador lateral
    ctx.fillStyle = selected ? meta.accent : '#475569';
    ctx.fillRect(item.x + 8, item.y + 12, 8, item.h - 24);

    // Titulo y descripcion
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#f8fafc' : '#cbd5e1';
    ctx.font = 'bold 16px "Courier New", ui-monospace, monospace';
    ctx.fillText(meta.title, item.x + 28, item.y + 30);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px "Courier New", ui-monospace, monospace';
    ctx.fillText(meta.subtitle, item.x + 28, item.y + 56);

    // Record independiente
    ctx.textAlign = 'right';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px "Courier New", ui-monospace, monospace';
    ctx.fillText(`RÉCORD: ${rec}`, item.x + item.w - 18, item.y + 30);

    if (selected) {
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 12px "Courier New", ui-monospace, monospace';
      ctx.fillText('▶ PULSA ENTER O CLIC', item.x + item.w - 18, item.y + 68);
    }
  }

  // Pie de creditos generico (PRD §4 Attract mode PROP)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px "Courier New", ui-monospace, monospace';
  ctx.fillText('Inspired by classic arcade mechanics · Arte y sonido 100% originales', 400, 548);

  drawCrtScanlines(ctx, reducirMovimiento);
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.65, Math.sin(a) * radius * 0.65);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.restore();
}
