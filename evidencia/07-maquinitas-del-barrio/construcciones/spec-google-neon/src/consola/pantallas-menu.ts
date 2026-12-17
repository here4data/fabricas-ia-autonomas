import type {
  EstadoReto,
  IdCartucho,
  RecordsCartuchos,
  ResultadoPartida,
} from '../nucleo/tipos';
import { LISTA_CARTUCHOS, NOMBRES_CARTUCHO } from '../nucleo/tipos';
import { COL } from '../nucleo/paleta';
import type { LienzoIndexado } from '../motor/lienzo';
import { dibujarTextoCentrado } from '../motor/fuente';

export function dibujarArranque(lienzo: LienzoIndexado, tickArranque: number): void {
  lienzo.limpiar(COL.NOCHE);
  lienzo.rect(16, 16, 288, 208, COL.PIZARRA);
  lienzo.rectBorde(16, 16, 288, 208, COL.OCRE);
  lienzo.rectBorde(20, 20, 280, 200, COL.AMARILLO);

  // Franja decorativa de 8 bits
  const coloresBanda = [COL.ROJO, COL.OCRE, COL.AMARILLO, COL.VERDE, COL.CELESTE, COL.VIOLETA];
  for (let i = 0; i < coloresBanda.length; i++) {
    lienzo.rect(36 + i * 41, 44, 38, 6, coloresBanda[i]);
  }

  dibujarTextoCentrado(lienzo, 'LAS MAQUINITAS', 160, 82, COL.TIZA, 2, COL.NOCHE);
  dibujarTextoCentrado(lienzo, 'DEL BARRIO', 160, 106, COL.AMARILLO, 2, COL.NOCHE);

  const progreso = Math.min(1, tickArranque / 80);
  lienzo.rect(70, 154, 180, 10, COL.NOCHE);
  lienzo.rectBorde(70, 154, 180, 10, COL.TIZA);
  lienzo.rect(72, 156, Math.round(176 * progreso), 6, COL.MENTA);

  dibujarTextoCentrado(lienzo, 'CONSOLA 8 BITS · 3 EN 1', 160, 182, COL.GRIS, 1);
  dibujarTextoCentrado(lienzo, 'PULSA CUALQUIER BOTON', 160, 198, COL.CELESTE, 1);
}

