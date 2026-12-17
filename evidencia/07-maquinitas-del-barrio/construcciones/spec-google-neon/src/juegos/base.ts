import type { ApiJuego } from '../nucleo/tipos';
import type { GestorEntrada } from '../motor/entrada';
import type { LienzoIndexado } from '../motor/lienzo';
import type { MotorAudio } from '../motor/audio';

export interface CartuchoRuntime<T = unknown> extends ApiJuego<T> {
  readonly es2J: boolean;
  paso(entrada: GestorEntrada, audio: MotorAudio, reducirMovimiento: boolean): void;
  dibujar(lienzo: LienzoIndexado, reducirMovimiento: boolean): void;
  pausar(): void;
  reanudar(): void;
  estaEnPausa(): boolean;
  estaEnFin(): boolean;
  turnoActual(): 1 | 2;
  puntajes(): [number, number];
  saltarPreparados(): void;
}
