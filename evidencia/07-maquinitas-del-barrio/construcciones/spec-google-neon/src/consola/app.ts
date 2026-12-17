import type {
  ApiJuego,
  ApiReto,
  AvisoReto,
  BotonLogico,
  EstadoConsola,
  EstadoReto,
  IdCartucho,
  MaquinitasAPI,
  ModoJuego,
  PantallaConsola,
  ResultadoPartida,
} from '../nucleo/tipos';
import { LISTA_CARTUCHOS, NOMBRES_CARTUCHO } from '../nucleo/tipos';
import { BARRIO_16 } from '../nucleo/paleta';
import { createMulberry32, generarSemillaCripto } from '../nucleo/prng';
import { RelojFijo } from '../nucleo/reloj';
import { PersistenciaConsola } from '../nucleo/persistencia';
import {
  codificarResultado,
  codificarReto,
  decodificarCodigo,
} from '../nucleo/reto-codigos';
import { LienzoIndexado } from '../motor/lienzo';
import { GestorEntrada, type ModoMapeoEntrada } from '../motor/entrada';
import { MotorAudio } from '../motor/audio';
import { DomCarcasa } from './dom-carcasa';
import {
  dibujarArranque,
  dibujarPantallaReto,
  dibujarResultados,
  dibujarSelectorCartuchos,
  dibujarSelectorModo,
} from './pantallas-menu';
import type { CartuchoRuntime } from '../juegos/base';
import { CalleBravoJuego } from '../juegos/calle-bravo';
import { AcroPopJuego } from '../juegos/acro-pop';
import { CanicazoJuego } from '../juegos/canicazo';

const TICKS_ARRANQUE = 90; // 1.5 s
const TICKS_INSERCION = 30; // 0.5 s
const TICKS_RETO_MAX = 3600; // 60 s

export class ConsolaApp {
  private readonly persistencia = new PersistenciaConsola();
  private readonly reloj = new RelojFijo();
  private readonly lienzo = new LienzoIndexado();
  private readonly entrada = new GestorEntrada();
  private readonly audio: MotorAudio;
  private readonly dom: DomCarcasa;

  private readonly manual: boolean;
  private readonly semillaUrl: number | null;

  private pantalla: PantallaConsola = 'arranque';
  private cartucho: IdCartucho | null = null;
  private seleccion: 0 | 1 | 2 = 0;
  private modo: ModoJuego | null = null;
  private indiceModo = 0;
  private crt = true;
  private reducirMovimiento = false;
  private tickGlobal = 0;

  private ticksArranque = TICKS_ARRANQUE;
  private ticksInsercion = 0;
  private sonidoArranqueEmitido = false;

  private simulacionActiva: CartuchoRuntime | null = null;
  private ultimoJuegoParaLectura: ApiJuego | null = null;
  private resultadoActual: ResultadoPartida | null = null;

  // Estado del modo Reto
  private retoCodigo: string | null = null;
  private retoEnlace: string | null = null;
  private retoCartucho: IdCartucho | null = null;
  private retoSemilla: number | null = null;
  private retoFase: EstadoReto['fase'] = 'listo';
  private retoTick = 0;
  private retoPuntaje = 0;
  private retoOficial = true;
  private retoCodigoResultado: string | null = null;
  private retoComparacion: EstadoReto['comparacion'] = null;
  private retoPuntajeRival: number | null = null;
  private retoAviso: AvisoReto = null;

  private ultimoFrameMs = 0;

  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.manual = params.get('manual') === '1';

    const seedParam = params.get('seed');
    if (seedParam !== null && /^-?\d+$/.test(seedParam.trim())) {
      this.semillaUrl = Number.parseInt(seedParam.trim(), 10) >>> 0;
    } else {
      this.semillaUrl = null;
    }

