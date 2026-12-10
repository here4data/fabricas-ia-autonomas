import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import ControlBar from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';
import { replayKey, sortFactories } from './utils/replayEngine';
import { parseReplayFile, isValidReplay } from './utils/validate';
import { downloadCanvas, drawAllReceipt, drawFactoryReceipt, filenameFor } from './utils/receiptCanvas';

type Speed = 1 | 2 | 5 | 10;
const ALERT_TEXT = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

function prdIdsOf(bundle: FactoryReplay[]): string[] {
  return [...new Set(bundle.map((r) => r.prd.id))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function durationOf(rs: FactoryReplay[], fabrica: string): number {
  if (fabrica !== 'todas') {
    const r = rs.find((x) => x.factory.id === fabrica);
    if (r) return r.totalDurationMs;
  }
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}

function useMobile() {
  const [m, setM] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)');
    const h = () => setM(q.matches);
    q.addEventListener('change', h);
    return () => q.removeEventListener('change', h);
  }, []);
  return m;
}

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [speed, setSpeedState] = useState<Speed>(2);
  const [isPlaying, setIsPlayingState] = useState(true);
  const [timeMs, setTimeState] = useState(0);
  const [alerta, setAlerta] = useState(false);
  const mobile = useMobile();

  const timeRef = useRef(0);
  const playRef = useRef(true);
  const speedRef = useRef<Speed>(2);
  const durRef = useRef(0);
  const bundleRef = useRef<FactoryReplay[]>([]);
  const alertTimer = useRef<number | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);

  const setTime = useCallback((v: number) => {
    timeRef.current = v;
    setTimeState(v);
  }, []);
  const setPlaying = useCallback((v: boolean) => {
    playRef.current = v;
    setIsPlayingState(v);
  }, []);
  const setSpeed = useCallback((v: Speed) => {
    speedRef.current = v;
    setSpeedState(v);
  }, []);

  const prdReplays = useMemo(() => sortFactories(bundle.filter((r) => r.prd.id === prdId)), [bundle, prdId]);
  const durationMs = useMemo(() => durationOf(prdReplays, fabrica), [prdReplays, fabrica]);
  durRef.current = durationMs;
  bundleRef.current = bundle;

  // Carga inicial + enlace compartible
  useEffect(() => {
    let cancel = false;
    (async () => {
      let data: FactoryReplay[] = [];
      try {
        const res = await fetch('replays.json');
        const json = await res.json();
        if (Array.isArray(json)) data = json.filter(isValidReplay);
      } catch {
        data = [];
      }
      if (cancel) return;
      setBundle(data);
      bundleRef.current = data;
      const ids = prdIdsOf(data);
      let prd = ids.length ? ids[ids.length - 1] : '';
      let fab = 'todas';
      let t = 0;
      let play = true;
      const q = new URLSearchParams(window.location.search);
      const qp = q.get('prd');
      if (qp !== null && ids.includes(qp)) {
        prd = qp;
        const rs = data.filter((r) => r.prd.id === prd);
        const qf = q.get('fabrica');
        if (qf && qf !== 'todas' && rs.some((r) => r.factory.id === qf)) fab = qf;
        const dur = durationOf(rs, fab);
        const tn = Number(q.get('t'));
        t = q.get('t') !== null && q.get('t') !== '' && Number.isFinite(tn) ? Math.min(dur, Math.max(0, tn)) : 0;
        play = q.get('play') !== '0';
      }
      durRef.current = durationOf(sortFactories(data.filter((x) => x.prd.id === prd)), fab);
      setPrdId(prd);
      setFabrica(fab);
      timeRef.current = t;
      setTimeState(t);
      setPlaying(play);
      setLoaded(true);
    })();
    return () => {
      cancel = true;
    };
  }, [setPlaying]);

  // Reloj
  useEffect(() => {
    let raf = 0;
    let last: number | null = null;
    const frame = (now: number) => {
      if (playRef.current) {
        if (last !== null) {
          const delta = now - last;
          const dur = durRef.current;
          if (dur <= 0) {
            last = now;
            raf = requestAnimationFrame(frame);
            return;
          }
          const next = Math.min(dur, timeRef.current + delta * 60 * speedRef.current);
          if (next !== timeRef.current) {
            timeRef.current = next;
            setTimeState(next);
          }
          if (next >= dur) {
            playRef.current = false;
            setIsPlayingState(false);
          }
        }
        last = now;
      } else {
        last = null;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const showAlert = useCallback(() => {
    window.clearTimeout(alertTimer.current);
    setAlerta(true);
    alertTimer.current = window.setTimeout(() => setAlerta(false), 5000);
  }, []);
  const closeAlert = useCallback(() => {
    window.clearTimeout(alertTimer.current);
    setAlerta(false);
  }, []);
  useEffect(() => () => window.clearTimeout(alertTimer.current), []);

  const handleFile = useCallback(
    async (file: File) => {
      let text: string;
      try {
        text = await file.text();
      } catch {
        showAlert();
        return;
      }
      const parsed = parseReplayFile(text);
      if (!parsed) {
        showAlert();
        return;
      }
      closeAlert();
      const map = new Map(bundleRef.current.map((r) => [replayKey(r), r]));
      for (const r of parsed.replays) map.set(replayKey(r), r);
      const next = [...map.values()];
      bundleRef.current = next;
      setBundle(next);
      const first = parsed.replays[0];
      const fab = parsed.isArray ? 'todas' : first.factory.id;
      durRef.current = durationOf(
        next.filter((r) => r.prd.id === first.prd.id),
        fab,
      );
      setPrdId(first.prd.id);
      setFabrica(fab);
      setTime(0);
      setPlaying(true);
    },
    [showAlert, closeAlert, setTime, setPlaying],
  );

  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) void handleFile(f);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [handleFile]);

  const changePrd = (id: string) => {
    durRef.current = durationOf(
      bundleRef.current.filter((r) => r.prd.id === id),
      'todas',
    );
    setPrdId(id);
    setFabrica('todas');
    setTime(0);
    setPlaying(true);
  };
  const changeFabrica = (id: string) => {
    durRef.current = durationOf(prdReplays, id);
    setFabrica(id);
    setTime(0);
    setPlaying(true);
  };
  const togglePlay = () => {
    if (playRef.current) {
      setPlaying(false);
    } else {
      if (timeRef.current >= durRef.current) setTime(0);
      setPlaying(true);
    }
  };

  const copyLink = async () => {
    const q = new URLSearchParams({
      prd: prdId,
      fabrica,
      t: String(Math.round(timeRef.current)),
      play: playRef.current ? '1' : '0',
    });
    const url = `${window.location.origin}${window.location.pathname}?${q.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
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
    }
  };

  const receipt = () => {
    if (fabrica === 'todas') {
      if (!prdReplays.length) return;
      downloadCanvas(drawAllReceipt(prdReplays), filenameFor(prdId, 'todas'));
    } else {
      const r = prdReplays.find((x) => x.factory.id === fabrica);
      if (r) downloadCanvas(drawFactoryReceipt(r), filenameFor(prdId, fabrica));
    }
  };

  const prds = prdIdsOf(bundle).map((id) => ({ id, nombre: bundle.find((r) => r.prd.id === id)?.prd.nombre ?? id }));
  const single = fabrica !== 'todas' ? prdReplays.find((r) => r.factory.id === fabrica) : undefined;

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
        onPrd={changePrd}
        onFabrica={changeFabrica}
        onTogglePlay={togglePlay}
        onSpeed={setSpeed}
        onScrub={(v) => setTime(Math.min(durRef.current, Math.max(0, v)))}
        onLoadClick={() => fileInput.current?.click()}
        onFile={(f) => void handleFile(f)}
        onCopy={() => void copyLink()}
        onReceipt={receipt}
        fileInputRef={fileInput}
      />
      {alerta && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="mx-4 mt-3 flex items-start justify-between gap-3 rounded-md border border-[#F43F5E] bg-[#0F1117] px-3 py-2 text-sm text-[#F43F5E]"
        >
          <span className="wrap-any">{ALERT_TEXT}</span>
          <button onClick={closeAlert} aria-label="Cerrar" className="shrink-0">
            ✕
          </button>
        </div>
      )}
      <main className="p-4">
        {!loaded ? (
          <p className="text-slate-400">Cargando…</p>
        ) : prdReplays.length === 0 ? (
          <p className="text-slate-400">Sin réplicas. Usa «Cargar JSON» o suelta un archivo .json.</p>
        ) : single ? (
          <FactoryView replay={single} timeMs={timeMs} mobile={mobile} />
        ) : (
          <AllFactoriesView
            replays={prdReplays}
            timeMs={timeMs}
            durationMs={durationMs}
            onOpen={changeFabrica}
          />
        )}
      </main>
    </div>
  );
}
