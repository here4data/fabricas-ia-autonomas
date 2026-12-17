import type { BotonLogico, EstadoReto, IdCartucho } from '../nucleo/tipos';
import { NOMBRES_CARTUCHO } from '../nucleo/tipos';

export interface CallbacksDomCarcasa {
  onBotonTactil(boton: BotonLogico, presionado: boolean): void;
  onAlternarSonido(): void;
  onMenu(): void;
  onAlternarCrt(): void;
  onAlternarMovimiento(): void;
  onArrastre(activo: boolean, xLogica: number | null): void;
  onCrearReto(): void;
  onJugarReto(): void;
  onCargarCodigo(texto: string): void;
  onCerrarReto(): void;
}

export class DomCarcasa {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private readonly marco: HTMLElement;
  private readonly capaCrt: HTMLElement;
  private readonly ranura: HTMLElement;
  private readonly btnSonido: HTMLButtonElement;
  private readonly btnAyuda: HTMLButtonElement;
  private readonly optCrt: HTMLButtonElement;
  private readonly optMov: HTMLButtonElement;
  private readonly panelAyuda: HTMLElement;
  private readonly panelReto: HTMLElement;
  private readonly retoCodigo: HTMLInputElement;
  private readonly btnCopiarEnlace: HTMLButtonElement;
  private readonly inputCodigo: HTMLInputElement;
  private readonly retoEstado: HTMLElement;
  private readonly anuncio: HTMLElement;
  private readonly avisoAlmacenamiento: HTMLElement;
  private readonly aviso2jTeclado: HTMLElement;

  private ultimoTextoAnuncio = '';
  private ultimoEstadoRetoTxt = '';
  private ultimoCodigoReto = '';
  private escalaActual = 1;
  private arrastrePointerId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(callbacks: CallbacksDomCarcasa) {
    const q = <T extends HTMLElement>(sel: string): T => {
      const el = document.querySelector<T>(sel);
      if (!el) throw new Error(`Elemento DOM requerido no encontrado: ${sel}`);
      return el;
    };

    this.canvas = q<HTMLCanvasElement>('[data-testid="pantalla"]');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo inicializar contexto 2D');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.marco = q<HTMLElement>('[data-testid="marco-pantalla"]');
    this.capaCrt = q<HTMLElement>('[data-testid="crt"]');
    this.ranura = q<HTMLElement>('#ranura-cartucho');
    this.btnSonido = q<HTMLButtonElement>('[data-testid="btn-sonido"]');
    this.btnAyuda = q<HTMLButtonElement>('[data-testid="btn-ayuda"]');
    this.optCrt = q<HTMLButtonElement>('[data-testid="opt-crt"]');
    this.optMov = q<HTMLButtonElement>('[data-testid="opt-movimiento"]');
    this.panelAyuda = q<HTMLElement>('[data-testid="ayuda"]');
    this.panelReto = q<HTMLElement>('#panel-reto');
    this.retoCodigo = q<HTMLInputElement>('[data-testid="reto-codigo"]');
    this.btnCopiarEnlace = q<HTMLButtonElement>('[data-testid="btn-copiar-enlace"]');
    this.inputCodigo = q<HTMLInputElement>('[data-testid="input-codigo"]');
    this.retoEstado = q<HTMLElement>('[data-testid="reto-estado"]');
    this.anuncio = q<HTMLElement>('[data-testid="anuncio"]');
    this.avisoAlmacenamiento = q<HTMLElement>('[data-testid="aviso-almacenamiento"]');
    this.aviso2jTeclado = q<HTMLElement>('[data-testid="aviso-2j-teclado"]');

    this.conectarControles(callbacks);
    this.iniciarObservadorEscala();
    this.recalcularEscala();
  }

