import type { Consola } from './consola';
import type { AcroPop } from './juegos/acropop';
import type { CalleBravo } from './juegos/callebravo';
import type { Canicazo } from './juegos/canicazo';
import { cartuchos, modos, nombres } from './core';
import { Pixel } from './pixel';

const brote = [
  '0000000001100000','0001100011110000','0011110111100000','0111111111000000',
  '0011111100000000','0000111100000000','0000011000000000','0000011000000000',
  '0003333333330000','0032222222223000','0032222222223000','0032322232223000',
  '0032222222223000','0003222222230000','0003222222230000','0003222222230000',
  '0333222222233300','0300322222300300','0000322222300000','0000333333300000',
  '0000030003000000','0000030003000000','0000330033000000','0000330033000000',
];
const pasos = [
  ['0000030003000000','0000030003000000','0000330033000000','0000330033000000'],
  ['0000300030000000','0000300003000000','0003300000330000','0003300000330000'],
];
const cartel = ['CALLE', 'BRAVO', 'ACRO-', 'POP', 'CANI-', 'CAZO'];
const tintas = [5, 12, 4];
const titulos = ['MERCADO DE ESQUEJES', 'CANCHA DE MACETAS', 'AZOTEAS DE SEMILLEROS'];
const coloresGlobo = { rojo: 6, azul: 14, amarillo: 9 };