export function dibujarSelectorCartuchos(
  lienzo: LienzoIndexado,
  seleccion: 0 | 1 | 2,
  records: RecordsCartuchos,
  ticksInsercion: number,
  tickGlobal: number
): void {
  lienzo.limpiar(COL.NOCHE);
  lienzo.rect(0, 0, 320, 28, COL.PIZARRA);
  lienzo.rect(0, 28, 320, 2, COL.OCRE);
  dibujarTextoCentrado(lienzo, 'ELIGE TU CARTUCHO', 160, 10, COL.AMARILLO, 1);

  const coloresCartucho = [COL.AZUL, COL.ROJO, COL.VERDE];
  const subtitulos = ['PELEA', 'GLOBOS', 'CANICAS'];

  for (let i = 0; i < 3; i++) {
    const id = LISTA_CARTUCHOS[i];
    const activo = i === seleccion;
    const x = 14 + i * 100;
    const bajar = activo && ticksInsercion > 0 ? Math.round(((30 - ticksInsercion) / 30) * 34) : 0;
    const y = (activo ? 46 : 56) + bajar;

    // Carcasa del cartucho
    lienzo.rect(x, y, 92, 114, activo ? COL.CEMENTO : COL.PIZARRA);
    lienzo.rectBorde(x, y, 92, 114, activo ? COL.AMARILLO : COL.GRIS);
    // Ranuras superiores del cartucho
    for (let r = 0; r < 3; r++) {
      lienzo.rect(x + 8, y + 6 + r * 4, 76, 2, COL.NOCHE);
    }

    // Etiqueta del cartucho
    lienzo.rect(x + 6, y + 22, 80, 68, coloresCartucho[i]);
    lienzo.rectBorde(x + 6, y + 22, 80, 68, COL.TIZA);
    dibujarTextoCentrado(lienzo, NOMBRES_CARTUCHO[id], x + 46, y + 34, COL.TIZA, 1, COL.NOCHE);
    dibujarTextoCentrado(lienzo, subtitulos[i], x + 46, y + 52, COL.AMARILLO, 1);

    // Mini ilustracion simbolica
    if (i === 0) {
      lienzo.rect(x + 30, y + 66, 12, 14, COL.OCRE);
      lienzo.rect(x + 48, y + 68, 12, 12, COL.ROJO);
    } else if (i === 1) {
      lienzo.circuloRelleno(x + 34, y + 72, 6, COL.AMARILLO);
      lienzo.circuloRelleno(x + 54, y + 70, 6, COL.CELESTE);
    } else {
      lienzo.circuloBorde(x + 46, y + 74, 10, COL.TIZA);
      lienzo.circuloRelleno(x + 43, y + 74, 3, COL.AMARILLO);
      lienzo.circuloRelleno(x + 50, y + 72, 3, COL.CELESTE);
    }

    dibujarTextoCentrado(lienzo, `REC:${records[id]}`, x + 46, y + 98, COL.TIZA, 1);
  }

  // Ranura inferior
  lienzo.rect(24, 196, 272, 12, COL.PIZARRA);
  lienzo.rectBorde(24, 196, 272, 12, COL.GRIS);

  if (ticksInsercion > 0) {
    dibujarTextoCentrado(lienzo, 'INSERTANDO CARTUCHO...', 160, 218, COL.MENTA, 1);
  } else {
    const parpadeo = Math.floor(tickGlobal / 20) % 2 === 0;
    dibujarTextoCentrado(
      lienzo,
      '< > ELEGIR   A INSERTAR',
      160,
      218,
      parpadeo ? COL.TIZA : COL.AMARILLO,
      1
    );
  }
}

export function dibujarSelectorModo(
  lienzo: LienzoIndexado,
  cartucho: IdCartucho,
  modosDisponibles: readonly string[],
  indiceModo: number,
  record: number,
  aviso2jTeclado: boolean
): void {
  lienzo.limpiar(COL.NOCHE);
  lienzo.rect(0, 0, 320, 34, COL.PIZARRA);
  lienzo.rect(0, 34, 320, 2, COL.AMARILLO);
  dibujarTextoCentrado(lienzo, NOMBRES_CARTUCHO[cartucho], 160, 12, COL.AMARILLO, 2, COL.NOCHE);

  dibujarTextoCentrado(lienzo, `RECORD: ${record}`, 160, 48, COL.CELESTE, 1);

  const todosModos = ['1J', '2J', 'RETO'];
  for (let i = 0; i < todosModos.length; i++) {
    const m = todosModos[i];
    const disponible = modosDisponibles.includes(m);
    const activo = modosDisponibles[indiceModo] === m;
    const y = 78 + i * 36;

    lienzo.rect(72, y, 176, 28, activo ? COL.VERDE : COL.PIZARRA);
    lienzo.rectBorde(72, y, 176, 28, activo ? COL.AMARILLO : COL.CEMENTO);

    const etiqueta =
      m === '1J' ? '1 JUGADOR' : m === '2J' ? '2 JUGADORES' : 'RETO 60 SEG';
    dibujarTextoCentrado(
      lienzo,
      activo ? `> ${etiqueta}` : etiqueta,
      160,
      y + 10,
      disponible ? COL.TIZA : COL.GRIS,
      1
    );
  }

  if (aviso2jTeclado) {
    dibujarTextoCentrado(lienzo, '2J SIMULTANEO: USA TECLADO', 160, 192, COL.CORAL, 1);
  }

  dibujarTextoCentrado(lienzo, 'A CONFIRMAR   B VOLVER', 160, 218, COL.TIZA, 1);
}

