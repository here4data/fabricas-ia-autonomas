import { azar, cartuchos, modos, mulberry32, Pulsos, Reloj, type Cartucho, type Evento, type Modo } from './core';
import { Datos } from './datos';
import { CalleBravo } from './juegos/callebravo';
import { AcroPop } from './juegos/acropop';
import { Canicazo } from './juegos/canicazo';
import { codigo, leer, Reto, type Aviso, type RetoDatos } from './reto';
import { Sonido } from './sonido';

type Pantalla = 'arranque' | 'selector' | 'modo' | 'juego' | 'resultados' | 'reto';
type Juego = CalleBravo | AcroPop | Canicazo;
export type Marca = Evento & { vence: number };

function suspender<F extends string>(j: { fase: F | 'pausa' }) {
  const fase = j.fase;
  j.fase = 'pausa';
  return { fase, restaurar: () => { j.fase = fase; } };
}

export class Consola {
  pantalla: Pantalla = 'arranque';
  seleccion: 0 | 1 | 2 = 0;
  cartucho: Cartucho | null = null;
  modo: Modo | null = null;
  juego: Juego | null = null;
  reto: Reto | null = null;
  avisoReto: Aviso | null = null;
  reducirMovimiento: boolean;
  crt = true;
  teclado = false;
  grueso: boolean;
  tick = 0;
  insercion = 0;
  preparados = 0;
  resultado: string[] = [];
  marcas: Marca[] = [];
  temblor = 0;
  mandos = new Pulsos();
  liberarCapturas: (() => void) | null = null;
  reloj = new Reloj();
  readonly sonido: Sonido;
  private musicaTick = 0;
  private pausaActual: ReturnType<typeof suspender> | null = null;

