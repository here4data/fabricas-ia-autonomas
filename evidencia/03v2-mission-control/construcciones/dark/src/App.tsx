import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import ControlBar from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';
import { downloadReceipt } from './utils/receiptCanvas';
import { durationOf, formatClock, listPrds, replayKey, sortFactories } from './utils/replayEngine';
import { MENSAJE_JSON_INVALIDO, parseLoadedJson } from './utils/validate';

type Speed = 1 | 2 | 5 | 10;

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [timeMs, setTimeMsState] = useState(0);
  const [alertId, setAlertId] = useState(0);
  const [copied, setCopied] = useState(false);
  const timeRef = useRef(0);
  const alertTimer = useRef<number | undefined>(undefined);
  const copiedTimer = useRef<number | undefined>(undefined);

  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeMsState(t);
  }, []);

  const prds = useMemo(() => (bundle ? listPrds(bundle) : []), [bundle]);
  const prdReplays = useMemo(
    () => (bundle ? sortFactories(bundle.filter((r) => r.prd.id === prdId)) : []),
    [bundle, prdId],
  );
  const single = fabrica === 'todas' ? null : prdReplays.find((r) => r.factory.id === fabrica) ?? null;
  const durationMs = single ? single.totalDurationMs : durationOf(prdReplays);

  // Carga inicial del bundle y aplicación de la URL (no cuenta como cambio de selección).
  useEffect(() => {
    let cancelled = false;
    fetch('replays.json')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('http'))))
      .then((data: FactoryReplay[]) => {
        if (cancelled) return;
        const list = listPrds(data);
        let prd = list.length ? list[list.length - 1].id : '';
        let fab = 'todas';
        let t = 0;
        let play = true;
        const q = new URLSearchParams(window.location.search);
        const qPrd = q.get('prd');
        if (qPrd !== null && list.some((p) => p.id === qPrd)) {
          prd = qPrd;
          const rs = data.filter((r) => r.prd.id === prd);
          const qf = q.get('fabrica');
          if (qf && qf !== 'todas' && rs.some((r) => r.factory.id === qf)) fab = qf;
          const dur = fab === 'todas' ? durationOf(rs) : rs.find((r) => r.factory.id === fab)!.totalDurationMs;
          const raw = q.get('t');
          const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
          t = Number.isFinite(n) ? Math.min(dur, Math.max(0, n)) : 0;
          play = q.get('play') !== '0';
        }
        setBundle(data);
        setPrdId(prd);
        setFabrica(fab);
        setTime(t);
        setIsPlaying(play);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [setTime]);

  // Reloj
  useEffect(() => {
    if (!isPlaying || durationMs <= 0) return;
    let raf = 0;
    let last = performance.now();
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

  const resetClock = useCallback(() => {
    setTime(0);
    setIsPlaying(true);
  }, [setTime]);

  const onPrd = (id: string) => {
    setPrdId(id);
    setFabrica('todas');
    resetClock();
  };
  const onFabrica = (id: string) => {
    setFabrica(id);
    resetClock();
  };
  const onPlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (timeRef.current >= durationMs) setTime(0);
      setIsPlaying(true);
    }
  };
  const onScrub = (ms: number) => {
    const t = Math.min(durationMs, Math.max(0, ms));
    setTime(t);
    if (t >= durationMs) setIsPlaying(false);
  };

  const showAlert = () => {
    window.clearTimeout(alertTimer.current);
    setAlertId((n) => n + 1);
    alertTimer.current = window.setTimeout(() => setAlertId(0), 5000);
  };
  const hideAlert = () => {
    window.clearTimeout(alertTimer.current);
    setAlertId(0);
  };

  const loadText = (text: string) => {
    const loaded = parseLoadedJson(text);
    if (!loaded) {
      showAlert();
      return;
    }
    hideAlert();
    const map = new Map<string, FactoryReplay>();
    for (const r of bundle ?? []) map.set(replayKey(r), r);
    for (const r of loaded) map.set(replayKey(r), r);
    setBundle([...map.values()]);
    setPrdId(loaded[0].prd.id);
    setFabrica(loaded.length === 1 ? loaded[0].factory.id : 'todas');
    resetClock();
  };
  const onFile = (file: File) => {
    file.text().then(loadText, () => showAlert());
  };

  const dropRef = useRef(onFile);
  dropRef.current = onFile;
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) dropRef.current(f);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  const onCopy = () => {
    const q = new URLSearchParams({
      prd: prdId,
      fabrica,
      t: String(Math.round(timeRef.current)),
      play: isPlaying ? '1' : '0',
    });
    const url = `${window.location.origin === 'null' ? 'file://' : window.location.origin}${window.location.pathname}?${q.toString()}`;
    const done = () => {
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1500);
    };
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* sin portapapeles */
      }
      ta.remove();
      done();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, fallback);
    else fallback();
  };

  const onReceipt = () => downloadReceipt(single ? [single] : prdReplays, prdId, single ? single.factory.id : 'todas');

  if (loadError) return <div className="p-6">No se pudieron cargar las réplicas.</div>;
  if (!bundle) return <div className="p-6 text-slate-400">Cargando…</div>;

  return (
    <div className="min-h-screen bg-[#050507] text-[#E2E8F0]">
      <ControlBar
        prds={prds}
        prdId={prdId}
        factories={prdReplays.map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }))}
        fabrica={single ? fabrica : 'todas'}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={timeMs}
        durationMs={durationMs}
        clock={formatClock(timeMs)}
        copied={copied}
        onPrd={onPrd}
        onFabrica={onFabrica}
        onPlay={onPlay}
        onSpeed={setSpeed}
        onScrub={onScrub}
        onFile={onFile}
        onCopy={onCopy}
        onReceipt={onReceipt}
      />
      {alertId > 0 && (
        <div
          key={alertId}
          data-testid="alerta-json"
          role="alert"
          className="mx-3 mt-3 flex items-start justify-between gap-3 rounded border border-rose-500 bg-rose-950 px-3 py-2 text-sm text-rose-100"
        >
          <span className="wrap-any">{MENSAJE_JSON_INVALIDO}</span>
          <button type="button" aria-label="Cerrar" onClick={hideAlert} className="shrink-0">
            ✕
          </button>
        </div>
      )}
      <main className="p-3">
        {single ? (
          <FactoryView replay={single} timeMs={timeMs} />
        ) : (
          <AllFactoriesView
            replays={prdReplays}
            timeMs={timeMs}
            durationMs={durationMs}
            onOpen={onFabrica}
          />
        )}
      </main>
    </div>
  );
}
