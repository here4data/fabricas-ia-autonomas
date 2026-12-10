import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import ControlBar, { type Speed } from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';
import { replayKey, sortReplays } from './utils/replayEngine';
import { parseLoaded } from './utils/validate';
import { downloadReceipt } from './utils/receiptCanvas';

const ALERTA = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

function prdIdsOf(bundle: FactoryReplay[]): string[] {
  return [...new Set(bundle.map((r) => r.prd.id))].sort();
}

function durationOf(bundle: FactoryReplay[], prdId: string, fabrica: string): number {
  const rs = bundle.filter((r) => r.prd.id === prdId);
  if (fabrica !== 'todas') {
    const r = rs.find((x) => x.factory.id === fabrica);
    if (r) return r.totalDurationMs;
  }
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}

interface Init { prdId: string; fabrica: string; timeMs: number; playing: boolean; }

function initFromUrl(bundle: FactoryReplay[]): Init {
  const ids = prdIdsOf(bundle);
  const def: Init = { prdId: ids[ids.length - 1] ?? '', fabrica: 'todas', timeMs: 0, playing: true };
  const q = new URLSearchParams(window.location.search);
  const prd = q.get('prd');
  if (prd === null || !ids.includes(prd)) return def;
  const f = q.get('fabrica');
  const fabrica = f && bundle.some((r) => r.prd.id === prd && r.factory.id === f) ? f : 'todas';
  const dur = durationOf(bundle, prd, fabrica);
  const traw = q.get('t');
  let t = traw === null || traw.trim() === '' ? NaN : Number(traw);
  if (!Number.isFinite(t)) t = 0;
  t = Math.min(dur, Math.max(0, t));
  return { prdId: prd, fabrica, timeMs: t, playing: q.get('play') !== '0' };
}

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[] | null>(null);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [timeMs, setTimeMs] = useState(0);
  const [alerta, setAlerta] = useState(false);
  const timeRef = useRef(0);
  const alertaTimer = useRef<number | undefined>(undefined);

  const setTime = useCallback((v: number) => {
    timeRef.current = v;
    setTimeMs(v);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('replays.json')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const rs = parseLoaded(data) ?? [];
        const init = initFromUrl(rs);
        setBundle(rs);
        setPrdId(init.prdId);
        setFabrica(init.fabrica);
        setTime(init.timeMs);
        setIsPlaying(init.playing);
      })
      .catch(() => { if (!cancelled) setBundle([]); });
    return () => { cancelled = true; };
  }, [setTime]);

  const replays = useMemo(
    () => sortReplays((bundle ?? []).filter((r) => r.prd.id === prdId)),
    [bundle, prdId],
  );
  const durationMs = bundle ? durationOf(bundle, prdId, fabrica) : 0;
  const prds = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of bundle ?? []) if (!seen.has(r.prd.id)) seen.set(r.prd.id, r.prd.nombre);
    return [...seen.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([id, nombre]) => ({ id, nombre }));
  }, [bundle]);
  const selected = fabrica === 'todas' ? null : replays.find((r) => r.factory.id === fabrica) ?? null;

  // Reloj
  useEffect(() => {
    if (!isPlaying || durationMs <= 0) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      const next = Math.min(durationMs, timeRef.current + delta * 60 * speed);
      setTime(next);
      if (next >= durationMs) {
        setIsPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, speed, durationMs, setTime]);

  const showAlerta = useCallback(() => {
    window.clearTimeout(alertaTimer.current);
    setAlerta(true);
    alertaTimer.current = window.setTimeout(() => setAlerta(false), 5000);
  }, []);

  const loadFile = useCallback(async (file: File) => {
    let parsed: FactoryReplay[] | null = null;
    try {
      parsed = parseLoaded(JSON.parse(await file.text()));
    } catch {
      parsed = null;
    }
    if (!parsed) { showAlerta(); return; }
    const added = parsed;
    setBundle((b) => {
      const map = new Map<string, FactoryReplay>();
      for (const r of b ?? []) map.set(replayKey(r), r);
      for (const r of added) map.set(replayKey(r), r);
      return [...map.values()];
    });
    setPrdId(added[0].prd.id);
    setFabrica(added.length === 1 ? added[0].factory.id : 'todas');
    setTime(0);
    setIsPlaying(true);
  }, [setTime, showAlerta]);

  // Arrastrar y soltar
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) void loadFile(f);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [loadFile]);

  useEffect(() => () => window.clearTimeout(alertaTimer.current), []);

  const changePrd = (id: string) => {
    setPrdId(id);
    setFabrica('todas');
    setTime(0);
    setIsPlaying(true);
  };
  const changeFabrica = (id: string) => {
    setFabrica(id);
    setTime(0);
    setIsPlaying(true);
  };
  const togglePlay = () => {
    if (isPlaying) { setIsPlaying(false); return; }
    if (timeRef.current >= durationMs) setTime(0);
    setIsPlaying(true);
  };
  const scrub = (ms: number) => {
    const v = Math.min(durationMs, Math.max(0, ms));
    setTime(v);
    if (v >= durationMs) setIsPlaying(false);
  };

  const copyLink = async () => {
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('prd', prdId);
    u.searchParams.set('fabrica', fabrica);
    u.searchParams.set('t', String(Math.round(timeRef.current)));
    u.searchParams.set('play', isPlaying ? '1' : '0');
    const text = u.toString();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
      ta.remove();
    }
  };

  const receipt = () => {
    if (replays.length === 0) return;
    downloadReceipt(replays, selected);
  };

  if (bundle === null) return <div className="p-4 text-slate-400">Cargando…</div>;

  return (
    <div className="min-h-screen">
      <ControlBar
        prds={prds}
        prdId={prdId}
        fabrica={selected ? fabrica : 'todas'}
        fabricas={replays.map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }))}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={timeMs}
        durationMs={durationMs}
        onPrd={changePrd}
        onFabrica={changeFabrica}
        onTogglePlay={togglePlay}
        onSpeed={setSpeed}
        onScrub={scrub}
        onFile={(f) => void loadFile(f)}
        onCopy={() => void copyLink()}
        onReceipt={receipt}
      />
      {alerta && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="m-3 flex items-start justify-between gap-3 rounded border border-rose-500 bg-rose-950 px-3 py-2 text-sm text-rose-200"
        >
          <span className="wrap-any">{ALERTA}</span>
        </div>
      )}
      {bundle.length === 0 ? (
        <div className="p-4 text-slate-400">Sin datos: carga un JSON de réplicas.</div>
      ) : selected ? (
        <FactoryView replay={selected} timeMs={timeMs} />
      ) : (
        <AllFactoriesView replays={replays} timeMs={timeMs} durationMs={durationMs} onOpen={changeFabrica} />
      )}
    </div>
  );
}