    if (typeof window.matchMedia === 'function') {
      this.reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    this.audio = new MotorAudio(this.persistencia.obtenerMute());

    this.dom = new DomCarcasa({
      onBotonTactil: (b, pres) => this.entrada.fijarBotonTactil(b, pres),
      onAlternarSonido: () => this.alternarMute(),
      onMenu: () => this.volverAlMenu(),
      onAlternarCrt: () => {
        this.crt = !this.crt;
        this.sincronizarDom();
      },
      onAlternarMovimiento: () => {
        this.reducirMovimiento = !this.reducirMovimiento;
        this.sincronizarDom();
      },
      onArrastre: (activo, x) => this.entrada.fijarArrastre(activo, x),
      onCrearReto: () => {
        this.crearReto(this.cartucho ?? LISTA_CARTUCHOS[this.seleccion]);
      },
      onJugarReto: () => this.jugarReto(),
      onCargarCodigo: (txt) => {
        this.cargarCodigoReto(txt);
      },
      onCerrarReto: () => {
        this.volverAlMenu();
      },
    });

    this.registrarListenersGlobales();

    // Si la URL incluye ?reto=..., salta directo a la pantalla de reto
    const retoUrl = params.get('reto');
    if (retoUrl !== null && retoUrl.trim() !== '') {
      this.pantalla = 'reto';
      this.modo = 'RETO';
      this.ticksArranque = 0;
      this.cargarCodigoReto(retoUrl);
    }

    this.sincronizarDom();
    this.renderizar();
    this.iniciarBucleRaf();
  }

