import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AllFactoriesView from './components/AllFactoriesView';
import ControlBar from './components/ControlBar';
import FactoryView from './components/FactoryView';
import type { FactoryReplay } from './types/replay';
import { COMPRESSION, type Speed, SPEEDS, computeAll, computeView, key } from './utils/replayEngine';
import { receiptAll, receiptFactory } from './utils/receiptCanvas';
import { INVALID_MSG, parseReplays } from './utils/validate';

function useMovil() {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return m;
}

export default function App() {
  const [bundle, setBundle] = useState<Map<string, FactoryReplay>>(new Map());
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [timeMs, setTimeMsState] = useState(0);
  const [alerta, setAlerta] = useState<string | null>(null);
  const timeRef = useRef(0);
  const alertTimer = useRef<number | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const movil = useMovil();

  const setTime = useCallback((t: number) => { timeRef.current = t; setTimeMsState(t); }, []);

  const prds = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of bundle.values()) m.set(r.prd.id, r.prd.nombre);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, nombre]) => ({ id, nombre }));
  }, [bundle]);
  const delPrd = useMemo(() => [...bundle.values()].filter((r) => r.prd.id === prdId), [bundle, prdId]);
  const actual = fabrica === 'todas' ? null : delPrd.find((r) => r.factory.id === fabrica) ?? null;
  const durationMs = actual ? actual.totalDurationMs : Math.max(1, ...delPrd.map((r) => r.totalDurationMs));

  const seleccionar = useCallback((p: string, f: string, t = 0, play = true) => {
    setPrdId(p); setFabrica(f); setTime(t); setPlaying(play);
  }, [setTime]);

  useEffect(() => {
    fetch('replays.json').then((r) => r.json()).then((j) => {
      const rs = parseReplays(j);
      if (!rs) return;
      const m = new Map(rs.map((r) => [key(r), r] as const));
      setBundle(m);
      const ids = [...new Set(rs.map((r) => r.prd.id))].sort();
      const q = new URLSearchParams(window.location.search);
      const p = q.get('prd'), f = q.get('fabrica'), t = Number(q.get('t')), play = q.get('play');
      if (p && ids.includes(p)) {
        const del = rs.filter((r) => r.prd.id === p);
        const fOk = f && (f === 'todas' || del.some((r) => r.factory.id === f)) ? f : 'todas';
        const dur = fOk === 'todas' ? Math.max(...del.map((r) => r.totalDurationMs)) : del.find((r) => r.factory.id === fOk)!.totalDurationMs;
        seleccionar(p, fOk, Number.isFinite(t) ? Math.min(dur, Math.max(0, t)) : 0, play !== '0');
      } else {
        seleccionar(ids[ids.length - 1], 'todas');
      }
    }).catch(() => {});
  }, [seleccionar]);

  useEffect(() => {
    if (!playing || !prdId) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(durationMs, timeRef.current + (now - last) * COMPRESSION * speed);
      last = now;
      setTime(next);
      if (next >= durationMs) { setPlaying(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, durationMs, prdId, setTime]);

  const mostrarAlerta = useCallback(() => {
    setAlerta(INVALID_MSG);
    window.clearTimeout(alertTimer.current);
    alertTimer.current = window.setTimeout(() => setAlerta(null), 5000);
  }, []);

  const cargar = useCallback(async (file: File) => {
    let rs = null;
    try { rs = parseReplays(JSON.parse(await file.text())); } catch { rs = null; }
    if (!rs) { mostrarAlerta(); return; }
    const nuevas = rs;
    setBundle((b) => { const m = new Map(b); for (const r of nuevas) m.set(key(r), r); return m; });
    setAlerta(null);
    seleccionar(nuevas[0].prd.id, nuevas.length === 1 ? nuevas[0].factory.id : 'todas');
  }, [mostrarAlerta, seleccionar]);

  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) void cargar(f); };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('drop', drop); };
  }, [cargar]);

  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (timeRef.current >= durationMs) setTime(0);
    setPlaying(true);
  };
  const enlace = () => {
    const u = new URL(window.location.href);
    u.search = new URLSearchParams({ prd: prdId, fabrica, t: String(Math.round(timeRef.current)), play: playing ? '1' : '0' }).toString();
    void navigator.clipboard?.writeText(u.toString());
  };
  const recibo = () => { if (actual) receiptFactory(actual); else if (delPrd.length) receiptAll(delPrd); };

  return (
    <div className="min-h-screen bg-[#050507] text-[#E2E8F0]">
      <ControlBar prds={prds} prdId={prdId} onPrd={(p) => seleccionar(p, 'todas')} replays={delPrd} fabrica={fabrica}
        onFabrica={(f) => seleccionar(prdId, f)} playing={playing} onPlay={play} speed={speed}
        onSpeed={(s) => SPEEDS.includes(s) && setSpeed(s)} timeMs={timeMs} durationMs={durationMs}
        onSeek={(t) => setTime(t)} onLoad={() => fileRef.current?.click()} onCopy={enlace} onReceipt={recibo} />
      <input ref={fileRef} data-testid="input-json" type="file" accept=".json,application/json" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void cargar(f); e.target.value = ''; }} />
      {alerta && <div data-testid="alerta-json" role="alert" className="m-4 rounded border border-[#F43F5E] bg-[#F43F5E]/15 p-3 text-[#F43F5E]">{alerta}</div>}
      {actual ? <FactoryView r={actual} v={computeView(actual, timeMs)} movil={movil} />
        : delPrd.length > 0 && <AllFactoriesView filas={computeAll(delPrd, timeMs)} durationMs={durationMs}
          onOpen={(id) => seleccionar(prdId, id)} />}
    </div>
  );
}