  constructor(readonly datos: Datos, private semilla: number, private baseUrl: string | null, grueso: boolean, reducir: boolean) {
    this.grueso = grueso;
    this.reducirMovimiento = reducir;
    this.sonido = new Sonido(datos.mute);
  }
  get modosDisponibles() {
    return modos.filter(m => !(m === '2J' && (this.cartucho ?? cartuchos[this.seleccion]) === 'callebravo' && this.grueso && !this.teclado));
  }
  get cartuchoElegido() { return this.cartucho ?? cartuchos[this.seleccion]; }
  get enReto() { return this.modo === 'RETO' && (this.pantalla === 'reto' || this.pantalla === 'juego' || this.pantalla === 'resultados'); }
  estado() {
    return {
      pantalla: this.pantalla, cartucho: this.cartucho, seleccion: this.seleccion, modo: this.modo,
      modosDisponibles: this.modosDisponibles, records: { ...this.datos.records }, almacenamiento: this.datos.almacenamiento,
      mute: this.datos.mute, reducirMovimiento: this.reducirMovimiento, crt: this.crt,
      simulaciones: Number(this.pantalla === 'juego' && this.juego !== null && this.juego.fase !== 'fin'),
      voces: this.sonido.voces, tick: this.tick,
    };
  }
  saltar() {
    if (this.pantalla === 'arranque') {
      this.pantalla = 'selector';
      return true;
    }
    return false;
  }
  private limpiar() {
    this.limpiarMandos();
    this.juego = null;
    this.pausaActual = null;
    this.resultado = [];
    this.marcas = [];
    this.temblor = 0;
    this.insercion = 0;
    this.preparados = 0;
    this.sonido.detener();
  }
  private limpiarMandos() {
    this.liberarCapturas?.();
    this.mandos.limpiar();
  }
  menu() {
    this.limpiar();
    this.pantalla = 'selector';
    this.cartucho = this.modo = null;
    this.reto = this.avisoReto = null;
  }
  alternarSonido() {
    this.saltar();
    this.datos.sonido();
    this.sonido.mute(this.datos.mute);
    if (!this.datos.mute) this.sonido.activar();
  }
  private elegir(c: Cartucho) {
    this.cartucho = c;
    this.seleccion = c === 'callebravo' ? 0 : c === 'acropop' ? 1 : 2;
  }
  abrir(c: Cartucho, m: Modo = '1J') {
    if (!cartuchos.includes(c) || !modos.includes(m)) return;
    this.menu();
    this.elegir(c);
    if (!this.modosDisponibles.includes(m)) {
      this.modo = '1J';
      this.pantalla = 'modo';
    } else if (m === 'RETO') {
      this.modo = m;
      this.pantalla = 'reto';
    } else this.iniciar(c, m);
  }
  private iniciar(c: Cartucho, m: Modo, semilla = this.semilla) {
    this.limpiar();
    this.elegir(c);
    this.modo = m;
    const rand = mulberry32(semilla);
    this.juego = c === 'callebravo' ? new CalleBravo(m === '2J', rand) : c === 'acropop' ? new AcroPop(m === '2J', rand) : new Canicazo(m === '2J', rand);
    this.pantalla = 'juego';
    this.preparados = 84;
    this.musicaTick = 0;
    this.sonido.efecto('fase');
  }
  private pausa(auto: boolean) {
    const j = this.juego;
    if (!j || this.pantalla !== 'juego' || j.fase === 'fin') return;
    if (j.fase === 'pausa') {
      if (!auto) {
        this.pausaActual?.restaurar();
        this.pausaActual = null;
      }
    } else {
      this.pausaActual = suspender(j);
      this.sonido.callar();
    }
  }
  sinFoco() {
    this.limpiarMandos();
    if (this.juego instanceof Canicazo && (this.juego.fase === 'cargando' || this.pausaActual?.fase === 'cargando')) {
      this.juego.cancelarCarga();
    }
    this.pausa(true);
  }
  fixture(j: Juego, nombre: string, args: unknown[]) {
    if (this.pantalla !== 'juego' || this.juego !== j) return;
    j.fixture(nombre, ...args);
    if (j.fase === 'fin') this.fin();
  }
  private fin() {
    const j = this.juego;
    if (!j || this.pantalla !== 'juego') return;
    j.fase = 'fin';
    const [p1, p2 = 0] = j.puntaje;
    const dos = this.modo === '2J';
    const nuevo = this.datos.mejor(j.cartucho, Math.max(p1, p2));
    this.resultado = [
      `PUNTAJE J1: ${p1}`,
      ...(dos ? [`PUNTAJE J2: ${p2}`, p1 > p2 ? 'GANA J1' : p1 < p2 ? 'GANA J2' : 'EMPATE'] : []),
      `RECORD: ${this.datos.records[j.cartucho]}`,
      ...(nuevo ? ['NUEVO RECORD'] : []),
    ];
    if (this.reto) {
      this.reto.cerrar(p1);
      if (this.reto.oficial) this.datos.anotar(this.reto.codigo, this.reto.puntaje);
      this.resultado.push(this.reto.oficial ? 'OFICIAL' : 'PRACTICA', this.reto.codigoResultado!);
    }
    this.pantalla = 'resultados';
    this.limpiarMandos();
    this.sonido.callar();
    this.sonido.efecto('fin');
  }
  private mostrarReto(d: RetoDatos) {
    this.limpiar();
    this.elegir(d.cartucho);
    this.modo = 'RETO';
    this.pantalla = 'reto';
    this.reto = new Reto(d, this.baseUrl, this.datos.oficial(codigo(d)) === null);
    this.avisoReto = null;
  }
  crearReto(c: Cartucho = this.cartuchoElegido) {
    if (cartuchos.includes(c)) this.mostrarReto(Reto.nuevo(c));
  }
  cargarReto(texto: string) {
    const d = leer(texto);
    if (!d) {
      if (!this.enReto) this.abrir(this.cartuchoElegido, 'RETO');
      if (this.reto) this.reto.fallar('CODIGO INVALIDO');
      else this.avisoReto = 'CODIGO INVALIDO';
    } else if (d.puntaje === null) {
      this.mostrarReto({ cartucho: d.cartucho, semilla: d.semilla });
    } else {
      if (!this.reto) this.mostrarReto({ cartucho: d.cartucho, semilla: d.semilla });
      const r = this.reto;
      if (!r) return;
      if (r.codigo !== codigo(d)) r.fallar('ESE RESULTADO ES DE OTRO RETO');
      else {
        const oficial = this.datos.oficial(r.codigo);
        if (oficial === null) r.fallar('JUEGA EL RETO PRIMERO');
        else r.comparar(oficial, d.puntaje);
      }
    }
  }
  jugarReto() {
    const r = this.reto;
    if (!r || (this.pantalla !== 'reto' && this.pantalla !== 'resultados')) return;
    r.jugar(this.datos.oficial(r.codigo) === null);
    this.iniciar(r.datos.cartucho, 'RETO', r.datos.semilla);
  }
  estadoReto() {
    return this.reto?.estado() ?? {
      codigo: null, enlace: null, cartucho: this.cartucho, semilla: null, fase: 'listo' as const,
      tickReto: 0, puntaje: 0, oficial: false, codigoResultado: null, comparacion: null, puntajeRival: null,
      aviso: this.avisoReto,
    };
  }
  textoReto() {
    const r = this.reto;
    if (r?.comparacion) {
      const etiqueta = r.comparacion === 'gane' ? 'GANASTE' : r.comparacion === 'perdi' ? 'PERDISTE' : 'EMPATE';
      return `${etiqueta} · TÚ: ${this.datos.oficial(r.codigo)} · RIVAL: ${r.puntajeRival}`;
    }
    return r?.aviso ?? this.avisoReto ?? '';
  }
  private paso() {
    this.tick++;
    const m = this.mandos.tomar();
    const t = m.teclas(1), t2 = m.teclas(2);
    const pulso = (b: Parameters<typeof t.pulso>[0]) => t.pulso(b) || t2.pulso(b);
    switch (this.pantalla) {
      case 'arranque':
        if (this.tick >= 90 || modosArranque.some(pulso)) this.saltar();
        return;
      case 'selector': {
        if (this.insercion) {
          if (pulso('B')) this.menu();
          else if (--this.insercion === 0) {
            this.pantalla = 'modo';
            this.modo = '1J';
          }
        } else {
          if (pulso('izquierda') || pulso('derecha')) {
            const delta = pulso('derecha') ? 1 : 2;
            const i = (this.seleccion + delta) % 3;
            this.seleccion = i === 0 ? 0 : i === 1 ? 1 : 2;
          }
          if (pulso('A')) {
            this.elegir(cartuchos[this.seleccion]);
            this.insercion = 30;
            this.sonido.efecto('fase');
          }
        }
        return;
      }
      case 'modo': {
        if (pulso('B')) this.menu();
        else {
          const ds = this.modosDisponibles;
          const i = Math.max(0, ds.indexOf(this.modo ?? '1J'));
          if (pulso('arriba')) this.modo = ds[(i + ds.length - 1) % ds.length];
          else if (pulso('abajo')) this.modo = ds[(i + 1) % ds.length];
          if (pulso('A')) {
            if (this.modo === 'RETO') this.pantalla = 'reto';
            else this.iniciar(this.cartuchoElegido, this.modo ?? '1J');
          }
        }
        return;
      }
      case 'reto':
      case 'resultados':
        if (pulso('B')) this.menu();
        else if (pulso('A')) {
          if (this.enReto) this.jugarReto();
          else if (this.cartucho && this.modo) this.iniciar(this.cartucho, this.modo);
        }
        return;
      case 'juego': {
        const j = this.juego;
        if (!j) return;
        if (j.fase === 'fin') { this.fin(); return; }
        if (pulso('START')) { this.pausa(false); return; }
        if (j.fase === 'pausa') return;
        if (j.fase === 'preparados') {
          if (--this.preparados === 0) {
            if (j instanceof CalleBravo) j.fase = 'jugando';
            else if (j instanceof AcroPop) j.fase = 'esperando';
            else j.fase = 'apuntando';
            this.sonido.efecto('fase');
          }
          return;
        }
        const eventos: Evento[] = [];
        this.marcas = this.marcas.filter(e => e.vence > this.tick);
        this.sonido.paso(j.cartucho, ++this.musicaTick);
        const turno = j.cartucho !== 'callebravo' ? j.turno : null;
        j.paso(m, eventos);
        if (j.cartucho !== 'callebravo' && j.turno !== turno) this.limpiarMandos();
        for (const e of eventos) {
          this.marcas.push({ ...e, vence: this.tick + 15 });
          if (e.fuerte) this.temblor = this.tick + 7;
          this.sonido.efecto(e.tipo);
        }
        if (this.reto) {
          this.reto.tickReto++;
          this.reto.puntaje = j.puntaje[0];
        }
        if ((j.fase as Juego['fase']) === 'fin' || this.reto?.tickReto === 3600) this.fin();
        return;
      }
    }
  }
  avanzar(ms: number) { this.reloj.paso(ms, () => this.paso()); }
}

const modosArranque = ['izquierda', 'derecha', 'arriba', 'abajo', 'A', 'B', 'START'] as const;
export const semillaInicial = (s: string | null) => s !== null && /^[+-]?\d+$/.test(s) ? Number(BigInt.asUintN(32, BigInt(s))) : azar();