  private registrarListenersGlobales(): void {
    window.addEventListener('keydown', (e) => {
      const escribiendo = this.dom.estaEscribiendoEnInput();
      if (e.code === 'Escape') {
        e.preventDefault();
        this.volverAlMenu();
        return;
      }
      if (escribiendo) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        this.alternarMute();
        return;
      }

      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }

      this.entrada.manejarKeyDown(e.code);
      this.sincronizarDom();
    });

    window.addEventListener('keyup', (e) => {
      this.entrada.manejarKeyUp(e.code);
    });

    const pausarPorPerdidaFoco = () => {
      this.entrada.liberarTodo();
      if (this.pantalla === 'juego' && this.simulacionActiva) {
        this.simulacionActiva.pausar();
      }
    };

    window.addEventListener('blur', pausarPorPerdidaFoco);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pausarPorPerdidaFoco();
      }
    });
  }

  private iniciarBucleRaf(): void {
    const loop = (now: number) => {
      if (this.ultimoFrameMs === 0) {
        this.ultimoFrameMs = now;
      }
      const delta = Math.min(100, Math.max(0, now - this.ultimoFrameMs));
      this.ultimoFrameMs = now;

      if (!this.manual) {
        this.avanzarMs(delta);
      }
      this.renderizar();
      window.requestAnimationFrame(loop);
    };
    window.requestAnimationFrame(loop);
  }

  private esProtocoloHttp(): boolean {
    const p = window.location.protocol;
    return p === 'http:' || p === 'https:';
  }

  private construirEnlaceReto(codigo: string): string | null {
    if (!this.esProtocoloHttp()) return null;
    return `${window.location.origin}${window.location.pathname}?reto=${codigo}`;
  }

  private modosDisponiblesActuales(): string[] {
    const c = this.cartucho ?? LISTA_CARTUCHOS[this.seleccion];
    if (c === 'callebravo' && this.entrada.esPantallaTactil() && !this.entrada.hayTeclado()) {
      return ['1J', 'RETO'];
    }
    return ['1J', '2J', 'RETO'];
  }

  private alternarMute(): void {
    const nuevo = !this.audio.estaEnMute();
    this.audio.fijarMute(nuevo);
    this.persistencia.guardarMute(nuevo);
    this.sincronizarDom();
  }

  private crearInstanciaJuego(
    cartucho: IdCartucho,
    es2J: boolean,
    semilla: number
  ): CartuchoRuntime {
    const prng = createMulberry32(semilla);
    if (cartucho === 'callebravo') return new CalleBravoJuego(prng, es2J);
    if (cartucho === 'acropop') return new AcroPopJuego(prng, es2J);
    return new CanicazoJuego(prng, es2J);
  }

  private iniciarPartida(cartucho: IdCartucho, modo: ModoJuego, semilla?: number): void {
    this.seleccion = LISTA_CARTUCHOS.indexOf(cartucho) as 0 | 1 | 2;
    this.cartucho = cartucho;
    this.modo = modo;
    this.resultadoActual = null;
    this.dom.mostrarAyuda(false);

    const sem =
      semilla !== undefined
        ? semilla
        : this.semillaUrl !== null
          ? this.semillaUrl
          : generarSemillaCripto();

    const es2J = modo === '2J';
    const sim = this.crearInstanciaJuego(cartucho, es2J, sem);
    if (modo === 'RETO') {
      sim.saltarPreparados();
    }

    this.simulacionActiva = sim;
    this.ultimoJuegoParaLectura = sim;
    this.pantalla = 'juego';
    this.audio.iniciarMusica(cartucho);
    this.sincronizarDom();
  }

  abrir(cartucho: IdCartucho, modo: ModoJuego = '1J'): void {
    this.ticksArranque = 0;
    this.ticksInsercion = 0;
    this.seleccion = LISTA_CARTUCHOS.indexOf(cartucho) as 0 | 1 | 2;
    this.cartucho = cartucho;
    this.modo = modo;

    if (modo === 'RETO') {
      this.simulacionActiva = null;
      this.ultimoJuegoParaLectura = null;
      this.audio.detenerMusica();
      this.pantalla = 'reto';
      this.sincronizarDom();
      return;
    }

    this.iniciarPartida(cartucho, modo);
  }

  volverAlMenu(): void {
    this.simulacionActiva = null;
    this.ultimoJuegoParaLectura = null;
    this.resultadoActual = null;
    this.modo = null;
    this.ticksArranque = 0;
    this.ticksInsercion = 0;
    this.pantalla = 'selector';
    this.audio.detenerMusica();
    this.dom.mostrarAyuda(false);
    this.sincronizarDom();
  }

  private abrirPantallaRetoSinCrear(): void {
    this.simulacionActiva = null;
    this.ultimoJuegoParaLectura = null;
    this.modo = 'RETO';
    this.pantalla = 'reto';
    this.retoFase = 'listo';
    this.retoComparacion = null;
    this.retoPuntajeRival = null;
    this.retoAviso = this.esProtocoloHttp() ? null : 'COMPARTE EL CODIGO';
    this.sincronizarDom();
  }

  private crearReto(cartucho?: IdCartucho): EstadoReto {
    const c = cartucho ?? this.cartucho ?? LISTA_CARTUCHOS[this.seleccion];
    const semilla = this.semillaUrl !== null ? this.semillaUrl : generarSemillaCripto();
    const codigo = codificarReto(c, semilla);

    this.seleccion = LISTA_CARTUCHOS.indexOf(c) as 0 | 1 | 2;
    this.cartucho = c;
    this.modo = 'RETO';
    this.pantalla = 'reto';
    this.simulacionActiva = null;
    this.ultimoJuegoParaLectura = null;

    this.retoCartucho = c;
    this.retoSemilla = semilla;
    this.retoCodigo = codigo;
    this.retoEnlace = this.construirEnlaceReto(codigo);
    this.retoFase = 'listo';
    this.retoTick = 0;
    this.retoPuntaje = 0;
    this.retoOficial = this.persistencia.buscarRetoOficial(codigo) === null;
    this.retoCodigoResultado = null;
    this.retoComparacion = null;
    this.retoPuntajeRival = null;
    this.retoAviso = this.retoEnlace ? null : 'COMPARTE EL CODIGO';

    this.sincronizarDom();
    return this.estadoReto();
  }

  private cargarCodigoReto(texto: string): EstadoReto {
    const dec = decodificarCodigo(texto);
    if (!dec) {
      this.retoAviso = 'CODIGO INVALIDO';
      this.retoComparacion = null;
      this.retoPuntajeRival = null;
      this.sincronizarDom();
      return this.estadoReto();
    }

    if (dec.tipo === 'reto') {
      this.seleccion = LISTA_CARTUCHOS.indexOf(dec.cartucho) as 0 | 1 | 2;
      this.cartucho = dec.cartucho;
      this.modo = 'RETO';
      this.pantalla = 'reto';
      this.simulacionActiva = null;
      this.ultimoJuegoParaLectura = null;

      this.retoCartucho = dec.cartucho;
      this.retoSemilla = dec.semilla;
      this.retoCodigo = dec.codigoReto;
      this.retoEnlace = this.construirEnlaceReto(dec.codigoReto);
      this.retoFase = 'listo';
      this.retoTick = 0;
      this.retoPuntaje = 0;
      this.retoOficial = this.persistencia.buscarRetoOficial(dec.codigoReto) === null;
      this.retoCodigoResultado = null;
      this.retoComparacion = null;
      this.retoPuntajeRival = null;
      this.retoAviso = this.retoEnlace ? null : 'COMPARTE EL CODIGO';
      this.sincronizarDom();
      return this.estadoReto();
    }

    // Es un codigo de resultado MQR-...
    if (!this.retoCodigo) {
      this.seleccion = LISTA_CARTUCHOS.indexOf(dec.cartucho) as 0 | 1 | 2;
      this.cartucho = dec.cartucho;
      this.retoCartucho = dec.cartucho;
      this.retoSemilla = dec.semilla;
      this.retoCodigo = dec.codigoReto;
      this.retoEnlace = this.construirEnlaceReto(dec.codigoReto);
      this.retoFase = 'listo';
      this.retoTick = 0;
      this.retoPuntaje = 0;
      this.retoOficial = this.persistencia.buscarRetoOficial(dec.codigoReto) === null;
      this.retoCodigoResultado = null;
    }

    if (dec.codigoReto !== this.retoCodigo) {
      this.retoAviso = 'ESE RESULTADO ES DE OTRO RETO';
      this.retoComparacion = null;
      this.retoPuntajeRival = null;
      this.sincronizarDom();
      return this.estadoReto();
    }

    const oficial = this.persistencia.buscarRetoOficial(this.retoCodigo);
    if (!oficial) {
      this.retoAviso = 'JUEGA EL RETO PRIMERO';
      this.retoComparacion = null;
      this.retoPuntajeRival = null;
      this.sincronizarDom();
      return this.estadoReto();
    }

    this.retoPuntaje = oficial.puntaje;
    this.retoPuntajeRival = dec.puntaje;
    this.retoComparacion =
      oficial.puntaje > dec.puntaje
        ? 'gane'
        : oficial.puntaje < dec.puntaje
          ? 'perdi'
          : 'empate';
    this.retoAviso = null;
    this.retoFase = 'resultado';
    if (this.retoCartucho && this.retoSemilla !== null) {
      this.retoCodigoResultado = codificarResultado(
        this.retoCartucho,
        this.retoSemilla,
        oficial.puntaje
      );
    }
    this.sincronizarDom();
    return this.estadoReto();
  }

  private jugarReto(): void {
    if (!this.retoCartucho || this.retoSemilla === null || !this.retoCodigo) {
      this.crearReto(this.cartucho ?? LISTA_CARTUCHOS[this.seleccion]);
    }
    if (!this.retoCartucho || this.retoSemilla === null || !this.retoCodigo) return;

    this.retoFase = 'jugando';
    this.retoTick = 0;
    this.retoPuntaje = 0;
    this.retoComparacion = null;
    this.retoPuntajeRival = null;
    this.retoCodigoResultado = null;
    this.retoAviso = null;
    this.retoOficial = this.persistencia.buscarRetoOficial(this.retoCodigo) === null;

    this.iniciarPartida(this.retoCartucho, 'RETO', this.retoSemilla);
  }

  private cerrarPartidaReto(): void {
    if (!this.retoCodigo || !this.retoCartucho || this.retoSemilla === null) return;
    const fueOficial = this.persistencia.registrarRetoSiOficial(this.retoCodigo, this.retoPuntaje);
    this.retoOficial = fueOficial;
    this.retoCodigoResultado = codificarResultado(
      this.retoCartucho,
      this.retoSemilla,
      this.retoPuntaje
    );
    this.retoFase = 'resultado';
    this.retoAviso = this.retoEnlace ? null : 'COMPARTE EL CODIGO';

    this.persistencia.actualizarRecord(this.retoCartucho, this.retoPuntaje);
    this.simulacionActiva = null;
    this.pantalla = 'reto';
    this.audio.detenerMusica();
    this.sincronizarDom();
  }

  private cerrarPartidaNormal(): void {
    if (!this.simulacionActiva || !this.cartucho || !this.modo) return;
    const puntajes = this.simulacionActiva.puntajes();
    const mayor = this.modo === '2J' ? Math.max(puntajes[0], puntajes[1]) : puntajes[0];
    const nuevoRecord = this.persistencia.actualizarRecord(this.cartucho, mayor);
    const record = this.persistencia.obtenerRecords()[this.cartucho];

    let ganador: ResultadoPartida['ganador'] = null;
    if (this.modo === '2J') {
      ganador =
        puntajes[0] > puntajes[1]
          ? 'GANA J1'
          : puntajes[1] > puntajes[0]
            ? 'GANA J2'
            : 'EMPATE';
    }

    this.resultadoActual = {
      cartucho: this.cartucho,
      modo: this.modo,
      puntajes,
      record,
      nuevoRecord,
      ganador,
    };

    const partes: string[] = [NOMBRES_CARTUCHO[this.cartucho]];
    if (this.modo === '2J') {
      partes.push(`J1 ${puntajes[0]}`, `J2 ${puntajes[1]}`);
      if (ganador) partes.push(ganador);
    } else {
      partes.push(`PUNTAJE ${puntajes[0]}`);
    }
    partes.push(`RECORD ${record}`);
    if (nuevoRecord) partes.push('NUEVO RECORD');
    this.dom.actualizarAnuncio(partes.join(' · '));

    this.simulacionActiva = null;
    this.pantalla = 'resultados';
    this.audio.detenerMusica();
    this.sincronizarDom();
  }

  private modoMapeoActual(): { modo: ModoMapeoEntrada; turno: 1 | 2 } {
    if (this.pantalla === 'juego' && this.simulacionActiva && this.modo === '2J') {
      if (this.cartucho === 'callebravo') {
        return { modo: '2J_SIMULTANEO', turno: 1 };
      }
      return { modo: '2J_TURNOS', turno: this.simulacionActiva.turnoActual() };
    }
    return { modo: '1J', turno: 1 };
  }

  avanzarMs(ms: number): void {
    const ticks = this.reloj.avanzar(ms);
    for (let i = 0; i < ticks; i++) {
      this.pasoUnTick();
    }
  }

  private pasoUnTick(): void {
    const { modo, turno } = this.modoMapeoActual();
    this.entrada.prepararTick(modo, turno);
    this.tickGlobal += 1;

    const j1 = this.entrada.jugador(1);

    if (this.pantalla === 'arranque') {
      if (!this.sonidoArranqueEmitido) {
        this.sonidoArranqueEmitido = true;
        this.audio.sfx('encendido');
      }
      this.ticksArranque -= 1;
      if (this.ticksArranque <= 0 || this.entrada.cualquierBotonPulsado()) {
        this.pantalla = 'selector';
        this.sincronizarDom();
      }
    } else if (this.pantalla === 'selector') {
      if (this.ticksInsercion > 0) {
        this.ticksInsercion -= 1;
        if (this.ticksInsercion <= 0) {
          this.cartucho = LISTA_CARTUCHOS[this.seleccion];
          this.indiceModo = 0;
          this.pantalla = 'modo';
          this.sincronizarDom();
        }
      } else {
        if (j1.recienPulsado.izquierda) {
          this.seleccion = ((this.seleccion + 2) % 3) as 0 | 1 | 2;
          this.audio.sfx('cursor');
        } else if (j1.recienPulsado.derecha) {
          this.seleccion = ((this.seleccion + 1) % 3) as 0 | 1 | 2;
          this.audio.sfx('cursor');
        } else if (j1.recienPulsado.A) {
          this.ticksInsercion = TICKS_INSERCION;
          this.audio.sfx('insertar');
        }
      }
    } else if (this.pantalla === 'modo') {
      const disponibles = this.modosDisponiblesActuales();
      if (this.indiceModo >= disponibles.length) {
        this.indiceModo = 0;
      }
      if (j1.recienPulsado.arriba) {
        this.indiceModo = (this.indiceModo + disponibles.length - 1) % disponibles.length;
        this.audio.sfx('cursor');
      } else if (j1.recienPulsado.abajo) {
        this.indiceModo = (this.indiceModo + 1) % disponibles.length;
        this.audio.sfx('cursor');
      } else if (j1.recienPulsado.B) {
        this.audio.sfx('volver');
        this.pantalla = 'selector';
        this.sincronizarDom();
      } else if (j1.recienPulsado.A) {
        const elegido = disponibles[this.indiceModo] as ModoJuego;
        this.audio.sfx('confirmar');
        if (elegido === 'RETO') {
          this.abrirPantallaRetoSinCrear();
        } else if (this.cartucho) {
          this.iniciarPartida(this.cartucho, elegido);
        }
      }
    } else if (this.pantalla === 'reto') {
      if (j1.recienPulsado.A && this.retoCodigo && !this.dom.estaEscribiendoEnInput()) {
        this.jugarReto();
      } else if (j1.recienPulsado.B && !this.dom.estaEscribiendoEnInput()) {
        this.volverAlMenu();
      }
    } else if (this.pantalla === 'juego' && this.simulacionActiva) {
      const pausaPulsada =
        j1.recienPulsado.START || this.entrada.jugador(2).recienPulsado.START;
      if (pausaPulsada) {
        if (this.simulacionActiva.estaEnPausa()) {
          this.simulacionActiva.reanudar();
        } else {
          this.simulacionActiva.pausar();
        }
      }

      const enPausa = this.simulacionActiva.estaEnPausa();
      this.audio.tickMusica(enPausa);

      if (!enPausa) {
        this.simulacionActiva.paso(this.entrada, this.audio, this.reducirMovimiento);

        if (this.modo === 'RETO') {
          this.retoTick += 1;
          this.retoPuntaje = this.simulacionActiva.puntajes()[0];
          if (this.simulacionActiva.estaEnFin() || this.retoTick >= TICKS_RETO_MAX) {
            this.cerrarPartidaReto();
          }
        } else if (this.simulacionActiva.estaEnFin()) {
          this.cerrarPartidaNormal();
        }
      }
    } else if (this.pantalla === 'resultados') {
      if (j1.recienPulsado.A && this.cartucho && this.modo) {
        this.audio.sfx('confirmar');
        this.iniciarPartida(this.cartucho, this.modo);
      } else if (j1.recienPulsado.B) {
        this.audio.sfx('volver');
        this.volverAlMenu();
      }
    }

    this.entrada.finalizarTick();
  }

  private renderizar(): void {
    if (this.pantalla === 'arranque') {
      dibujarArranque(this.lienzo, TICKS_ARRANQUE - this.ticksArranque);
    } else if (this.pantalla === 'selector') {
      dibujarSelectorCartuchos(
        this.lienzo,
        this.seleccion,
        this.persistencia.obtenerRecords(),
        this.ticksInsercion,
        this.tickGlobal
      );
    } else if (this.pantalla === 'modo' && this.cartucho) {
      const disp = this.modosDisponiblesActuales();
      dibujarSelectorModo(
        this.lienzo,
        this.cartucho,
        disp,
        this.indiceModo,
        this.persistencia.obtenerRecords()[this.cartucho],
        this.cartucho === 'callebravo' && !disp.includes('2J')
      );
    } else if (this.pantalla === 'juego' && this.simulacionActiva) {
      this.simulacionActiva.dibujar(this.lienzo, this.reducirMovimiento);
    } else if (this.pantalla === 'resultados' && this.resultadoActual) {
      dibujarResultados(this.lienzo, this.resultadoActual);
    } else if (this.pantalla === 'reto') {
      dibujarPantallaReto(this.lienzo, this.estadoReto());
    }

    this.lienzo.volcar(this.dom.ctx);
  }

  private sincronizarDom(): void {
    const disp = this.modosDisponiblesActuales();
    const mostrarAviso2j =
      this.pantalla === 'modo' && this.cartucho === 'callebravo' && !disp.includes('2J');

    this.dom.actualizarConsola({
      cartucho: this.cartucho,
      mute: this.audio.estaEnMute(),
      crt: this.crt,
      reducirMovimiento: this.reducirMovimiento,
      almacenamientoMemoria: this.persistencia.almacenamiento() === 'memoria',
      aviso2jTeclado: mostrarAviso2j,
      mostrarPanelReto: this.pantalla === 'reto',
    });

    if (this.pantalla === 'reto') {
      this.dom.actualizarPanelReto(this.estadoReto());
    }
  }

  private estadoReto(): EstadoReto {
    return {
      codigo: this.retoCodigo,
      enlace: this.retoEnlace,
      cartucho: this.retoCartucho,
      semilla: this.retoSemilla,
      fase: this.retoFase,
      tickReto: this.retoTick,
      puntaje: this.retoPuntaje,
      oficial: this.retoOficial,
      codigoResultado: this.retoCodigoResultado,
      comparacion: this.retoComparacion,
      puntajeRival: this.retoPuntajeRival,
      aviso: this.retoAviso,
    };
  }

  crearApi(): MaquinitasAPI {
    const apiReto: ApiReto = {
      estado: () => this.estadoReto(),
      crear: (cartucho?: IdCartucho) => this.crearReto(cartucho),
      cargar: (texto: string) => this.cargarCodigoReto(texto),
      jugar: () => this.jugarReto(),
    };

    return {
      estado: (): EstadoConsola => ({
        pantalla: this.pantalla,
        cartucho: this.cartucho,
        seleccion: this.seleccion,
        modo: this.modo,
        modosDisponibles: this.modosDisponiblesActuales(),
        records: this.persistencia.obtenerRecords(),
        almacenamiento: this.persistencia.almacenamiento(),
        mute: this.audio.estaEnMute(),
        reducirMovimiento: this.reducirMovimiento,
        crt: this.crt,
        simulaciones: this.simulacionActiva ? 1 : 0,
        voces: this.audio.vocesActivas(),
        tick: this.tickGlobal,
      }),
      paso: (ms: number) => {
        this.avanzarMs(ms);
        this.renderizar();
      },
      abrir: (cartucho: IdCartucho, modo: ModoJuego = '1J') => {
        this.abrir(cartucho, modo);
        this.renderizar();
      },
      menu: () => {
        this.volverAlMenu();
        this.renderizar();
      },
      paleta: () => [...BARRIO_16],
      entrada: (jugador: 1 | 2, boton: BotonLogico, presionado: boolean) => {
        this.entrada.inyectarBoton(jugador, boton, presionado);
      },
      juego: () => {
        if (this.simulacionActiva) return this.simulacionActiva;
        if (this.pantalla === 'resultados' && this.ultimoJuegoParaLectura) {
          return this.ultimoJuegoParaLectura;
        }
        return null;
      },
      reto: () => {
        if (this.pantalla === 'reto' || this.modo === 'RETO') {
          return apiReto;
        }
        return null;
      },
    };
  }
}
