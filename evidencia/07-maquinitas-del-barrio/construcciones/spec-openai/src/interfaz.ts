import type { Consola } from './consola';
import { nombres } from './core';

export function elemento<T extends HTMLElement>(id: string) {
  const el = document.querySelector<T>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`Falta el control ${id}`);
  return el;
}

export function interfaz(c: Consola, pintar: () => void) {
  const marco = elemento('marco-pantalla');
  const canvas = elemento<HTMLCanvasElement>('pantalla');
  const crt = elemento('crt');
  const opcionCRT = elemento<HTMLInputElement>('opt-crt');
  const movimiento = elemento<HTMLInputElement>('opt-movimiento');
  const anuncio = elemento('anuncio');
  const avisoTeclado = elemento('aviso-2j-teclado');
  const avisoDatos = elemento('aviso-almacenamiento');
  const sonido = elemento('btn-sonido');
  const ayuda = elemento('ayuda');
  const botonAyuda = elemento('btn-ayuda');
  const cartucho = document.getElementById('insertado')!;
  const panel = document.getElementById('panel-reto')!;
  const salida = document.getElementById('salida-reto')!;
  const salidaResultado = document.getElementById('salida-resultado')!;
  const form = document.getElementById('form-reto')!;
  const manual = document.querySelector<HTMLInputElement>('#copia-manual')!;
  const resultado = document.querySelector<HTMLInputElement>('#codigo-resultado')!;
  const copia = elemento('btn-copiar-enlace');
  const campo = elemento<HTMLInputElement>('input-codigo');
  const codigo = elemento<HTMLInputElement>('reto-codigo');
  const estado = elemento('reto-estado');
  let ultimaSalida = '';
  let ultimoReto = '';
  let ayudaAbierta = false;

  const escala = () => {
    const k = Math.max(1, Math.floor(Math.min(marco.clientWidth / 320, marco.clientHeight / 240)));
    for (const capa of [canvas, crt]) {
      capa.style.width = `${320 * k}px`;
      capa.style.height = `${240 * k}px`;
      capa.style.left = `${Math.floor((marco.clientWidth - 320 * k) / 2)}px`;
      capa.style.top = `${Math.floor((marco.clientHeight - 240 * k) / 2)}px`;
      capa.style.transform = 'none';
    }
  };
  new ResizeObserver(escala).observe(marco);
  escala();

  opcionCRT.addEventListener('change', () => { c.crt = opcionCRT.checked; pintar(); });
  movimiento.addEventListener('change', () => { c.reducirMovimiento = movimiento.checked; pintar(); });
  botonAyuda.addEventListener('click', () => {
    c.saltar();
    ayudaAbierta = !ayudaAbierta;
    pintar();
  });
  elemento('btn-crear-reto').addEventListener('click', () => {
    c.crearReto();
    pintar();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    c.cargarReto(campo.value);
    pintar();
    if (c.reto?.aviso !== 'CODIGO INVALIDO' && c.avisoReto !== 'CODIGO INVALIDO') campo.value = '';
  });
  copia.addEventListener('click', async () => {
    const enlace = c.reto?.enlace;
    if (!enlace) return;
    try {
      if (!navigator.clipboard) throw new Error('Portapapeles no disponible');
      await navigator.clipboard.writeText(enlace);
      manual.hidden = true;
    } catch {
      if (c.reto?.enlace !== enlace) return;
      manual.hidden = false;
      manual.value = enlace;
      manual.focus();
      manual.select();
    }
  });
  codigo.addEventListener('focus', () => codigo.select());
  resultado.addEventListener('focus', () => resultado.select());
  return () => {
    crt.hidden = !c.crt;
    opcionCRT.checked = c.crt;
    movimiento.checked = c.reducirMovimiento;
    sonido.setAttribute('aria-pressed', String(!c.datos.mute));
    const muestraReto = c.enReto && c.pantalla !== 'juego';
    panel.hidden = !muestraReto;
    ayuda.hidden = muestraReto || !ayudaAbierta;
    botonAyuda.hidden = muestraReto;
    botonAyuda.setAttribute('aria-expanded', String(!ayuda.hidden));
    avisoTeclado.hidden = c.pantalla !== 'modo' || c.modosDisponibles.includes('2J');
    avisoDatos.hidden = c.datos.almacenamiento !== 'memoria';
    const rotulo = c.cartucho ? nombres[c.cartucho] : 'SIN CARTUCHO';
    if (cartucho.textContent !== rotulo) cartucho.textContent = rotulo;
    const texto = c.resultado.join(' · ');
    if (texto !== ultimaSalida) anuncio.textContent = ultimaSalida = texto;
    const r = c.reto;
    const id = r?.codigo ?? '';
    salida.hidden = !id;
    salidaResultado.hidden = !r?.codigoResultado;
    const mqr = r?.codigoResultado ?? '';
    if (resultado.value !== mqr) resultado.value = mqr;
    copia.hidden = !r?.enlace;
    if (id !== ultimoReto || !muestraReto) {
      ultimoReto = id;
      manual.hidden = true;
    }
    if (codigo.value !== id) codigo.value = id;
    const mensaje = c.textoReto();
    if (estado.textContent !== mensaje) estado.textContent = mensaje;
  };
}
