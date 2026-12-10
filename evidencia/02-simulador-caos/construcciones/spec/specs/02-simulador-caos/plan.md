# Plan técnico

## Arquitectura
- Vite 5 + React 18 + TS strict + Tailwind 3. Estructura de archivos exactamente la de PRD §2.
- Estado único `params` en `App.tsx`; `kpis = calculateLiveKPIs(params)` (useMemo). Se pasa a `ControlPanel`, `LiveMetricsBar`, `ParticleCanvas` y al exportador.
- `chaosEngine.ts`: `calculateLiveKPIs`, `createParticle`/`recycleParticle`, `stepParticle` (paso de física; devuelve el resultado de evaluación si ocurre) y constantes de zonas.
- `ParticleCanvas.tsx`: loop rAF; refs para partículas, kpis y params (sin reiniciar el loop al cambiar parámetros). Contadores de evaluación en un ref; se reinician en `useLayoutEffect` al cambiar params (lógica, no solo UI). Atributos `data-*` escritos directamente en el DOM cada ~200 ms y también tras el reinicio.
- Evaluación: `evaluated` se marca al cruzar `x >= 0.48·w`; una tirada; los contadores se incrementan en esa tirada.
- Velocidad normalizada por `dt` (referencia 60 FPS, tope de 3 cuadros) para respetar los px/frame del PRD.
- `exportReportPng.ts`: canvas en memoria 1080x1080, descarga vía Blob + `<a download>`.

## Decisiones
- Partículas iniciales distribuidas entre x=12 % y 46 % para movimiento inmediato; las 140 se mantienen siempre (reciclaje en sitio).
- "Deuda Técnica" (PRD §2) es el tercer indicador de `LiveMetricsBar`, mapeado a `bottleneckRatePct` (testid `kpi-friccion`).

## Trazabilidad
RF-03→chaosEngine; RF-04/05/06→ParticleCanvas; RF-07/08/09→ControlPanel; RF-10→exportReportPng; RF-11→LiveMetricsBar.
