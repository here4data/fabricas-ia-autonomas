import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AllFactoriesView from './components/AllFactoriesView';
import ControlBar from './components/ControlBar';
import FactoryView from './components/FactoryView';
import type { FactoryReplay } from './types/replay';
import { downloadReceipt } from './utils/receiptCanvas';
import { advance, computeAll, computeView, durationOf, lastPrdId, orderFactories, replayKey } from './utils/replayEngine';
import type { Speed } from './utils/replayEngine';
import { parseLoaded, isValidReplay } from './utils/validate';

const ALERT_TEXT = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

function mergeBundle(bundle: FactoryReplay[], incoming: FactoryReplay[]): FactoryReplay[] {
  const out = [...bundle];
  for (const r of incoming) {
    const i = out.findIndex((x) => replayKey(x) === replayKey(r));
    if (i >= 0) out[i] = r;
    else out.push(r);
  }
  return out;
}

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [status, setStatus] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [timeMs, setTimeMsState] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [alerta, setAlerta] = useState(false);

  const timeRef = useRef(0);
  const speedRef = useRef<Speed>(2);
  const durRef = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const alertTimer = useRef<number | undefined>(undefined);

  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeMsState(t);
  }, []);

  // --- datos derivados
  const prdReplays = useMemo(() => bundle.filter((r) => r.prd.id === prdId), [bundle, prdId]);
  const ordered = useMemo(() => orderFactories(prdReplays), [prdReplays]);
  const single = fabrica === 'todas' ? null : ordered.find((r) => r.factory.id === fabrica) ?? null;
  const durationMs = single ? single.totalDurationMs : durationOf(prdReplays);
  durRef.current = durationMs;
  speedRef.current = speed;

  const prds = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of bundle) if (!m.has(r.prd.id)) m.set(r.prd.id, r.prd.nombre);
    return [...m.entries()].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }, [bundle]);

  // --- carga inicial + enlace compartible (no cuenta como cambio de selección)
  useEffect(() => {
    let cancelled = false;
    fetch('replays.json')
      .then((res) => {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      })
      .then((data: unknown) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? (data.filter(isValidReplay) as FactoryReplay[]) : [];
        setBundle(list);
        const params = new URLSearchParams(window.location.search);
        const wanted = params.get('prd');
        const hasPrd = wanted !== null && list.some((r) => r.prd.id === wanted);
        const prd = hasPrd ? (wanted as string) : lastPrdId(list) ?? '';
        let fab = 'todas';
        let t = 0;
        let play = true;
        if (hasPrd) {
          const inPrd = list.filter((r) => r.prd.id === prd);
          const f = params.get('fabrica');
          const found = f !== null && f !== 'todas' ? inPrd.find((r) => r.factory.id === f) : undefined;
          if (found) fab = found.factory.id;
          const dur = found ? found.totalDurationMs : durationOf(inPrd);
          const raw = params.get('t');
          const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
          t = Number.isFinite(n) ? Math.min(dur, Math.max(0, n)) : 0;
          play = params.get('play') !== '0';
        }
        setPrdId(prd);
        setFabrica(fab);
        setTime(t);
        setIsPlaying(play);
        setStatus('listo');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [setTime]);

  // --- reloj
  useEffect(() => {
    if (!isPlaying || status !== 'listo') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      if (durRef.current <= 0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const next = advance(timeRef.current, delta, speedRef.current, durRef.current);
      if (next !== timeRef.current) setTime(next);
      if (next >= durRef.current) {
        setIsPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, status, setTime]);

  // --- selección: siempre reinicia tiempo y play
  const select = useCallback(
    (prd: string, fab: string) => {
      setPrdId(prd);
      setFabrica(fab);
      setTime(0);
      setIsPlaying(true);
    },
    [setTime],
  );

  const onPrd = (id: string) => select(id, 'todas');
  const onFabrica = (id: string) => select(prdId, id);

  const onTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (timeRef.current >= durationMs) setTime(0);
      setIsPlaying(true);
    }
  };

  // --- carga de JSON
  const showAlert = useCallback(() => {
    window.clearTimeout(alertTimer.current);
    setAlerta(true);
    alertTimer.current = window.setTimeout(() => setAlerta(false), 5000);
  }, []);

  const loadText = useCallback(
    (text: string) => {
      const reps = parseLoaded(text);
      if (!reps) {
        showAlert();
        return;
      }
      const isArray = text.trimStart().startsWith('[');
      setBundle((b) => mergeBundle(b, reps));
      setStatus('listo');
      select(reps[0].prd.id, isArray ? 'todas' : reps[0].factory.id);
    },
    [select, showAlert],
  );

  const loadFiles = useCallback(
    (files: FileList | File[] | null) => {
      const f = files && files[0];
      if (!f) return;
      f.text().then(loadText, showAlert);
    },
    [loadText, showAlert],
  );

  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      loadFiles(e.dataTransfer?.files ?? null);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [loadFiles]);

  const onCopy = () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    const q = new URLSearchParams({
      prd: prdId,
      fabrica,
      t: String(Math.round(timeRef.current)),
      play: isPlaying ? '1' : '0',
    });
    const text = url.toString() + '?' + q.toString();
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* sin portapapeles */
      }
      ta.remove();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(fallback);
    else fallback();
  };

  const onReceipt = () => {
    if (single) downloadReceipt([single], single);
    else downloadReceipt(ordered, null);
  };

  const content = () => {
    if (status === 'cargando') return <p className="p-4 text-slate-400">Cargando réplicas…</p>;
    if (ordered.length === 0)
      return (
        <p className="p-4 text-slate-400">
          {status === 'error'
            ? 'No se pudo cargar replays.json. Usa «Cargar JSON» o suelta un archivo .json sobre la ventana.'
            : 'No hay réplicas. Usa «Cargar JSON» o suelta un archivo .json sobre la ventana.'}
        </p>
      );
    if (single) return <FactoryView replay={single} view={computeView(single, timeMs)} />;
    return (
      <AllFactoriesView
        items={computeAll(ordered, timeMs)}
        durationMs={durationMs}
        onOpen={(id) => select(prdId, id)}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#E2E8F0]">
      <ControlBar
        prds={prds}
        prdId={prdId}
        fabrica={single ? fabrica : 'todas'}
        factories={ordered.map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }))}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={timeMs}
        durationMs={durationMs}
        onPrd={onPrd}
        onFabrica={onFabrica}
        onTogglePlay={onTogglePlay}
        onSpeed={setSpeed}
        onSeek={setTime}
        onLoad={loadFiles}
        onCopy={onCopy}
        onReceipt={onReceipt}
        fileInputRef={fileRef}
      />
      {alerta && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="mx-3 mt-3 flex items-start justify-between gap-3 rounded border border-[#F43F5E] bg-[#F43F5E]/10 px-3 py-2 text-sm text-[#F43F5E] md:mx-4"
        >
          <span className="[overflow-wrap:anywhere]">{ALERT_TEXT}</span>
        </div>
      )}
      <main className="p-3 md:p-4">{content()}</main>
    </div>
  );
}