export class Dibujo {
  private p: Pixel;
  constructor(ctx: CanvasRenderingContext2D) { this.p = new Pixel(ctx); }
  private fondo() {
    const p = this.p;
    p.rect(0, 0, 320, 240, 0);
    p.rect(0, 0, 320, 106, 7);
    for (let x = 12; x < 320; x += 58) {
      p.rect(x, 0, 2, 100, 8);
      p.linea(x, 2, x + 24, 30, 8);
      p.rect(x + 4, 43, 16, 2, 0);
    }
    p.rect(0, 105, 320, 5, 8);
    p.rect(0, 110, 320, 2, 1);
    for (let x = 11; x < 320; x += 29) {
      p.rect(x, 222, 14, 2, 7);
      p.rect(x + 3, 225, 19, 2, 1);
    }
  }
  private banda(a: string, b: string, y = 182) {
    const p = this.p;
    p.rect(9, y + 3, 304, 34, 8);
    p.rect(8, y, 304, 34, 2);
    p.rect(11, y + 3, 298, 28, 1);
    p.texto(a, 160, y + 8, 2, 1, true);
    p.texto(b, 160, y + 19, 4, 1, true);
  }
  private brote(x: number, y: number, cuerpo: number, hoja: number, cuadro = 0, espejo = false, ataque = false, variante = false) {
    let filas = brote.slice();
    if (cuadro === 1) filas.splice(20, 4, ...pasos[1]);
    if (variante) filas.splice(0, 5, '0000001110000000','0000011111000000','0000111111100000','0000011111000000','0000001110000000');
    if (ataque) filas.splice(14, 4, '0003222222230333','0003222222233323','0033222222233333','0030322222300000');
    if (cuadro === 3) filas = filas.slice(0, 4).map(() => '0000000000000000').concat(filas.slice(4));
    this.p.sprite(filas, Math.round(x) - 8, Math.round(y) - 24, [hoja, cuerpo, 2], espejo);
  }
  private cartucho(i: number, x: number, y: number, elegido: boolean) {
    const p = this.p, tinta = tintas[i];
    p.rect(x + 3, y + 6, 78, 85, 8);
    p.rect(x, y + 4, 78, 82, 2);
    p.rect(x + 4, y, 70, 8, 2);
    p.rect(x + 3, y + 5, 72, 76, tinta);
    p.rect(x + 8, y + 10, 62, 56, elegido ? 1 : 0);
    p.rect(x + 10, y + 12, 58, 23, 7);
    if (i === 0) {
      p.rect(x + 24, y + 22, 30, 11, 3);
      for (let dx = 0; dx < 28; dx += 7) p.rect(x + 25 + dx, y + 16, 7, 9, dx % 2 ? 1 : 6);
    } else if (i === 1) {
      p.linea(x + 40, y + 27, x + 36, y + 33, 2);
      p.disco(x + 40, y + 21, 7, 6, 8);
      p.rect(x + 37, y + 17, 2, 4, 1);
    } else {
      p.disco(x + 39, y + 23, 14, 1, 9);
      p.disco(x + 39, y + 23, 11, 7, 7);
      p.disco(x + 34, y + 24, 3, 14);
      p.disco(x + 45, y + 20, 3, 5);
    }
    p.texto(cartel[i * 2], x + 39, y + 39, 2, 1, true);
    p.texto(cartel[i * 2 + 1], x + 39, y + 49, 2, 1, true);
    for (let k = 0; k < 8; k++) p.rect(x + 17 + k * 6, y + 72, 3, 6, elegido ? 9 : 2);
  }
  private menu(c: Consola) {
    this.fondo();
    const p = this.p;
    switch (c.pantalla) {
      case 'arranque':
        p.rect(31, 46, 258, 119, 2);
        p.rect(35, 50, 250, 111, 1);
        this.brote(160, 84, 5, 4);
        p.texto('LAS MAQUINITAS', 160, 96, 2, 2, true);
        p.texto('DEL BARRIO', 160, 118, 4, 2, true);
        p.texto('SISTEMA 08', 160, 145, 2, 1, true);
        p.texto('PULSA UN BOTON', 160, 196, 2, 1, true);
        break;
      case 'selector':
        p.texto('ELIGE UN CARTUCHO', 160, 23, 2, 2, true);
        for (let i = 0; i < cartuchos.length; i++) {
          const activo = c.seleccion === i;
          const y = activo ? c.insercion && !c.reducirMovimiento ? 65 + Math.floor((30 - c.insercion) * 1.05) : 65 : 78;
          this.cartucho(i, 26 + 95 * i, y, activo);
          if (activo && !c.insercion) p.texto('▲', 65 + 95 * i, 159, 4, 1, true);
        }
        this.banda(c.insercion ? 'INSERTANDO CARTUCHO' : nombres[c.cartuchoElegido], '◀ ▶ ELEGIR / A INSERTAR', 192);
        break;
      case 'modo':
        p.texto(nombres[c.cartuchoElegido], 160, 26, 2, 2, true);
        this.cartucho(c.seleccion, 34, 66, true);
        p.texto('ELIGE MODO', 202, 58, 2, 1, true);
        for (const [i, m] of modos.entries()) {
          const y = 73 + 29 * i, disponible = c.modosDisponibles.includes(m), seleccionado = m === c.modo;
          p.rect(132, y, 144, 24, seleccionado ? 4 : disponible ? 1 : 7);
          p.texto(seleccionado ? `▶ ${m}` : m, 144, y + 8, seleccionado ? 1 : disponible ? 2 : 3);
          if (!disponible) p.texto('TECLADO', 224, y + 8, 2);
        }
        this.banda('▲ ▼ MODO / A CONFIRMAR', 'B VOLVER', 187);
        break;
      case 'reto':
        p.texto('RETO DEL BARRIO', 160, 26, 2, 2, true);
        p.rect(20, 62, 280, 105, 2);
        p.rect(24, 66, 272, 97, 1);
        p.texto(nombres[c.cartuchoElegido], 160, 79, 2, 1, true);
        p.texto(c.reto?.codigo ?? 'CREA O CARGA UN RETO', 160, 103, 4, c.reto ? 2 : 1, true);
        p.texto(c.reto ? 'A PARA JUGAR' : 'USA EL PANEL DE CODIGOS', 160, 134, 2, 1, true);
        this.banda(c.reto?.oficial === false ? 'PRACTICA / 60 SEGUNDOS' : '1 JUGADOR / 60 SEGUNDOS',
          c.reto?.enlace === null ? 'COMPARTE EL CODIGO' : 'B VOLVER', 187);
        break;
      case 'resultados':
        p.texto(nombres[c.cartuchoElegido], 160, 26, 2, 2, true);
        p.rect(26, 60, 268, 121, 2);
        p.rect(30, 64, 260, 113, 1);
        p.texto('RESULTADOS', 160, 74, 4, 2, true);
        c.resultado.forEach((s, i) => p.texto(s, 160, 99 + i * 11, s === 'NUEVO RECORD' ? 6 : 2, 1, true));
        this.banda('A REPETIR', 'B VOLVER AL SELECTOR', 192);
        break;
    }
  }
  private calleFondo(tramo: number, dx: number, dy: number) {
    const p = this.p;
    p.rect(dx, dy, 320, 240, tramo === 3 ? 14 : 7);
    p.disco(dx + 248, dy + 63, 14, 9);
    for (let x = 0; x < 320; x += 53) {
      const a = dx + x, techo = dy + 98 + x % 17;
      p.rect(a, techo, 48, 75, tramo === 3 ? 8 : 0);
      p.rect(a, techo, 48, 4, 3);
      p.rect(a + 8, techo + 13, 13, 18, 8);
      p.rect(a + 10, techo + 15, 9, 8, 1);
      if (tramo === 1) {
        for (let k = 0; k < 7; k++) p.rect(a + 3 + k * 6, techo + 29, 6, 9, k % 2 ? 1 : 6);
        p.rect(a + 4, techo + 56, 38, 7, 5);
      } else if (tramo === 2) {
        p.rect(a + 6, techo + 35, 38, 23, 7);
        p.rect(a + 6, techo + 34, 38, 2, 4);
        for (let j = 0; j < 5; j++) p.linea(a + 8 + 7 * j, techo + 36, a + 8 + 7 * j, techo + 55, 8);
      } else {
        p.rect(a + 24, techo - 6, 20, 10, 5);
        p.rect(a + 28, techo - 16, 11, 10, 4);
      }
    }
    p.rect(dx, dy + 171, 320, 69, tramo === 2 ? 8 : 10);
    p.rect(dx, dy + 174, 320, 2, 1);
    p.rect(dx, dy + 216, 320, 2, 5);
    for (let x = 0; x < 320; x += 26) {
      p.linea(dx + x, dy + 218, dx + x + 7, dy + 239, 5);
      p.rect(dx + x + 2, dy + 190 + x % 9, 7, 1, 0);
    }
  }
  private calle(j: CalleBravo, c: Consola, dx: number, dy: number) {
    const s = j.estado(), p = this.p, scroll = c.reducirMovimiento ? 0 : j.desplazado * 320 / 60;
    this.calleFondo(s.tramo, dx - scroll, dy);
    if (scroll) this.calleFondo(s.tramo % 3 + 1, dx + 320 - scroll, dy);
    const xoff = dx - scroll;
    for (const n of s.enemigos) {
      p.disco(n.x + xoff, n.y + dy, 8, 5, 2);
      this.brote(n.x + xoff, n.y + dy, n.tipo === 'jefe' ? 12 : n.tipo === 'bruto' ? 13 : 11,
        n.avisando && Math.floor(c.tick / 6) % 2 === 0 ? 1 : n.tipo === 'rapido' ? 15 : 3,
        Math.floor(c.tick / 8 + n.id) % 2, n.x > 160, n.avisando, n.tipo === 'jefe');
      if (n.avisando) p.texto('!', n.x + xoff, n.y + dy - 34, 6, 1, true);
    }
    const actores = j.actores();
    s.jugadores.forEach((a, i) => {
      const { cara, caida } = actores[i];
      if (!a.corazones && !caida) return;
      if (a.invulnerable && Math.floor(c.tick / 6) % 2) return;
      p.disco(a.x + xoff, 205 + dy, 8, 5, 2);
      this.brote(a.x + xoff, a.y + dy, i ? 14 : 5, i ? 9 : 4, a.cuadro, cara < 0,
        a.accion === 'puno' || a.accion === 'patada', i === 1);
      if (a.accion === 'patada') p.rect(a.x + xoff + cara * 7 - 2, a.y + dy - 5, 5, 3, 2);
    });
    for (const q of s.churros) {
      p.rect(q.x + xoff - 5, q.y + dy - 4, 10, 4, 5);
      p.rect(q.x + xoff - 3, q.y + dy - 5, 6, 2, 9);
    }
    this.efectos(c, dx, dy);
    this.hud('CALLE BRAVO', `TRAMO ${s.tramo} / ${s.bajasTramo}/8`, c);
    s.jugadores.forEach((a, i) => {
      const x = 8 + i * 150;
      p.texto(`J${a.n} ${a.puntaje}`, x, 19, 1);
      this.medidor(x + 64, 19, 46, a.corazones, 5, 11);
    });
    p.rect(5, 223, 145, 13, 2);
    p.texto(titulos[s.tramo - 1], 9, 226, 1);
    if (s.fase === 'desplazando' || s.bajasTramo >= 8) this.aviso('SIGUE ▶', 63);
  }
  private acro(j: AcroPop, c: Consola) {
    const s = j.estado(), p = this.p;
    p.rect(0, 0, 320, 240, 2);
    for (let x = 4; x < 320; x += 19) {
      p.rect(x, 34 + (x * 17 % 79), x % 3 ? 1 : 2, 1, x % 2 ? 8 : 9);
      p.linea(x, 39 + x % 10, x + 19, 39 + (x + 19) % 10, 3);
      p.rect(x + 2, 40 + x % 10, 2, 3, 9);
    }
    for (let i = 0; i < 12; i++) {
      const x = i * 29;
      const y = 232 - (i % 3) * 3;
      p.rect(x, y, 17, 18, 3);
      p.rect(x + 4, y - 4, 9, 5, 8);
      p.rect(x + 7, y - 7, 2, 5, 7);
    }
    for (const n of s.nubes) {
      p.rect(n.x - 12, n.y - 2, 24, 5, 7);
      p.rect(n.x - 9, n.y - 4, 19, 9, 7);
      p.rect(n.x - 5, n.y - 5, 10, 3, 1);
    }
    for (const g of s.globos) {
      const color = coloresGlobo[g.color];
      p.rect(g.x - 3, g.y - 6, 6, 10, color);
      p.rect(g.x - 5, g.y - 4, 10, 6, color);
      p.rect(g.x - 1, g.y + 4, 2, 2, color);
      p.rect(g.x - 2, g.y - 3, 1, 3, 1);
      if (g.pesado) p.rect(g.x - (g.impactos ? 3 : 5), g.y + (g.impactos ? 2 : 0), g.impactos ? 6 : 10, 1, 2);
    }
    const l = s.lona, a = s.acrobata;
    this.brote(l.x - l.ancho / 2 + 2, 239, 13, 7, Math.floor(c.tick / 6) % 2, false, false, true);
    this.brote(l.x + l.ancho / 2 - 2, 239, 14, 7, Math.floor(c.tick / 6) % 2, true, false, true);
    p.rect(l.x - l.ancho / 2, 216, l.ancho, 4, 9);
    p.rect(l.x - l.ancho / 2 + 4, 220, l.ancho - 8, 3, 5);
    this.brote(a.x, a.y, s.turno === 1 ? 5 : 14, s.turno === 1 ? 7 : 9,
      !a.enLona && a.vy < -375 ? 3 : 0, a.vx < 0, false, s.turno === 2);
    this.efectos(c, 0, 0);
    this.hud('ACRO-POP', `OLEADA ${s.oleada} ${s.reventados}/${s.cuota}`, c);
    p.texto(`J1 ${s.puntaje[0]} V${s.vidas[0]}`, 8, 19, s.turno === 1 ? 9 : 1);
    if (c.modo === '2J') p.texto(`J2 ${s.puntaje[1]} V${s.vidas[1]}`, 106, 19, s.turno === 2 ? 9 : 1);
    p.texto(`×${s.racha}`, 207, 19, 9);
    this.medidor(228, 19, 84, s.publico, 10, 15);
    if (s.fase === 'esperando') this.aviso(`J${s.turno} / A LANZA`, 163);
    if (s.fase === 'oleada') this.aviso('OLEADA COMPLETA', 110);
  }
  private canicas(j: Canicazo, c: Consola) {
    const s = j.estado(), p = this.p;
    p.rect(0, 0, 320, 240, 0);
    for (let i = 0; i < 58; i++) {
      const x = (i * 71 + 35) % 314, y = 30 + ((i * i * 17 + i * 43) % 202);
      p.rect(x, y, i % 4 + 1, 1, i % 2 ? 7 : 8);
    }
    p.rect(7, 32, 2, 202, 8);
    p.rect(311, 32, 2, 202, 8);
    p.rect(7, 232, 306, 2, 8);
    const cir = s.circulo;
    p.disco(cir.x, cir.y, cir.r, 1);
    p.disco(cir.x, cir.y, cir.r - 2, 7);
    for (let i = 0; i < 26; i++) {
      const a = i * Math.PI / 13;
      p.rect(cir.x + Math.cos(a) * 78, cir.y + Math.sin(a) * 78, 2, 1, 1);
    }
    p.linea(20, 222, 300, 222, 4, true);
    for (const t of s.tapitas) {
      p.disco(t.x, t.y, t.r, 2);
      p.disco(t.x, t.y, t.r - 1, 5);
      p.rect(t.x - 2, t.y, 5, 1, 0);
    }
    const tintasCanica = [14, 12, 6, 15, 13];
    const pintar = (x: number, y: number, r: number, color: number, rueda: boolean) => {
      p.disco(x, y + 2, r + 1, 8, 2);
      p.disco(x, y, r, 2);
      p.disco(x, y, r - 1, color);
      p.rect(x + (rueda ? Math.floor(c.tick / 3) % 4 - 2 : -2), y - 2, 2, 2, 1);
    };
    for (const g of s.canicas) pintar(g.x, g.y, g.r, g.dorada ? 9 : tintasCanica[g.id % 5], g.vx !== 0 || g.vy !== 0);
    const a = s.tirita;
    if (s.fase === 'apuntando' || s.fase === 'cargando') {
      const rad = s.angulo * Math.PI / 180;
      p.linea(a.x, a.y, a.x + Math.cos(rad) * 24, a.y + Math.sin(rad) * 24, 2, true);
    }
    pintar(a.x, a.y, a.r, 4, a.vx !== 0 || a.vy !== 0);
    this.efectos(c, 0, 0);
    this.hud('CANICAZO', `RONDA ${s.ronda}`, c);
    p.texto(`J1 ${s.puntaje[0]} T${s.tiros[0]}`, 8, 19, s.turno === 1 ? 9 : 1);
    if (c.modo === '2J') p.texto(`J2 ${s.puntaje[1]} T${s.tiros[1]}`, 110, 19, s.turno === 2 ? 9 : 1);
    p.texto('FUERZA', 212, 19, 1);
    this.medidor(252, 19, 60, s.fuerza, 1, 9);
    if (j.aviso) this.aviso('TE QUEDASTE', 188);
    if (s.fase === 'ronda') this.aviso('CIRCULO LIMPIO', 105);
  }
  private hud(a: string, b: string, c: Consola) {
    const p = this.p;
    p.rect(0, 0, 320, 30, 2);
    p.rect(0, 29, 320, 1, 8);
    p.texto(a, 8, 6, 1);
    p.texto(b, 115, 6, 7);
    if (c.reto) p.texto(`${Math.ceil((3600 - c.reto.tickReto) / 60)} S`, 282, 6, 9);
  }
  private medidor(x: number, y: number, w: number, v: number, max: number, color: number) {
    const p = this.p;
    p.rect(x, y, w, 7, 3);
    for (let i = 0; i < Math.ceil(max); i++) {
      const a = Math.floor(i * w / max), b = Math.floor((i + 1) * w / max);
      p.rect(x + a + 1, y + 1, Math.floor((b - a - 2) * Math.max(0, Math.min(1, v - i))), 5, color);
    }
  }
  private aviso(s: string, y: number) {
    const p = this.p, w = s.length * 6 + 16, x = (320 - w) / 2;
    p.rect(x, y, w, 17, 2);
    p.rect(x + 1, y + 1, w - 2, 15, 0);
    p.texto(s, 160, y + 5, 2, 1, true);
  }
  private efectos(c: Consola, dx: number, dy: number) {
    for (const e of c.marcas) {
      const resto = e.vence - c.tick;
      if (resto <= 0) continue;
      const r = c.reducirMovimiento ? 6 : 2 + Math.floor((15 - resto) * .65);
      const color = e.tipo === 'dano' || e.tipo === 'escape' ? 11 : e.tipo === 'cura' ? 15 : 9;
      const x = e.x + dx, y = e.y + dy;
      for (const dir of [-1, 1]) {
        this.p.rect(x + dir * r, y - r, 2, 2, color);
        this.p.rect(x + dir * (r + 2), y + r - 2, 2, 2, color);
      }
      if (e.tipo === 'bono' || e.tipo === 'cura') this.p.texto('+', x, y - r - 7, color, 1, true);
    }
  }
  pintar(c: Consola) {
    const j = c.juego;
    if (!j || c.pantalla !== 'juego') { this.menu(c); return; }
    this.p.rect(0, 0, 320, 240, 3);
    const impacta = !c.reducirMovimiento && c.temblor > c.tick;
    if (j.cartucho === 'callebravo') this.calle(j, c, impacta ? (c.tick % 2 ? 2 : -2) : 0, impacta ? c.tick % 3 - 1 : 0);
    else if (j.cartucho === 'acropop') this.acro(j, c);
    else this.canicas(j, c);
    if (j.fase === 'preparados') this.banda('PREPARADOS', nombres[j.cartucho], 91);
    if (j.fase === 'pausa') this.banda('PAUSA', 'START PARA SEGUIR', 91);
  }
}
