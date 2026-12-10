import { useCallback, useEffect, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import ControlBar from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';
import {
  advance, buildUrl, durationOf, parseUrl, prdIds, replayKey, replaysOfPrd,
} from './utils/replayEngine';
import { JSON_ERROR, parseLoadedFile } from './utils/validate';
import { downloadCanvas, renderAllReceipt, renderFactoryReceipt } from './utils/receiptCanvas';

function useMobile() {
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
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [ready, setReady] = useState(false);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 5 | 10>(2);
  const [timeMs, setTimeMs] = useState(0);
  const [alertSeq, setAlertSeq] = useState(0);
  const mobile = useMobile();

  const timeRef = useRef(0);
  const speedRef = useRef(speed);
  const durRef = useRef(0);
  speedRef.current = speed;

  const setTime = useCallback((v: number) => { timeRef.current = v; setTimeMs(v); }, []);

  const prdReplays = replaysOfPrd(bundle, prdId);
  const current = fabrica === 'todas' ? null : prdReplays.find((r) => r.factory.id === fabrica) ?? null;
  const durationMs = current ? current.totalDurationMs : durationOf(prdReplays);
  durRef.current = durationMs;

  // Carga inicial del bundle + aplicación de la URL (no cuenta como cambio de selección).
  useEffect(() => {
    let cancelled = false;
    fetch('replays.json')
      .then((r) => r.json())
      .then((data: FactoryReplay[]) => {
        if (cancelled) return;
        const b = Array.isArray(data) ? data : [];
        const u = parseUrl(window.location.search, b);
        setBundle(b);
        setPrdId(u.prd);
        setFabrica(u.fabrica);
        setTime(u.t);
        setIsPlaying(u.play);
        setReady(true);
      })
      .catch(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [setTime]);

  // Reloj.
  useEffect(() => {
    if (!isPlaying || !ready) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      const next = advance(timeRef.current, delta, speedRef.current, durRef.current);
      timeRef.current = next;
      setTimeMs(next);
      if (next >= durRef.current) { setIsPlaying(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, ready]);

  // Banner de JSON inválido: 5 s, un único banner que se reinicia.
  useEffect(() => {
    if (alertSeq === 0) return;
    const id = setTimeout(() => setAlertSeq(0), 5000);
    return () => clearTimeout(id);
  }, [alertSeq]);

  const restart = () => { setTime(0); setIsPlaying(true); };

  const onPrd = (id: string) => { setPrdId(id); setFabrica('todas'); restart(); };
  const onFabrica = (id: string) => { setFabrica(id); restart(); };

  const onTogglePlay = () => {
    if (isPlaying) { setIsPlaying(false); return; }
    if (timeRef.current >= durRef.current) setTime(0);
    setIsPlaying(true);
  };

  const loadFile = useCallback(async (file: File) => {
    let text = '';
    try { text = await file.text(); } catch { /* se trata como inválido */ }
    const parsed = parseLoadedFile(text);
    if (!parsed) { setAlertSeq((s) => s + 1); return; }
    setBundle((prev) => {
      const map = new Map(prev.map((r) => [replayKey(r), r]));
      for (const r of parsed.replays) map.set(replayKey(r), r);
      return [...map.values()];
    });
    setAlertSeq(0);
    setPrdId(parsed.replays[0].prd.id);
    setFabrica(parsed.single ? parsed.replays[0].factory.id : 'todas');
    restart();
  }, [setTime]);

  const loadRef = useRef(loadFile);
  loadRef.current = loadFile;
  useEffect(() => {
    const over = (e: DragEvent) => { e.preventDefault(); };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) void loadRef.current(f);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('drop', drop); };
  }, []);

  const onCopy = async () => {
    const base = window.location.href.split(/[?#]/)[0];
    const url = buildUrl(base, { prd: prdId, fabrica, t: timeRef.current, play: isPlaying });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
      ta.remove();
    }
  };

  const onReceipt = () => {
    if (!prdReplays.length) return;
    if (current) {
      downloadCanvas(renderFactoryReceipt(current), `factory-replay-${current.prd.id}-${current.factory.id}.png`);
    } else {
      downloadCanvas(renderAllReceipt(prdReplays[0].prd.nombre, prdReplays), `factory-replay-${prdId}-todas.png`);
    }
  };

  const prds = prdIds(bundle).map((id) => ({ id, nombre: bundle.find((r) => r.prd.id === id)!.prd.nombre }));

  return (
    <div className="min-h-screen">
      <ControlBar
        prds={prds}
        prdId={prdId}
        fabricas={prdReplays.map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }))}
        fabrica={fabrica}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={timeMs}
        durationMs={durationMs}
        onPrd={onPrd}
        onFabrica={onFabrica}
        onTogglePlay={onTogglePlay}
        onSpeed={setSpeed}
        onScrub={setTime}
        onFile={(f) => void loadFile(f)}
        onCopy={() => void onCopy()}
        onReceipt={onReceipt}
      />
      {alertSeq > 0 && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="mx-3 mt-3 flex items-start justify-between gap-3 rounded border border-[#F43F5E] bg-[#F43F5E22] px-3 py-2 text-sm wrapany"
        >
          <span>{JSON_ERROR}</span>
          <button aria-label="Cerrar" className="whitespace-nowrap" onClick={() => setAlertSeq(0)}>×</button>
        </div>
      )}
      <main className="p-3 md:p-4">
        {!prdReplays.length ? null : current ? (
          <FactoryView replay={current} t={timeMs} mobile={mobile} />
        ) : (
          <AllFactoriesView replays={prdReplays} t={timeMs} durationMs={durationMs} onOpen={onFabrica} />
        )}
      </main>
    </div>
  );
}
