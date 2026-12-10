import { useEffect, useRef, useState } from 'react';
import { type Entrada, type Interno, nuevo, paso, publico, tecla } from './engine/runner';
import { dibujar } from './render/dibujo';
import { tarjeta } from './share/card';

const CLAVE = 'sin-conexion:record';
const leerRecord = () => { const v = localStorage.getItem(CLAVE) ?? ''; return /^\d+$/.test(v) ? Number(v) : 0; };

declare global { interface Window { __juego: { estado: () => ReturnType<typeof publico>; paso: (ms: number, e?: Entrada) => void; tecla: (n: string) => void } } }

export default function App() {
  const q = new URLSearchParams(location.search);
  const manual = q.get('manual') === '1';
  const sp = parseInt(q.get('seed') ?? '', 10);
  const semilla = Number.isInteger(sp) && sp >= 0 ? sp : Date.now() % 2147483647;
  const est = useRef<Interno>(nuevo(semilla, leerRecord()));
  const lienzo = useRef<HTMLCanvasElement>(null);
  const salto = useRef(false), agacha = useRef(false);
  const [vista, setVista] = useState({ fase: est.current.fase, record: est.current.record });

  // el motor muta el estado en el lugar: la fase previa se toma antes de llamar a paso()/tecla()
  const aplicar = (n: Interno, antes: Interno['fase'] = est.current.fase) => {
    est.current = n;
    if (antes !== 'fin' && n.fase === 'fin') { n.finEn = performance.now(); localStorage.setItem(CLAVE, String(n.record)); }
    if (antes !== n.fase || vista.record !== n.record) setVista({ fase: n.fase, record: n.record });
  };
  const pulsar = (nombre: 'saltar' | 'pausa') => {
    const e = est.current;
    if (nombre === 'saltar' && e.fase === 'jugando') { salto.current = true; return; }
    const antes = e.fase;
    aplicar(tecla(e, nombre, performance.now()), antes);
  };

  useEffect(() => {
    window.__juego = {
      estado: () => publico(est.current),
      paso: (ms, ent = {}) => { if (!manual) return; const s = salto.current; salto.current = false;
        const antes = est.current.fase;
        aplicar(paso(est.current, ms, { saltar: !!ent.saltar || s, agachar: !!ent.agachar }), antes); },
      tecla: (n) => { if (manual && (n === 'saltar' || n === 'pausa')) pulsar(n); },
    };
  });

  useEffect(() => {
    const abajo = (k: KeyboardEvent) => {
      if ([' ', 'ArrowUp', 'w', 'W'].includes(k.key)) { k.preventDefault(); if (!k.repeat) pulsar('saltar'); }
      else if (['ArrowDown', 's', 'S'].includes(k.key)) { k.preventDefault(); agacha.current = true; }
      else if (['p', 'P', 'Escape'].includes(k.key)) pulsar('pausa');
    };
    const arriba = (k: KeyboardEvent) => { if (['ArrowDown', 's', 'S'].includes(k.key)) agacha.current = false; };
    const oculto = () => { if (!manual && est.current.fase === 'jugando') aplicar({ ...est.current, fase: 'pausa' }); };
    const vis = () => { if (document.hidden) oculto(); };
    addEventListener('keydown', abajo); addEventListener('keyup', arriba); addEventListener('blur', oculto);
    document.addEventListener('visibilitychange', vis);
    return () => { removeEventListener('keydown', abajo); removeEventListener('keyup', arriba); removeEventListener('blur', oculto);
      document.removeEventListener('visibilitychange', vis); };
  }, []);

  useEffect(() => {
    let raf = 0, ultimo = performance.now();
    const cuadro = (ahora: number) => {
      const c = lienzo.current;
      if (c) {
        if (!manual) { const s = salto.current; salto.current = false; const antes = est.current.fase;
          aplicar(paso(est.current, Math.min(100, ahora - ultimo), { saltar: s, agachar: agacha.current }), antes); }
        const dpr = devicePixelRatio || 1, w = c.clientWidth, h = w / 3;
        if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        c.style.height = `${h}px`;
        const ctx = c.getContext('2d')!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dibujar(ctx, est.current, w, h);
        c.dataset.fase = est.current.fase; c.dataset.puntaje = String(est.current.puntaje);
      }
      ultimo = ahora;
      raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, []);

  let y0 = 0;
  return (
    <main className="app">
      <canvas ref={lienzo} data-testid="juego" data-fase="inicio" data-puntaje="0"
        onPointerDown={(e) => { y0 = e.clientY; if (e.pointerType === 'mouse') pulsar('saltar'); }}
        onPointerMove={(e) => { if (e.pointerType !== 'mouse' && e.clientY - y0 > 30) agacha.current = true; }}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') { if (!agacha.current) pulsar('saltar'); agacha.current = false; } }} />
      <div className="barra">
        <span data-testid="record">Récord {vista.record}</span>
        <button data-testid="compartir" disabled={vista.fase !== 'fin'} onClick={() => tarjeta(publico(est.current))}>Compartir puntaje</button>
        {vista.fase === 'fin' && <button data-testid="nueva-partida" onClick={() => aplicar(tecla(est.current, 'saltar', performance.now() + 400))}>Nueva partida</button>}
      </div>
      <p className="ayuda">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
    </main>
  );
}
