import type { Interno } from '../engine/runner';
import { JANCHO, JX } from '../engine/runner';

// Tema de la referencia: un "paquete de datos" que corre por un cable bajo una ciudad nocturna.
export function dibujar(ctx: CanvasRenderingContext2D, e: Interno, ancho: number, alto: number) {
  const esc = ancho / 1100, suelo = alto * 0.82;
  const X = (u: number) => u * esc, Y = (u: number) => suelo - u * esc;
  ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, ancho, alto);
  ctx.fillStyle = '#1E293B';
  for (let i = 0; i < 12; i++) { const bx = ((i * 140 - (e.distancia * 0.2) % 140) + 1680) % 1680 - 140; ctx.fillRect(X(bx), Y(90 + (i % 4) * 30), X(90), (90 + (i % 4) * 30) * esc); }
  ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, suelo); ctx.lineTo(ancho, suelo); ctx.stroke();
  for (const o of e.obstaculos) {
    ctx.fillStyle = o.tipo === 'aire' ? '#F472B6' : '#F59E0B';
    ctx.fillRect(X(o.x), Y(o.base + o.alto), X(o.ancho), o.alto * esc);
  }
  const h = e.agachado ? 30 : 60;
  ctx.fillStyle = '#34D399'; ctx.fillRect(X(JX), Y(e.y + h), X(JANCHO), h * esc);
  ctx.fillStyle = '#0B1020'; ctx.fillRect(X(JX + 28), Y(e.y + h - 10), X(8), 8 * esc);
  ctx.fillStyle = '#E5E7EB'; ctx.textBaseline = 'top'; ctx.textAlign = 'right';
  ctx.font = `${Math.max(12, 22 * esc)}px ui-monospace, monospace`;
  ctx.fillText(`${String(e.puntaje).padStart(5, '0')}`, ancho - 12, 10);
  ctx.textAlign = 'center';
  const msg = e.fase === 'inicio' ? 'Pulsa espacio o toca para correr' : e.fase === 'pausa' ? 'Pausa' : e.fase === 'fin' ? 'Sin conexión' : '';
  if (msg) { ctx.font = `${Math.max(14, 34 * esc)}px system-ui, sans-serif`; ctx.fillText(msg, ancho / 2, alto * 0.3); }
}
