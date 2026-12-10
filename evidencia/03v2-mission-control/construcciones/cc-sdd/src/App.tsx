import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import { computeAll, durationOf, orderReplays, replayKey } from './utils/replayEngine';
import { parseLoaded } from './utils/validate';
import { downloadReceipt } from './utils/receiptCanvas';
import ControlBar from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';

export type Speed = 1 | 2 | 5 | 10;
const ALERT_TEXT = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

function sortedPrdIds(bundle: FactoryReplay[]): string[] {
  return [...new Set(bundle.map((r) => r.prd.id))].sort();
}

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [timeMs, setTimeMsState] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [alerta, setAlerta] = useState(false);
  const [alertaSeq, setAlertaSeq] = useState(0);
  const [cargado, setCargado] = useState(false);

  const timeRef = useRef(0);
  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeMsState(t);
  }, []);

  const prdReplays = useMemo(() => bundle.filter((r) => r.prd.id === prdId), [bundle, prdId]);
  const selected = useMemo(
    () => (fabrica === 'todas' ? undefined : prdReplays.find((r) => r.factory.id === fabrica)),
    [prdReplays, fabrica],
  );
  const effFabrica = selected ? fabrica : 'todas';
  const durationMs = selected ? selected.totalDurationMs : durationOf(prdReplays);
  const tView = Math.min(timeMs, durationMs);

  // Carga inicial del bundle y aplicación de la URL (no cuenta como cambio de selección).
  useEffect(() => {
    let cancelled = false;
    fetch('replays.json')
      .then((r) => r.json())
      .then((data: FactoryReplay[]) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        setBundle(data);
        const ids = sortedPrdIds(data);
        let prd = ids[ids.length - 1];
        let fab = 'todas';
        let t = 0;
        let play = true;
        const q = new URLSearchParams(window.location.search);
        const qPrd = q.get('prd');
        if (qPrd !== null && ids.includes(qPrd)) {
          prd = qPrd;
          const rs = data.filter((r) => r.prd.id === prd);
          const qf = q.get('fabrica');
          if (qf && qf !== 'todas' && rs.some((r) => r.factory.id === qf)) fab = qf;
          const dur = fab === 'todas' ? durationOf(rs) : rs.find((r) => r.factory.id === fab)!.totalDurationMs;
          const qt = q.get('t');
          const n = qt === null || qt.trim() === '' ? NaN : Number(qt);
          t = Number.isFinite(n) ? Math.min(dur, Math.max(0, n)) : 0;
          play = q.get('play') !== '0';
        }
        setPrdId(prd);
        setFabrica(fab);
        setTime(t);
        setIsPlaying(play);
        setCargado(true);
      })
      .catch(() => { /* sin datos: la interfaz queda vacía */ });
    return () => { cancelled = true; };
  }, [setTime]);

  // Re-acotar el tiempo si la duración de la vista baja (p. ej. réplica reemplazada).
  useEffect(() => {
    if (cargado && timeRef.current > durationMs) setTime(durationMs);
  }, [durationMs, cargado, setTime]);

  // Reloj: requestAnimationFrame.
  useEffect(() => {
    if (!isPlaying || !cargado || durationMs <= 0) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      if (last !== null) {
        const next = Math.min(durationMs, timeRef.current + (now - last) * 60 * speed);
        setTime(next);
        if (next >= durationMs) {
          setIsPlaying(false);
          return;
        }
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, speed, durationMs, cargado, setTime]);

  // Banner de alerta: un único banner, 5 s, reiniciado en cada carga inválida.
  useEffect(() => {
    if (!alerta) return;
    const id = window.setTimeout(() => setAlerta(false), 5000);
    return () => window.clearTimeout(id);
  }, [alerta, alertaSeq]);

  const onPrd = (id: string) => {
    setPrdId(id);
    setFabrica('todas');
    setTime(0);
    setIsPlaying(true);
  };
  const onFabrica = (id: string) => {
    setFabrica(id);
    setTime(0);
    setIsPlaying(true);
  };
  const onTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (timeRef.current >= durationMs) setTime(0);
      setIsPlaying(true);
    }
  };
  const onScrub = (t: number) => setTime(Math.min(durationMs, Math.max(0, t)));

  const applyText = useCallback(async (file: File) => {
    let text = '';
    try { text = await file.text(); } catch { text = ''; }
    const parsed = parseLoaded(text);
    if (!parsed) {
      setAlerta(true);
      setAlertaSeq((n) => n + 1);
      return;
    }
    setBundle((prev) => {
      const map = new Map(prev.map((r) => [replayKey(r), r] as const));
      const order = prev.map(replayKey);
      for (const r of parsed) {
        const k = replayKey(r);
        if (!map.has(k)) order.push(k);
        map.set(k, r);
      }
      return order.map((k) => map.get(k)!);
    });
    setPrdId(parsed[0].prd.id);
    setFabrica(parsed.length === 1 ? parsed[0].factory.id : 'todas');
    setTime(0);
    setIsPlaying(true);
    setCargado(true);
    setAlerta(false);
  }, [setTime]);

  // Soltar un .json en cualquier parte de la ventana.
  useEffect(() => {
    const over = (e: DragEvent) => { e.preventDefault(); };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) void applyText(f);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [applyText]);

  const onCopyLink = () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    const p = new URLSearchParams();
    p.set('prd', prdId);
    p.set('fabrica', effFabrica);
    p.set('t', String(Math.round(tView)));
    p.set('play', isPlaying ? '1' : '0');
    const text = url.toString() + '?' + p.toString();
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(fallback);
    else fallback();
  };

  const onReceipt = () => {
    if (prdReplays.length === 0) return;
    if (selected) void downloadReceipt({ kind: 'fabrica', replay: selected });
    else void downloadReceipt({ kind: 'todas', replays: orderReplays(prdReplays) });
  };

  const prds = sortedPrdIds(bundle).map((id) => ({ id, nombre: bundle.find((r) => r.prd.id === id)!.prd.nombre }));
  const factories = orderReplays(prdReplays).map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }));

  return (
    <div className="min-h-screen bg-fondo text-texto">
      <ControlBar
        prds={prds}
        prdId={prdId}
        factories={factories}
        fabrica={effFabrica}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={tView}
        durationMs={durationMs}
        onPrd={onPrd}
        onFabrica={onFabrica}
        onTogglePlay={onTogglePlay}
        onSpeed={setSpeed}
        onScrub={onScrub}
        onLoadFile={(f) => void applyText(f)}
        onCopyLink={onCopyLink}
        onReceipt={onReceipt}
      />
      {alerta && (
        <div
          key={alertaSeq}
          data-testid="alerta-json"
          role="alert"
          className="mx-2 mt-2 flex items-center justify-between gap-2 rounded border border-red-500 bg-red-950 px-3 py-2 text-sm text-red-100"
        >
          <span>{ALERT_TEXT}</span>
          <button type="button" aria-label="Cerrar" className="px-2" onClick={() => setAlerta(false)}>×</button>
        </div>
      )}
      <main className="p-2 md:p-4">
        {cargado && !selected && <AllFactoriesView items={computeAll(prdReplays, tView)} durationMs={durationMs} onOpen={onFabrica} />}
        {cargado && selected && <FactoryView replay={selected} t={tView} />}
      </main>
    </div>
  );
}
