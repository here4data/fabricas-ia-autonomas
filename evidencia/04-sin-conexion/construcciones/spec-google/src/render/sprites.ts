import type { Obstaculo } from '../engine/runner';
import { SUELO_OFFSET, TEMA, WORLD_H, WORLD_W, mundoAY } from './theme';

export function dibujarFondoInvernadero(
  ctx: CanvasRenderingContext2D,
  distancia: number
): void {
  const cielo = ctx.createLinearGradient(0, 0, 0, WORLD_H - SUELO_OFFSET);
  cielo.addColorStop(0, TEMA.cieloSuperior);
  cielo.addColorStop(1, TEMA.cieloInferior);
  ctx.fillStyle = cielo;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H - SUELO_OFFSET);

  // Estructura acristalada del invernadero (paralaje lento)
  const pasoEstructura = 220;
  const offsetEstructura = (distancia * 0.18) % pasoEstructura;
  ctx.strokeStyle = TEMA.vidrio;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(WORLD_W, 42);
  for (let x = -offsetEstructura; x <= WORLD_W + pasoEstructura; x += pasoEstructura) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_H - SUELO_OFFSET);
    ctx.moveTo(x, 42);
    ctx.lineTo(x + pasoEstructura * 0.5, 0);
    ctx.moveTo(x + pasoEstructura, 42);
    ctx.lineTo(x + pasoEstructura * 0.5, 0);
  }
  ctx.stroke();

  // Plantas lejanas en silueta suave
  const pasoPlantas = 180;
  const offsetPlantas = (distancia * 0.35) % pasoPlantas;
  ctx.fillStyle = TEMA.plantasLejanas;
  const sueloY = WORLD_H - SUELO_OFFSET;
  for (let x = -offsetPlantas; x <= WORLD_W + pasoPlantas; x += pasoPlantas) {
    ctx.beginPath();
    ctx.ellipse(x + 42, sueloY - 14, 24, 16, 0, Math.PI, 0);
    ctx.ellipse(x + 74, sueloY - 22, 22, 24, 0, Math.PI, 0);
    ctx.ellipse(x + 112, sueloY - 12, 20, 14, 0, Math.PI, 0);
    ctx.fill();
  }

  // Bancal del suelo
  ctx.fillStyle = '#E8DFCC';
  ctx.fillRect(0, sueloY, WORLD_W, SUELO_OFFSET);

  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, sueloY);
  ctx.lineTo(WORLD_W, sueloY);
  ctx.stroke();

  // Detalles del suelo (guijarros y gotas de riego con velocidad 1:1)
  const pasoSuelo = 110;
  const offsetSuelo = distancia % pasoSuelo;
  for (let x = -offsetSuelo; x <= WORLD_W + pasoSuelo; x += pasoSuelo) {
    ctx.fillStyle = TEMA.florBorde;
    ctx.beginPath();
    ctx.ellipse(x + 25, sueloY + 16, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 76, sueloY + 26, 4.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = TEMA.vidrio;
    ctx.beginPath();
    ctx.arc(x + 52, sueloY + 21, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function dibujarBrote(
  ctx: CanvasRenderingContext2D,
  yMundo: number,
  agachado: boolean,
  distancia: number,
  enFin: boolean
): void {
  const x = 80;
  const ancho = 44;
  const alto = agachado ? 30 : 60;
  const topY = mundoAY(yMundo + alto);
  const baseY = mundoAY(yMundo);
  const cx = x + ancho / 2;

  const pasoPie = Math.sin(distancia * 0.14);
  const rebote = yMundo === 0 && !agachado ? Math.abs(pasoPie) * 1.5 : 0;

  if (agachado) {
    // Maceta compacta al agacharse (dentro de 44 x 30 u)
    const macetaTop = baseY - 20;
    ctx.fillStyle = TEMA.acentoSecundario;
    ctx.beginPath();
    ctx.moveTo(x + 6, macetaTop + 4);
    ctx.lineTo(x + ancho - 6, macetaTop + 4);
    ctx.lineTo(x + ancho - 10, baseY);
    ctx.lineTo(x + 10, baseY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = TEMA.terracotaClaro;
    ctx.fillRect(x + 4, macetaTop, ancho - 8, 5);

    // Ojos de punto
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.beginPath();
    ctx.arc(cx - 5, macetaTop + 11, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 5, macetaTop + 11, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Hojas plegadas horizontalmente sobre la maceta
    ctx.fillStyle = TEMA.acentoPrimario;
    ctx.beginPath();
    ctx.ellipse(cx - 10, macetaTop - 3, 10, 4.5, -0.15, 0, Math.PI * 2);
    ctx.ellipse(cx + 10, macetaTop - 3, 10, 4.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // De pie: maceta (parte inferior ~32 u) + tallo y dos hojas (parte superior ~28 u)
  const macetaTop = baseY - 30 - rebote;
  const macetaBottom = baseY - (yMundo === 0 ? 2 : 0);

  // Patitas discretas dentro de la caja
  if (yMundo === 0) {
    ctx.strokeStyle = TEMA.textoPrincipal;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, macetaBottom - 2);
    ctx.lineTo(cx - 7 + pasoPie * 4, baseY);
    ctx.moveTo(cx + 7, macetaBottom - 2);
    ctx.lineTo(cx + 7 - pasoPie * 4, baseY);
    ctx.stroke();
  }

  // Cuerpo de maceta de barro
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(x + 6, macetaTop + 6);
  ctx.lineTo(x + ancho - 6, macetaTop + 6);
  ctx.lineTo(x + ancho - 10, macetaBottom);
  ctx.lineTo(x + 10, macetaBottom);
  ctx.closePath();
  ctx.fill();

  // Borde superior de maceta
  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(x + 4, macetaTop, ancho - 8, 7);

  // Ojos de punto (o X suave si chocó)
  ctx.fillStyle = TEMA.textoPrincipal;
  if (enFin) {
    ctx.strokeStyle = TEMA.textoPrincipal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, macetaTop + 13);
    ctx.lineTo(cx - 4, macetaTop + 17);
    ctx.moveTo(cx - 4, macetaTop + 13);
    ctx.lineTo(cx - 8, macetaTop + 17);
    ctx.moveTo(cx + 4, macetaTop + 13);
    ctx.lineTo(cx + 8, macetaTop + 17);
    ctx.moveTo(cx + 8, macetaTop + 13);
    ctx.lineTo(cx + 4, macetaTop + 17);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx - 6, macetaTop + 15, 2.2, 0, Math.PI * 2);
    ctx.arc(cx + 6, macetaTop + 15, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tallo central
  const talloTop = Math.max(topY + 4, macetaTop - 16);
  ctx.strokeStyle = TEMA.helecho;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, macetaTop);
  ctx.lineTo(cx, talloTop + 6);
  ctx.stroke();

  // Dos hojas simétricas (curvas simples, dentro de [80, 124])
  ctx.fillStyle = TEMA.acentoPrimario;
  ctx.beginPath();
  ctx.moveTo(cx, talloTop + 8);
  ctx.quadraticCurveTo(cx - 16, talloTop - 2, cx - 18, talloTop + 6);
  ctx.quadraticCurveTo(cx - 10, talloTop + 14, cx, talloTop + 8);
  ctx.fill();

  ctx.fillStyle = TEMA.hoja;
  ctx.beginPath();
  ctx.moveTo(cx, talloTop + 6);
  ctx.quadraticCurveTo(cx + 16, talloTop - 4, cx + 18, talloTop + 4);
  ctx.quadraticCurveTo(cx + 10, talloTop + 12, cx, talloTop + 6);
  ctx.fill();
}

function dibujarMacetasApiladas(
  ctx: CanvasRenderingContext2D,
  o: Obstaculo
): void {
  const x = o.x;
  const topY = mundoAY(o.base + o.alto);
  const baseY = mundoAY(o.base);
  const hMitad = o.alto * 0.52;

  // Maceta inferior
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(x + 2, baseY - hMitad + 5);
  ctx.lineTo(x + o.ancho - 2, baseY - hMitad + 5);
  ctx.lineTo(x + o.ancho - 5, baseY);
  ctx.lineTo(x + 5, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(x, baseY - hMitad, o.ancho, 6);

  // Maceta superior apilada
  const inset = 3;
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(x + inset + 1, topY + 5);
  ctx.lineTo(x + o.ancho - inset - 1, topY + 5);
  ctx.lineTo(x + o.ancho - inset - 3, baseY - hMitad);
  ctx.lineTo(x + inset + 3, baseY - hMitad);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(x + inset, topY, o.ancho - inset * 2, 5);

  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + inset, topY, o.ancho - inset * 2, 5);
}

function dibujarRegadera(ctx: CanvasRenderingContext2D, o: Obstaculo): void {
  const x = o.x;
  const topY = mundoAY(o.base + o.alto);
  const baseY = mundoAY(o.base);
  const cuerpoX = x + 16;
  const cuerpoW = o.ancho - 22;
  const cuerpoTop = topY + 12;

  // Asa superior
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cuerpoX + cuerpoW * 0.55, cuerpoTop + 2, 12, Math.PI, 0);
  ctx.stroke();

  // Cuerpo de la regadera
  ctx.fillStyle = TEMA.menta;
  ctx.fillRect(cuerpoX, cuerpoTop, cuerpoW, baseY - cuerpoTop);
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cuerpoX, cuerpoTop, cuerpoW, baseY - cuerpoTop);

  // Pico hacia la izquierda (dentro de [o.x, o.x + o.ancho])
  ctx.strokeStyle = TEMA.menta;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cuerpoX + 2, baseY - 12);
  ctx.lineTo(x + 4, topY + 10);
  ctx.stroke();

  ctx.fillStyle = TEMA.polen;
  ctx.beginPath();
  ctx.arc(x + 4, topY + 10, 4, 0, Math.PI * 2);
  ctx.fill();
}

function dibujarAbejorro(
  ctx: CanvasRenderingContext2D,
  o: Obstaculo,
  tMs: number
): void {
  const cx = o.x + o.ancho / 2;
  const cy = mundoAY(o.base + o.alto / 2);
  const aleteo = Math.sin(tMs * 0.03) * 3;

  // Alitas superiores dentro de la caja (alto total 24 u -> ±12 u desde cy)
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy - 8 + aleteo * 0.4, 8, 4.5, -0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + 6, cy - 8 - aleteo * 0.4, 7, 4, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cuerpo amarillo con franjas #24352B
  ctx.fillStyle = TEMA.polen;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillRect(cx - 7, cy - 6, 4, 16);
  ctx.fillRect(cx + 2, cy - 6, 4, 16);

  // Ojo
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

export function dibujarObstaculo(
  ctx: CanvasRenderingContext2D,
  o: Obstaculo,
  tMs: number
): void {
  if (o.tipo === 'aire') {
    dibujarAbejorro(ctx, o, tMs);
  } else if (o.ancho >= 55) {
    dibujarRegadera(ctx, o);
  } else {
    dibujarMacetasApiladas(ctx, o);
  }
}
