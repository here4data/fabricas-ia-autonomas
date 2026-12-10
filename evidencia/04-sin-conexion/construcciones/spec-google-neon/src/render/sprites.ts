import type { Obstaculo } from '../engine/runner';
import { MUNDO, TEMA, mundoACanvasY } from './theme';

export function dibujarFondoInvernadero(
  ctx: CanvasRenderingContext2D,
  distancia: number,
): void {
  const sueloY = mundoACanvasY(0);

  // Cielo matinal degradado
  const grad = ctx.createLinearGradient(0, 0, 0, sueloY);
  grad.addColorStop(0, TEMA.cieloArriba);
  grad.addColorStop(1, TEMA.cieloAbajo);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, MUNDO.ancho, sueloY);

  // Sol suave matinal detrás del cristal
  ctx.save();
  ctx.fillStyle = 'rgba(233, 196, 106, 0.28)';
  ctx.beginPath();
  ctx.arc(930, 74, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 253, 247, 0.55)';
  ctx.beginPath();
  ctx.arc(930, 74, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Estructura de cristal del invernadero (paralaje 0.25)
  const pasoArco = 220;
  const offsetArco = (distancia * 0.25) % pasoArco;
  ctx.save();
  ctx.strokeStyle = TEMA.vidrio;
  ctx.lineWidth = 2.5;
  for (let x = -offsetArco; x < MUNDO.ancho + pasoArco; x += pasoArco) {
    // Montante vertical
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x, sueloY);
    ctx.stroke();

    // Arco superior de techo de invernadero
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.quadraticCurveTo(x + pasoArco * 0.5, 10, x + pasoArco, 64);
    ctx.stroke();

    // Travesaño horizontal medio
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + pasoArco, 128);
    ctx.stroke();
  }
  // Viga superior continua
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(MUNDO.ancho, 26);
  ctx.stroke();
  ctx.restore();

  // Plantas lejanas en silueta (paralaje 0.45)
  const pasoPlanta = 180;
  const offsetPlanta = (distancia * 0.45) % pasoPlanta;
  ctx.save();
  ctx.fillStyle = TEMA.plantasLejanas;
  for (let x = -offsetPlanta - 40; x < MUNDO.ancho + pasoPlanta; x += pasoPlanta) {
    // Hoja izquierda
    ctx.beginPath();
    ctx.moveTo(x + 40, sueloY);
    ctx.quadraticCurveTo(x + 6, sueloY - 52, x + 28, sueloY - 92);
    ctx.quadraticCurveTo(x + 56, sueloY - 56, x + 48, sueloY);
    ctx.closePath();
    ctx.fill();

    // Hoja derecha
    ctx.beginPath();
    ctx.moveTo(x + 48, sueloY);
    ctx.quadraticCurveTo(x + 64, sueloY - 46, x + 88, sueloY - 72);
    ctx.quadraticCurveTo(x + 90, sueloY - 34, x + 56, sueloY);
    ctx.closePath();
    ctx.fill();

    // Arbusto bajo
    ctx.beginPath();
    ctx.arc(x + 125, sueloY, 26, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();

  // Suelo del bancal botánico
  ctx.fillStyle = '#E8DEC8';
  ctx.fillRect(0, sueloY, MUNDO.ancho, MUNDO.sueloOffset);

  // Línea del suelo (y = 0)
  ctx.fillStyle = TEMA.vidrioBorde;
  ctx.fillRect(0, sueloY, MUNDO.ancho, 3.5);

  // Detalles del suelo que se desplazan a velocidad real (piedritas, hojitas y gotas)
  const pasoDetalle = 95;
  const offsetDetalle = distancia % pasoDetalle;
  ctx.save();
  for (let x = -offsetDetalle; x < MUNDO.ancho + pasoDetalle; x += pasoDetalle) {
    // Pequeña línea de textura de tierra
    ctx.fillStyle = '#D5C7AC';
    ctx.fillRect(x + 14, sueloY + 14, 18, 3);
    ctx.fillRect(x + 58, sueloY + 26, 12, 3);

    // Gota de riego / brote diminuto en el borde
    ctx.fillStyle = TEMA.vidrio;
    ctx.beginPath();
    ctx.arc(x + 44, sueloY + 18, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function dibujarBrote(
  ctx: CanvasRenderingContext2D,
  yMundo: number,
  agachado: boolean,
  distancia: number,
  fase: string,
): void {
  const x = MUNDO.jugadorX;
  const w = MUNDO.jugadorAncho; // 44 u
  const sueloY = mundoACanvasY(0);
  const piesY = mundoACanvasY(yMundo);

  // Sombra suave en el suelo (se achica al saltar)
  const factorSombra = Math.max(0.35, 1 - yMundo / 200);
  ctx.save();
  ctx.fillStyle = TEMA.sombraSuave;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, sueloY + 3, 18 * factorSombra, 4 * factorSombra, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Movimiento de pies al correr en el suelo
  const ciclo = Math.sin(distancia * 0.14);
  const enAire = yMundo > 0.5;
  const pieIzqDy = enAire ? 0 : Math.max(0, ciclo * 3);
  const pieDerDy = enAire ? 0 : Math.max(0, -ciclo * 3);

  if (agachado) {
    // Caja agachado: x ∈ [80, 124], y ∈ [y, y + 30]
    const topMacetaY = piesY - 22;

    // Pies apoyados
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.fillRect(x + 11, piesY - 3, 7, 3);
    ctx.fillRect(x + 26, piesY - 3, 7, 3);

    // Maceta baja terracota
    ctx.fillStyle = TEMA.acentoSecundario;
    ctx.strokeStyle = TEMA.textoPrincipal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 7, topMacetaY + 5);
    ctx.lineTo(x + 37, topMacetaY + 5);
    ctx.lineTo(x + 33, piesY - 2);
    ctx.lineTo(x + 11, piesY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Labio superior de maceta
    ctx.fillStyle = TEMA.terracotaClaro;
    ctx.fillRect(x + 5, topMacetaY, 34, 6);
    ctx.strokeRect(x + 5, topMacetaY, 34, 6);

    // Ojos de punto mirando adelante
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.beginPath();
    ctx.arc(x + 21, topMacetaY + 12, 2, 0, Math.PI * 2);
    ctx.arc(x + 29, topMacetaY + 12, 2, 0, Math.PI * 2);
    ctx.fill();

    // Hojas plegadas horizontalmente sobre el borde (y + 20 a y + 30)
    ctx.fillStyle = TEMA.acentoPrimario;
    ctx.beginPath();
    ctx.moveTo(x + 22, topMacetaY);
    ctx.quadraticCurveTo(x + 10, topMacetaY - 10, x + 2, topMacetaY - 2);
    ctx.quadraticCurveTo(x + 12, topMacetaY + 2, x + 22, topMacetaY);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = TEMA.hoja;
    ctx.beginPath();
    ctx.moveTo(x + 22, topMacetaY);
    ctx.quadraticCurveTo(x + 34, topMacetaY - 10, x + 42, topMacetaY - 2);
    ctx.quadraticCurveTo(x + 32, topMacetaY + 2, x + 22, topMacetaY);
    ctx.fill();
    ctx.stroke();
  } else {
    // Caja de pie: x ∈ [80, 124], y ∈ [y, y + 60]
    const topMacetaY = piesY - 34;
    const baseMacetaY = piesY - 4;

    // Pies animados
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.fillRect(x + 12, piesY - 4 - pieIzqDy, 7, 4);
    ctx.fillRect(x + 25, piesY - 4 - pieDerDy, 7, 4);

    // Tallo vertical (y + 34 a y + 52)
    ctx.strokeStyle = TEMA.acentoPrimario;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x + 22, topMacetaY);
    ctx.lineTo(x + 22, piesY - 50);
    ctx.stroke();

    // Hoja izquierda (dentro de [80, 124] × [y, y + 60])
    ctx.fillStyle = TEMA.acentoPrimario;
    ctx.strokeStyle = TEMA.textoPrincipal;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + 22, piesY - 44);
    ctx.quadraticCurveTo(x + 9, piesY - 61, x + 4, piesY - 50);
    ctx.quadraticCurveTo(x + 11, piesY - 40, x + 22, piesY - 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hoja derecha
    ctx.fillStyle = TEMA.hoja;
    ctx.beginPath();
    ctx.moveTo(x + 22, piesY - 46);
    ctx.quadraticCurveTo(x + 35, piesY - 62, x + 40, piesY - 51);
    ctx.quadraticCurveTo(x + 33, piesY - 41, x + 22, piesY - 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cuerpo de maceta de barro
    ctx.fillStyle = TEMA.acentoSecundario;
    ctx.strokeStyle = TEMA.textoPrincipal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, topMacetaY + 7);
    ctx.lineTo(x + 36, topMacetaY + 7);
    ctx.lineTo(x + 32, baseMacetaY);
    ctx.lineTo(x + 12, baseMacetaY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brillo suave lateral de la maceta
    ctx.fillStyle = 'rgba(255, 253, 247, 0.22)';
    ctx.fillRect(x + 12, topMacetaY + 10, 4, 16);

    // Labio superior de la maceta
    ctx.fillStyle = TEMA.terracotaClaro;
    ctx.fillRect(x + 6, topMacetaY, 32, 7);
    ctx.strokeRect(x + 6, topMacetaY, 32, 7);

    // Ojos de punto y expresión
    ctx.fillStyle = TEMA.textoPrincipal;
    if (fase === 'fin') {
      // Ojos sorprendidos (x suave) al chocar
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 19, topMacetaY + 14);
      ctx.lineTo(x + 23, topMacetaY + 18);
      ctx.moveTo(x + 23, topMacetaY + 14);
      ctx.lineTo(x + 19, topMacetaY + 18);
      ctx.moveTo(x + 27, topMacetaY + 14);
      ctx.lineTo(x + 31, topMacetaY + 18);
      ctx.moveTo(x + 31, topMacetaY + 14);
      ctx.lineTo(x + 27, topMacetaY + 18);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x + 21, topMacetaY + 16, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 29, topMacetaY + 16, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Sonrisa amable
      ctx.strokeStyle = TEMA.textoPrincipal;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + 25, topMacetaY + 19, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function dibujarObstaculo(
  ctx: CanvasRenderingContext2D,
  o: Obstaculo,
  tMs: number,
): void {
  if (o.tipo === 'aire') {
    dibujarAbejorro(ctx, o, tMs);
    return;
  }
  if (o.ancho >= 55) {
    dibujarRegadera(ctx, o);
    return;
  }
  dibujarMacetasApiladas(ctx, o);
}

function dibujarMacetasApiladas(ctx: CanvasRenderingContext2D, o: Obstaculo): void {
  const baseY = mundoACanvasY(o.base);
  const topY = mundoACanvasY(o.base + o.alto);
  const x = o.x;
  const w = o.ancho;
  const h = o.alto;

  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineJoin = 'round';

  // Maceta inferior
  const hInferior = Math.round(h * 0.56);
  const yMid = baseY - hInferior;

  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(x + 2, yMid + 6);
  ctx.lineTo(x + w - 2, yMid + 6);
  ctx.lineTo(x + w - 5, baseY);
  ctx.lineTo(x + 5, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Labio inferior
  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(x, yMid, w, 6);
  ctx.strokeRect(x, yMid, w, 6);

  // Maceta superior (ligeramente más estrecha, dentro de la caja)
  const margenSup = Math.max(3, Math.round(w * 0.12));
  const xSup = x + margenSup;
  const wSup = w - margenSup * 2;
  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.beginPath();
  ctx.moveTo(xSup + 1, topY + 6);
  ctx.lineTo(xSup + wSup - 1, topY + 6);
  ctx.lineTo(xSup + wSup - 3, yMid);
  ctx.lineTo(xSup + 3, yMid);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Labio superior
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.fillRect(xSup, topY, wSup, 6);
  ctx.strokeRect(xSup, topY, wSup, 6);

  // Etiqueta de jardín crema pequeña sobre la maceta
  if (w >= 36) {
    ctx.fillStyle = TEMA.superficie;
    ctx.fillRect(x + w * 0.34, yMid + 10, w * 0.32, 9);
    ctx.strokeRect(x + w * 0.34, yMid + 10, w * 0.32, 9);
  }

  ctx.restore();
}

function dibujarRegadera(ctx: CanvasRenderingContext2D, o: Obstaculo): void {
  const baseY = mundoACanvasY(o.base);
  const topY = mundoACanvasY(o.base + o.alto);
  const x = o.x;
  const w = o.ancho; // 60 u
  const h = o.alto; // 56 u

  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Cuerpo principal de la regadera
  const cuerpoX = x + 18;
  const cuerpoW = w - 26;
  const cuerpoTopY = topY + 14;
  ctx.fillStyle = TEMA.menta;
  ctx.beginPath();
  ctx.roundRect(cuerpoX, cuerpoTopY, cuerpoW, baseY - cuerpoTopY, 6);
  ctx.fill();
  ctx.stroke();

  // Banda decorativa superior
  ctx.fillStyle = TEMA.vidrio;
  ctx.fillRect(cuerpoX + 2, cuerpoTopY + 4, cuerpoW - 4, 8);

  // Asa superior/trasera (dentro de [o.x, o.x + w] × [0, h])
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cuerpoX + 8, cuerpoTopY);
  ctx.quadraticCurveTo(cuerpoX + cuerpoW * 0.72, topY + 1, cuerpoX + cuerpoW + 5, cuerpoTopY + 16);
  ctx.quadraticCurveTo(cuerpoX + cuerpoW + 7, baseY - 8, cuerpoX + cuerpoW, baseY - 10);
  ctx.stroke();

  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Caño y alcachofa apuntando a la izquierda (frente del corredor)
  ctx.fillStyle = TEMA.vidrioBorde;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cuerpoX, baseY - 12);
  ctx.lineTo(x + 6, topY + 16);
  ctx.lineTo(x + 11, topY + 12);
  ctx.lineTo(cuerpoX, baseY - 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Alcachofa de riego
  ctx.fillStyle = TEMA.polen;
  ctx.beginPath();
  ctx.ellipse(x + 5, topY + 13, 4.5, 8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Línea de base
  ctx.fillStyle = TEMA.vidrioBorde;
  ctx.fillRect(cuerpoX + 4, baseY - 4, cuerpoW - 8, 4);

  // Evitar variable no usada si cambia h
  void h;
  ctx.restore();
}

function dibujarAbejorro(
  ctx: CanvasRenderingContext2D,
  o: Obstaculo,
  tMs: number,
): void {
  const baseY = mundoACanvasY(o.base);
  const topY = mundoACanvasY(o.base + o.alto);
  const cx = o.x + o.ancho / 2;
  const cy = (baseY + topY) / 2;
  const rx = o.ancho / 2 - 2; // 21 u
  const ry = o.alto / 2 - 2; // 10 u
  const aleteo = Math.sin(tMs * 0.032) * 2.5;

  ctx.save();
  ctx.lineWidth = 1.8;

  // Alitas traslúcidas (sobresalen como máximo 3 u por arriba)
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.beginPath();
  ctx.ellipse(cx - 3, topY + 1 + aleteo, 8, 5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx + 7, topY + 1 - aleteo, 7, 4.5, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cuerpo amarillo polen
  ctx.fillStyle = TEMA.polen;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Franjas oscuras recortadas al cuerpo
  ctx.save();
  ctx.clip();
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillRect(cx - 5, topY - 2, 4.5, o.alto + 4);
  ctx.fillRect(cx + 4, topY - 2, 4.5, o.alto + 4);
  ctx.fillRect(cx + 13, topY - 2, 4, o.alto + 4);
  ctx.restore();

  // Contorno del cuerpo
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Ojo mirando a la izquierda (dirección de vuelo)
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.beginPath();
  ctx.arc(cx - rx + 7, cy - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