export function dibujarResultados(
  lienzo: LienzoIndexado,
  res: ResultadoPartida
): void {
  lienzo.limpiar(COL.NOCHE);
  lienzo.rect(20, 18, 280, 204, COL.PIZARRA);
  lienzo.rectBorde(20, 18, 280, 204, COL.AMARILLO);

  dibujarTextoCentrado(lienzo, 'FIN DE PARTIDA', 160, 32, COL.CORAL, 2, COL.NOCHE);
  dibujarTextoCentrado(lienzo, NOMBRES_CARTUCHO[res.cartucho], 160, 58, COL.CELESTE, 1);

  if (res.modo === '2J') {
    dibujarTextoCentrado(lienzo, `J1: ${res.puntajes[0]}`, 160, 84, COL.TIZA, 1);
    dibujarTextoCentrado(lienzo, `J2: ${res.puntajes[1]}`, 160, 102, COL.MENTA, 1);
    if (res.ganador) {
      dibujarTextoCentrado(lienzo, res.ganador, 160, 126, COL.AMARILLO, 2, COL.NOCHE);
    }
  } else {
    dibujarTextoCentrado(lienzo, `PUNTAJE: ${res.puntajes[0]}`, 160, 96, COL.TIZA, 2, COL.NOCHE);
  }

  dibujarTextoCentrado(lienzo, `RECORD: ${res.record}`, 160, 158, COL.CELESTE, 1);
  if (res.nuevoRecord) {
    dibujarTextoCentrado(lienzo, 'NUEVO RECORD!', 160, 174, COL.AMARILLO, 1);
  }

  dibujarTextoCentrado(lienzo, 'A REPETIR   B SELECTOR', 160, 200, COL.TIZA, 1);
}

export function dibujarPantallaReto(lienzo: LienzoIndexado, reto: EstadoReto): void {
  lienzo.limpiar(COL.NOCHE);
  lienzo.rect(12, 12, 296, 216, COL.PIZARRA);
  lienzo.rectBorde(12, 12, 296, 216, COL.CELESTE);

  dibujarTextoCentrado(lienzo, 'RETO 60 SEGUNDOS', 160, 26, COL.AMARILLO, 1);
  if (reto.cartucho) {
    dibujarTextoCentrado(lienzo, NOMBRES_CARTUCHO[reto.cartucho], 160, 44, COL.TIZA, 1);
  }

  if (reto.codigo) {
    dibujarTextoCentrado(lienzo, reto.codigo, 160, 74, COL.MENTA, 1);
  } else {
    dibujarTextoCentrado(lienzo, 'CREA O CARGA UN RETO', 160, 74, COL.GRIS, 1);
  }

  if (reto.fase === 'resultado') {
    dibujarTextoCentrado(lienzo, `PUNTAJE: ${reto.puntaje}`, 160, 106, COL.TIZA, 1);
    dibujarTextoCentrado(
      lienzo,
      reto.oficial ? 'INTENTO OFICIAL' : 'PRACTICA',
      160,
      122,
      reto.oficial ? COL.MENTA : COL.OCRE,
      1
    );
    if (reto.codigoResultado) {
      dibujarTextoCentrado(lienzo, reto.codigoResultado, 160, 142, COL.AMARILLO, 1);
    }
  } else if (reto.codigo) {
    dibujarTextoCentrado(lienzo, 'A PARA JUGAR', 160, 118, COL.AMARILLO, 1);
  }

  if (reto.comparacion && reto.puntajeRival !== null) {
    const etq =
      reto.comparacion === 'gane'
        ? 'GANASTE'
        : reto.comparacion === 'perdi'
          ? 'PERDISTE'
          : 'EMPATE';
    dibujarTextoCentrado(lienzo, etq, 160, 168, COL.AMARILLO, 2, COL.NOCHE);
  } else if (reto.aviso) {
    dibujarTextoCentrado(lienzo, reto.aviso, 160, 174, COL.CORAL, 1);
  }
}
