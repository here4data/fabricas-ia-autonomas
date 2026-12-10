import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import {
  addToBundle, advanceClock, buildShareUrl, computeAll, computeView, durationOf, listPrds,
  parseUrlState, replaysOfPrd, type Speed,
} from './utils/replayEngine';
import { MENSAJE_JSON_INVALIDO, parseReplayText } from './utils/validate';
import { downloadReceipt } from './utils/receiptCanvas';
import ControlBar from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [prdId, setPrdId] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [timeMs, setTimeMsState] = useState(0);
  const [isPlaying, setIsPlayingState] = useState(true);
  const [speed, setSpeedState] = useState<Speed>(2);
  const [alerta, setAlerta] = useState(false);

  const timeRef = useRef(0);
  const playRef = useRef(true);
  const speedRef = useRef<Speed>(2);
  const durRef = useRef(0);
  const alertTimer = useRef<number | undefined>(undefined);
  const bundleRef = useRef<FactoryReplay[]>([]);
  const selRef = useRef({ prdId: '', fabrica: 'todas' });
  const fileInput = useRef<HTMLInputElement>(null);

  const setTime = useCallback((v: number) => {
    timeRef.current = v;
    setTimeMsState(v);
  }, []);
  const setPlaying = useCallback((v: boolean) => {
    playRef.current = v;
    setIsPlayingState(v);
  }, []);
  const setSpeed = useCallback((v: Speed) => {
    speedRef.current = v;
    setSpeedState(v);
  }, []);

  const durationMs = useMemo(() => durationOf(bundle, prdId, fabrica), [bundle, prdId, fabrica]);
  durRef.current = durationMs;
  bundleRef.current = bundle;
  selRef.current = { prdId, fabrica };

  const select = useCallback((p: string, f: string) => {
    selRef.current = { prdId: p, fabrica: f };
    setPrdId(p);
    setFabrica(f);
    durRef.current = durationOf(bundleRef.current, p, f);
    setTime(0);
    setPlaying(true);
  }, [setTime, setPlaying]);

  const selectPrd = useCallback((p: string) => select(p, 'todas'), [select]);
  const selectFabrica = useCallback((f: string) => select(selRef.current.prdId, f), [select]);

  // Carga inicial del bundle y aplicación de la URL (no cuenta como cambio de selección).
  useEffect(() => {
    let cancel = false;
    fetch('replays.json')
      .then((r) => r.json())
      .then((data: FactoryReplay[]) => {
        if (cancel) return;
        const list = Array.isArray(data) ? data : [];
        const prds = listPrds(list);
        const fromUrl = parseUrlState(window.location.search, list);
        const p = fromUrl ? fromUrl.prdId : prds.length ? prds[prds.length - 1].id : '';
        const f = fromUrl ? fromUrl.fabrica : 'todas';
        bundleRef.current = list;
        selRef.current = { prdId: p, fabrica: f };
        durRef.current = durationOf(list, p, f);
        setBundle(list);
        setPrdId(p);
        setFabrica(f);
        setTime(fromUrl ? fromUrl.timeMs : 0);
        setPlaying(fromUrl ? fromUrl.isPlaying : true);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancel) setLoaded(true);
      });
    return () => {
      cancel = true;
    };
  }, [setTime, setPlaying]);

  // Reloj
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      if (playRef.current) {
        const next = advanceClock(timeRef.current, delta, speedRef.current, durRef.current);
        if (next !== timeRef.current) setTime(next);
        if (next >= durRef.current) {
          setPlaying(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, setTime, setPlaying]);

  const showAlert = useCallback(() => {
    window.clearTimeout(alertTimer.current);
    setAlerta(true);
    alertTimer.current = window.setTimeout(() => setAlerta(false), 5000);
  }, []);
  const closeAlert = useCallback(() => {
    window.clearTimeout(alertTimer.current);
    setAlerta(false);
  }, []);

  const loadText = useCallback((text: string) => {
    const parsed = parseReplayText(text);
    if (!parsed) {
      showAlert();
      return;
    }
    const merged = addToBundle(bundleRef.current, parsed.replays);
    const first = parsed.replays[0];
    const f = parsed.single ? first.factory.id : 'todas';
    bundleRef.current = merged;
    setBundle(merged);
    select(first.prd.id, f);
  }, [select, showAlert]);

  const loadFile = useCallback((file: File | undefined) => {
    if (!file) return;
    file.text().then(loadText, () => showAlert());
  }, [loadText, showAlert]);

  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      loadFile(e.dataTransfer?.files?.[0]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [loadFile]);

  const togglePlay = () => {
    if (playRef.current) {
      setPlaying(false);
    } else {
      if (timeRef.current >= durRef.current) setTime(0);
      setPlaying(true);
    }
  };

  const copyLink = () => {
    const url = buildShareUrl(window.location.href.split(/[?#]/)[0], {
      prdId, fabrica, timeMs: timeRef.current, isPlaying: playRef.current,
    });
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
      ta.remove();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).catch(fallback);
    else fallback();
  };

  const prdReplays = useMemo(() => replaysOfPrd(bundle, prdId), [bundle, prdId]);
  const prds = useMemo(() => listPrds(bundle), [bundle]);
  const single = fabrica !== 'todas' ? prdReplays.find((r) => r.factory.id === fabrica) : undefined;

  const receipt = () => {
    const prdNombre = prds.find((p) => p.id === prdId)?.nombre ?? prdId;
    if (single) void downloadReceipt({ kind: 'fabrica', replay: single });
    else void downloadReceipt({ kind: 'todas', prdId, prdNombre, replays: prdReplays });
  };

  return (
    <div className="min-h-screen" style={{ background: '#050507', color: '#E2E8F0' }}>
      <ControlBar
        prds={prds}
        prdId={prdId}
        fabrica={fabrica}
        factories={prdReplays}
        isPlaying={isPlaying}
        speed={speed}
        timeMs={timeMs}
        durationMs={durationMs}
        onPrd={selectPrd}
        onFabrica={selectFabrica}
        onTogglePlay={togglePlay}
        onSpeed={setSpeed}
        onScrub={setTime}
        onLoadClick={() => fileInput.current?.click()}
        onCopy={copyLink}
        onReceipt={receipt}
      />
      <input
        ref={fileInput}
        data-testid="input-json"
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          loadFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {alerta && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="mx-3 mt-3 flex items-start gap-3 rounded border px-3 py-2 text-sm"
          style={{ background: '#2A0F16', borderColor: '#F43F5E', color: '#FECDD3', overflowWrap: 'anywhere' }}
        >
          <span>{MENSAJE_JSON_INVALIDO}</span>
          <button type="button" aria-label="Cerrar" className="ml-auto shrink-0" onClick={closeAlert}>×</button>
        </div>
      )}
      <main className="p-3">
        {!loaded && <p>Cargando…</p>}
        {loaded && prdReplays.length === 0 && <p>No hay réplicas disponibles. Carga un JSON.</p>}
        {single ? (
          <FactoryView view={computeView(single, timeMs)} timeMs={timeMs} />
        ) : (
          prdReplays.length > 0 && (
            <AllFactoriesView
              views={computeAll(prdReplays, timeMs)}
              timeMs={timeMs}
              durationMs={durationMs}
              onOpen={selectFabrica}
            />
          )
        )}
      </main>
    </div>
  );
}
