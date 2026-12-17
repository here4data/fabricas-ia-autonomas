export type PantallaConsola =
  | 'arranque'
  | 'selector'
  | 'modo'
  | 'juego'
  | 'resultados'
  | 'reto';

export type IdCartucho = 'callebravo' | 'acropop' | 'canicazo';

export type ModoJuego = '1J' | '2J' | 'RETO';

export type BotonLogico =
  | 'arriba'
  | 'abajo'
  | 'izquierda'
  | 'derecha'
  | 'A'
  | 'B'
  | 'START';

export interface RecordsCartuchos {
  callebravo: number;
  acropop: number;
  canicazo: number;
}

export interface EstadoConsola {
  pantalla: PantallaConsola;
  cartucho: IdCartucho | null;
  seleccion: 0 | 1 | 2;
  modo: ModoJuego | null;
  modosDisponibles: string[];
  records: RecordsCartuchos;
  almacenamiento: 'local' | 'memoria';
  mute: boolean;
  reducirMovimiento: boolean;
  crt: boolean;
  simulaciones: number;
  voces: number;
  tick: number;
}

export type AccionCalleBravo =
  | 'quieto'
  | 'camina'
  | 'salta'
  | 'puno'
  | 'patada'
  | 'herido';

export interface JugadorCalleBravoEstado {
  n: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  corazones: number;
  puntaje: number;
  invulnerable: boolean;
  accion: AccionCalleBravo;
  cuadro: number;
}

export type TipoEnemigoCalleBravo = 'maton' | 'rapido' | 'bruto' | 'jefe';

export interface EnemigoCalleBravoEstado {
  id: number;
  tipo: TipoEnemigoCalleBravo;
  x: number;
  y: number;
  pv: number;
  avisando: boolean;
}

export interface ChurroEstado {
  x: number;
  y: number;
  vida: number;
}

export interface EstadoCalleBravo {
  fase: 'preparados' | 'jugando' | 'pausa' | 'desplazando' | 'fin';
  tramo: number;
  bajasTramo: number;
  t: number;
  hitstop: number;
  jugadores: JugadorCalleBravoEstado[];
  enemigos: EnemigoCalleBravoEstado[];
  churros: ChurroEstado[];
}

export type ColorGlobo = 'rojo' | 'azul' | 'amarillo';

export interface GloboEstado {
  id: number;
  x: number;
  y: number;
  color: ColorGlobo;
  pesado: boolean;
  impactos: number;
}

export interface NubeEstado {
  x: number;
  y: number;
}

export interface EstadoAcroPop {
  fase: 'preparados' | 'esperando' | 'jugando' | 'pausa' | 'oleada' | 'fin';
  oleada: number;
  cuota: number;
  reventados: number;
  publico: number;
  vidas: [number, number];
  turno: 1 | 2;
  puntaje: [number, number];
  racha: number;
  colorSeguido: { color: ColorGlobo | null; cuenta: number };
  lona: { x: number; ancho: number };
  acrobata: { x: number; y: number; vx: number; vy: number; enLona: boolean };
  globos: GloboEstado[];
  nubes: NubeEstado[];
}

export interface CanicaEstado {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dorada: boolean;
  fuera: boolean;
}

export interface TapitaEstado {
  x: number;
  y: number;
  r: number;
}

export interface EstadoCanicazo {
  fase: 'preparados' | 'apuntando' | 'cargando' | 'rodando' | 'pausa' | 'ronda' | 'fin';
  ronda: number;
  turno: 1 | 2;
  tiros: [number, number];
  puntaje: [number, number];
  fuerza: number;
  angulo: number;
  tirita: { x: number; y: number; vx: number; vy: number; r: number };
  canicas: CanicaEstado[];
  tapitas: TapitaEstado[];
  circulo: { x: number; y: number; r: number };
}

export type AvisoReto =
  | null
  | 'CODIGO INVALIDO'
  | 'ESE RESULTADO ES DE OTRO RETO'
  | 'JUEGA EL RETO PRIMERO'
  | 'COMPARTE EL CODIGO';

export interface EstadoReto {
  codigo: string | null;
  enlace: string | null;
  cartucho: IdCartucho | null;
  semilla: number | null;
  fase: 'listo' | 'jugando' | 'resultado';
  tickReto: number;
  puntaje: number;
  oficial: boolean;
  codigoResultado: string | null;
  comparacion: 'gane' | 'perdi' | 'empate' | null;
  puntajeRival: number | null;
  aviso: AvisoReto;
}

export interface ApiJuego<T = unknown> {
  estado(): T;
  fixture(nombre: string, ...args: unknown[]): void;
}

export interface ApiReto {
  estado(): EstadoReto;
  crear(cartucho?: IdCartucho): EstadoReto;
  cargar(texto: string): EstadoReto;
  jugar(): void;
}

export interface MaquinitasAPI {
  estado(): EstadoConsola;
  paso(ms: number): void;
  abrir(cartucho: IdCartucho, modo?: ModoJuego): void;
  menu(): void;
  paleta(): string[];
  entrada(jugador: 1 | 2, boton: BotonLogico, presionado: boolean): void;
  juego(): ApiJuego | null;
  reto(): ApiReto | null;
}

export interface ResultadoPartida {
  cartucho: IdCartucho;
  modo: ModoJuego;
  puntajes: [number, number];
  record: number;
  nuevoRecord: boolean;
  ganador: 'GANA J1' | 'GANA J2' | 'EMPATE' | null;
}

export const LISTA_CARTUCHOS: readonly IdCartucho[] = [
  'callebravo',
  'acropop',
  'canicazo',
] as const;

export const NOMBRES_CARTUCHO: Record<IdCartucho, string> = {
  callebravo: 'CALLE BRAVO',
  acropop: 'ACRO-POP',
  canicazo: 'CANICAZO',
};