  private conectarControles(cb: CallbacksDomCarcasa): void {
    const mapaBotones: Array<[string, BotonLogico]> = [
      ['[data-testid="btn-arriba"]', 'arriba'],
      ['[data-testid="btn-abajo"]', 'abajo'],
      ['[data-testid="btn-izquierda"]', 'izquierda'],
      ['[data-testid="btn-derecha"]', 'derecha'],
      ['[data-testid="btn-a"]', 'A'],
      ['[data-testid="btn-b"]', 'B'],
      ['[data-testid="btn-start"]', 'START'],
    ];

    for (const [sel, boton] of mapaBotones) {
      const el = document.querySelector<HTMLButtonElement>(sel);
      if (!el) continue;

      const activar = (e: Event) => {
        e.preventDefault();
        el.classList.add('activo');
        cb.onBotonTactil(boton, true);
      };
      const soltar = () => {
        el.classList.remove('activo');
        cb.onBotonTactil(boton, false);
      };

      el.addEventListener('pointerdown', activar);
      el.addEventListener('pointerup', soltar);
      el.addEventListener('pointercancel', soltar);
      el.addEventListener('pointerleave', (e) => {
        if (e.buttons === 0) soltar();
      });
      // Soporte para .click() programatico (dispara pulso breve de 1 tick)
      el.addEventListener('click', (e) => {
        if (e.detail === 0) {
          cb.onBotonTactil(boton, true);
          cb.onBotonTactil(boton, false);
        }
      });
    }

    this.btnSonido.addEventListener('click', () => cb.onAlternarSonido());
    document.querySelector('[data-testid="btn-menu"]')?.addEventListener('click', () => cb.onMenu());
    this.optCrt.addEventListener('click', () => cb.onAlternarCrt());
    this.optMov.addEventListener('click', () => cb.onAlternarMovimiento());

    this.btnAyuda.addEventListener('click', () => this.alternarAyuda());
    document.querySelector('#btn-cerrar-ayuda')?.addEventListener('click', () => this.mostrarAyuda(false));

    document.querySelector('[data-testid="btn-crear-reto"]')?.addEventListener('click', () => cb.onCrearReto());
    document.querySelector('#btn-jugar-reto')?.addEventListener('click', () => cb.onJugarReto());
    document.querySelector('#btn-cerrar-reto')?.addEventListener('click', () => cb.onCerrarReto());
    document.querySelector('[data-testid="btn-cargar-codigo"]')?.addEventListener('click', () => {
      cb.onCargarCodigo(this.inputCodigo.value);
    });
    this.inputCodigo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        cb.onCargarCodigo(this.inputCodigo.value);
      }
    });

    this.btnCopiarEnlace.addEventListener('click', () => {
      const enlace = this.btnCopiarEnlace.dataset.enlace ?? '';
      if (!enlace) return;
      this.copiarAlPortapapeles(enlace);
    });

    // Arrastre directo sobre la pantalla (ACRO-POP)
    const calcularXLogica = (clientX: number): number => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0) return 160;
      return ((clientX - rect.left) / rect.width) * 320;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.arrastrePointerId = e.pointerId;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si el navegador no soporta captura en eventos sinteticos
      }
      cb.onArrastre(true, calcularXLogica(e.clientX));
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.arrastrePointerId !== null && e.pointerId === this.arrastrePointerId) {
        cb.onArrastre(true, calcularXLogica(e.clientX));
      } else if (e.buttons > 0) {
        cb.onArrastre(true, calcularXLogica(e.clientX));
      }
    });

    const finArrastre = () => {
      this.arrastrePointerId = null;
      cb.onArrastre(false, null);
    };
    this.canvas.addEventListener('pointerup', finArrastre);
    this.canvas.addEventListener('pointercancel', finArrastre);
  }

  private copiarAlPortapapeles(texto: string): void {
    const marcarCopiado = () => {
      this.btnCopiarEnlace.textContent = 'COPIADO';
      window.setTimeout(() => {
        this.btnCopiarEnlace.textContent = 'COPIAR ENLACE';
      }, 1500);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(texto).then(marcarCopiado).catch(() => {
        this.respaldoCopiar(texto);
        marcarCopiado();
      });
    } else {
      this.respaldoCopiar(texto);
      marcarCopiado();
    }
  }

  private respaldoCopiar(texto: string): void {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignorar si execCommand no esta disponible
    }
    document.body.removeChild(ta);
  }

  private iniciarObservadorEscala(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.recalcularEscala());
      this.resizeObserver.observe(this.marco);
    }
    window.addEventListener('resize', () => this.recalcularEscala());
  }

  recalcularEscala(): void {
    const estilo = window.getComputedStyle(this.marco);
    const padX = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
    const padY = parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom);
    const anchoDisp = Math.max(320, this.marco.clientWidth - padX);
    const altoDisp = Math.max(240, this.marco.clientHeight - padY);
    const k = Math.max(1, Math.min(Math.floor(anchoDisp / 320), Math.floor(altoDisp / 240)));
    if (k === this.escalaActual && this.canvas.style.width === `${320 * k}px`) return;
    this.escalaActual = k;
    const w = `${320 * k}px`;
    const h = `${240 * k}px`;
    this.canvas.style.width = w;
    this.canvas.style.height = h;
    this.capaCrt.style.width = w;
    this.capaCrt.style.height = h;
  }

  estaEscribiendoEnInput(): boolean {
    const act = document.activeElement;
    return act === this.inputCodigo;
  }

  alternarAyuda(): void {
    this.mostrarAyuda(this.panelAyuda.hidden);
  }

  mostrarAyuda(visible: boolean): void {
    this.panelAyuda.hidden = !visible;
    this.btnAyuda.setAttribute('aria-expanded', visible ? 'true' : 'false');
  }

  actualizarConsola(opts: {
    cartucho: IdCartucho | null;
    mute: boolean;
    crt: boolean;
    reducirMovimiento: boolean;
    almacenamientoMemoria: boolean;
    aviso2jTeclado: boolean;
    mostrarPanelReto: boolean;
  }): void {
    this.ranura.textContent = opts.cartucho
      ? `CARTUCHO: ${NOMBRES_CARTUCHO[opts.cartucho]}`
      : 'RANURA: LIBRE';

    this.btnSonido.setAttribute('aria-pressed', opts.mute ? 'true' : 'false');
    this.btnSonido.textContent = opts.mute ? 'MUDO' : 'SONIDO';

    this.optCrt.setAttribute('aria-pressed', opts.crt ? 'true' : 'false');
    this.capaCrt.hidden = !opts.crt;

    this.optMov.setAttribute('aria-pressed', opts.reducirMovimiento ? 'true' : 'false');
    this.avisoAlmacenamiento.hidden = !opts.almacenamientoMemoria;
    this.aviso2jTeclado.hidden = !opts.aviso2jTeclado;
    this.panelReto.hidden = !opts.mostrarPanelReto;
  }

  actualizarPanelReto(estado: EstadoReto): void {
    const codigoMostrar =
      estado.fase === 'resultado' && estado.codigoResultado
        ? estado.codigoResultado
        : estado.codigo ?? '';
    if (codigoMostrar !== this.ultimoCodigoReto) {
      this.ultimoCodigoReto = codigoMostrar;
      this.retoCodigo.value = codigoMostrar;
    }

    if (estado.enlace) {
      this.btnCopiarEnlace.hidden = false;
      this.btnCopiarEnlace.dataset.enlace = estado.enlace;
    } else {
      this.btnCopiarEnlace.hidden = true;
      this.btnCopiarEnlace.dataset.enlace = '';
    }

    let textoEstado = '';
    if (estado.aviso) {
      textoEstado = estado.aviso;
    } else if (estado.comparacion && estado.puntajeRival !== null) {
      const etiqueta =
        estado.comparacion === 'gane'
          ? 'GANASTE'
          : estado.comparacion === 'perdi'
            ? 'PERDISTE'
            : 'EMPATE';
      textoEstado = `${etiqueta} · TU ${estado.puntaje} VS RIVAL ${estado.puntajeRival}`;
    } else if (estado.fase === 'resultado') {
      textoEstado = estado.oficial
        ? `OFICIAL · PUNTAJE ${estado.puntaje}`
        : `PRACTICA · PUNTAJE ${estado.puntaje}`;
    } else if (estado.codigo) {
      textoEstado = 'A PARA JUGAR (60 SEGUNDOS)';
    }

    if (textoEstado !== this.ultimoEstadoRetoTxt) {
      this.ultimoEstadoRetoTxt = textoEstado;
      this.retoEstado.textContent = textoEstado;
    }
  }

  actualizarAnuncio(texto: string): void {
    if (texto !== this.ultimoTextoAnuncio) {
      this.ultimoTextoAnuncio = texto;
      this.anuncio.textContent = texto;
    }
  }
}
