import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FactoryReplay } from './types/replay';
import ControlBar, { type Speed } from './components/ControlBar';
import AllFactoriesView from './components/AllFactoriesView';
import FactoryView from './components/FactoryView';
import { orderReplays, prdIds, replayKey } from './utils/replayEngine';
import { parseReplayFile } from './utils/validate';
import { downloadReceipt } from './utils/receiptCanvas';

const MSG_INVALIDO = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

function durationOf(bundle: FactoryReplay[], prd: string, fabrica: string): number {
  const rs = bundle.filter((r) => r.prd.id === prd);
  if (fabrica !== 'todas') {
    const r = rs.find((x) => x.factory.id === fabrica);
    if (r) return r.totalDurationMs;
  }
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}

export default function App() {
  const [bundle, setBundle] = useState<FactoryReplay[]>([]);
  const [prd, setPrd] = useState('');
  const [fabrica, setFabrica] = useState('todas');
  const [timeMs, setTimeMsState] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [loaded, setLoaded] = useState(false);
  const [alerta, setAlerta] = useState(false);

  const timeRef = useRef(0);
  const alertaTimer = useRef<number | undefined>(undefined);

  const setTime = useCallback((v: number) => {
    timeRef.current = v;
    setTimeMsState(v);
  }, []);

  const prds = useMemo(
    () =>
      prdIds(bundle).map((id) => ({
        id,
        nombre: bundle.find((r) => r.prd.id === id)!.prd.nombre,
      })),
    [bundle],
  );
  const prdReplays = useMemo(() => orderReplays(bundle.filter((r) => r.prd.id === prd)), [bundle, prd]);
  const selected = fabrica === 'todas' ? null : prdReplays.find((r) => r.factory.id === fabrica) ?? null;
  const durationMs = durationOf(bundle, prd, selected ? fabrica : 'todas');
  const durationRef = useRef(durationMs);
  durationRef.current = durationMs;

  // Carga inicial del bundle y aplicación de la URL (§4.4).
  useEffect(() => {
    let cancel = false;
    fetch('replays.json')
      .then((r) => r.json())
      .then((data: unknown) => {
        if (cancel) return;
        const rs = Array.isArray(data) ? (data as FactoryReplay[]) : [];
        setBundle(rs);
        if (rs.length) {
          const ids = prdIds(rs);
          const q = new URLSearchParams(window.location.search);
          const qp = q.get('prd');
          let p = ids[ids.length - 1];
          let f = 'todas';
          let t = 0;
          let play = true;
          if (qp !== null && ids.includes(qp)) {
            p = qp;
            const qf = q.get('fabrica');
            if (qf && qf !== 'todas' && rs.some((r) => r.prd.id === p && r.factory.id === qf)) f = qf;
            const dur = durationOf(rs, p, f);
            const n = Number(q.get('t'));
            t = Number.isFinite(n) ? Math.min(dur, Math.max(0, n)) : 0;
            play = q.get('play') !== '0';
          }
          setPrd(p);
          setFabrica(f);
          setTime(t);
          setIsPlaying(play);
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!cancel) setLoaded(true);
      });
    return () => {
      cancel = true;
    };
  }, [setTime]);

  // Reloj: rAF (§4.1). Se reinicia la marca de tiempo cada vez que cambia play/velocidad/duración.
  useEffect(() => {
    // Sin datos (duración 0) no hay reloj: un tick previo a la carga pisaría el `t` de la URL.
    if (!isPlaying || durationMs <= 0) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      const dur = durationRef.current;
      if (dur <= 0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const next = Math.min(dur, timeRef.current + delta * 60 * speed);
      setTime(next);
      if (next >= dur) {
        setIsPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, speed, durationMs, setTime]);

  const restart = (p: string, f: string) => {
    setPrd(p);
    setFabrica(f);
    setTime(0);
    setIsPlaying(true);
  };

  const onPrd = (id: string) => restart(id, 'todas');
  const onFabrica = (id: string) => restart(prd, id);

  const onTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (timeRef.current >= durationMs) setTime(0);
      setIsPlaying(true);
    }
  };

  const showAlerta = () => {
    window.clearTimeout(alertaTimer.current);
    setAlerta(true);
    alertaTimer.current = window.setTimeout(() => setAlerta(false), 5000);
  };

  const loadFile = useCallback(
    async (file: File) => {
      let text = '';
      try {
        text = await file.text();
      } catch {
        text = '';
      }
      const rs = parseReplayFile(text);
      if (!rs) {
        showAlerta();
        return;
      }
      window.clearTimeout(alertaTimer.current);
      setAlerta(false);
      setBundle((prev) => {
        const m = new Map(prev.map((r) => [replayKey(r), r]));
        for (const r of rs) m.set(replayKey(r), r);
        return Array.from(m.values());
      });
      if (rs.length === 1) restart(rs[0].prd.id, rs[0].factory.id);
      else restart(rs[0].prd.id, 'todas');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Arrastrar y soltar un .json sobre cualquier parte de la ventana.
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

  const onCopyLink = () => {
    const q = new URLSearchParams({
      prd,
      fabrica: selected ? fabrica : 'todas',
      t: String(Math.round(timeRef.current)),
      play: isPlaying ? '1' : '0',
    });
    const url = `${window.location.origin}${window.location.pathname}?${q.toString()}`;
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

  const onReceipt = () => downloadReceipt(selected, prdReplays);

  return (
    <div className="min-h-screen">
      <ControlBar
        prds={prds}
        fabricas={prdReplays.map((r) => ({ id: r.factory.id, nombre: r.factory.nombre }))}
        prd={prd}
        fabrica={selected ? fabrica : 'todas'}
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
        onCopyLink={onCopyLink}
        onReceipt={onReceipt}
      />
      {alerta && (
        <div
          data-testid="alerta-json"
          role="alert"
          className="m-4 flex items-start justify-between gap-3 rounded border border-[#F43F5E] bg-[#0F1117] px-4 py-2 text-sm text-[#F43F5E]"
        >
          <span className="wrap-any">{MSG_INVALIDO}</span>
        </div>
      )}
      <main>
        {prdReplays.length === 0 ? (
          <p className="p-4 text-sm text-[#94A3B8]">
            {loaded ? 'No hay réplicas cargadas. Usa «Cargar JSON» o suelta un archivo .json.' : 'Cargando…'}
          </p>
        ) : selected ? (
          <FactoryView replay={selected} timeMs={timeMs} />
        ) : (
          <AllFactoriesView replays={prdReplays} timeMs={timeMs} durationMs={durationMs} onOpen={onFabrica} />
        )}
      </main>
    </div>
  );
}
