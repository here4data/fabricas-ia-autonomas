import { api } from './api';
import { Consola, semillaInicial } from './consola';
import { Datos } from './datos';
import { Dibujo } from './dibujo';
import { entrada } from './entrada';
import { elemento, interfaz } from './interfaz';

const params = new URLSearchParams(location.search);
const manual = params.get('manual') === '1';
const baseUrl = location.protocol === 'https:' || location.protocol === 'http:' ? location.origin + location.pathname : null;
const c = new Consola(new Datos(() => localStorage), semillaInicial(params.get('seed')), baseUrl,
  matchMedia('(pointer: coarse)').matches, matchMedia('(prefers-reduced-motion: reduce)').matches);
const ctx = elemento<HTMLCanvasElement>('pantalla').getContext('2d', { alpha: false });
if (!ctx) throw new Error('Pantalla no disponible');
const dibujo = new Dibujo(ctx);
let anterior: number | null = null;
const pintar = () => { proyectar(); dibujo.pintar(c); };
const proyectar = interfaz(c, pintar);
entrada(c, pintar, () => { anterior = null; });
window.__maquinitas = api(c, pintar);
const reto = params.get('reto');
if (reto !== null) c.cargarReto(reto);
pintar();
c.sonido.alCargar();

function frame(t: number) {
  if (!manual && !document.hidden && anterior !== null) c.avanzar(t - anterior);
  anterior = document.hidden ? null : t;
  pintar();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
