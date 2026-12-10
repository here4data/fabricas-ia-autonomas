import type { Estado } from '../engine/runner';

export function tarjeta(e: Estado) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#34D399'; ctx.fillRect(120, 760, 120, 160);
  ctx.textAlign = 'center'; ctx.fillStyle = '#E5E7EB';
  ctx.font = 'bold 96px system-ui, sans-serif'; ctx.fillText('Sin Conexión', 540, 220);
  ctx.font = 'bold 72px ui-monospace, monospace'; ctx.fillText(`Puntaje ${e.puntaje}`, 540, 420);
  ctx.font = '48px ui-monospace, monospace'; ctx.fillText(`Récord ${e.record}`, 540, 520); ctx.fillText(`Semilla ${e.semilla}`, 540, 600);
  ctx.font = 'italic 40px system-ui, sans-serif'; ctx.fillStyle = '#22D3EE'; ctx.fillText('El paquete llegó lejos sin red.', 540, 700);
  c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = `sin-conexion-${e.puntaje}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
}
