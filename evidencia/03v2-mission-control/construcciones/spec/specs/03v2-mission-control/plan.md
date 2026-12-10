# Plan técnico — Mission Control

## Arquitectura
- Vite 5 (`base: './'`, sin chunks dinámicos, `inlineDynamicImports`-equivalente: no se usa `import()`), React 18, TS strict, Tailwind 3 (+postcss, autoprefixer), lucide-react opcional (no se usa).
- `src/types/replay.ts`: tipos §3.1.
- `src/utils/replayEngine.ts`: funciones puras `computeView`, `computeAll`, `orderFactories`, `formatClock`, `sortPrds`, `parseUrlState`, `buildUrl`, `clamp`, formatos numéricos.
- `src/utils/validate.ts`: `isValidReplay`, `parseLoaded` (JSON.parse seguro).
- `src/utils/receiptCanvas.ts`: dibuja 1080×1080 con ajuste de texto (medición + partido en líneas/escala) y descarga.
- `App.tsx`: estado (`bundle`, `prdId`, `fabricaId`, `timeMs`, `isPlaying`, `speed`, `alerta`), loop rAF, carga/arrastre, URL.
- Componentes: `ControlBar`, `AllFactoriesView`, `FactoryView`, `StagePipeline`.

## Decisiones
1. **Reloj**: rAF con `deltaRealMs` desde el frame anterior; el estado `timeMs` se guarda en ref + state. Al llegar a la duración: `isPlaying=false`. Cambios de selección reinician en la lógica (setters únicos `selectPrd`, `selectFabrica`, `applyLoaded`), no solo en la UI. Al cambiar de vista `timeMs` se acota por la lógica de reinicio a 0.
2. **Duración** derivada: fábrica → `totalDurationMs`; todas → máximo del PRD. Scrubber `max=durationMs`.
3. **Play al final** vuelve a 0 y juega.
4. **URL**: se aplica una vez al cargar (tras fetch), no cuenta como cambio. `copiar-enlace` usa `navigator.clipboard` con respaldo `execCommand`.
5. **Validación**: se valida antes de tocar estado; el banner es un único estado con temporizador reiniciado (clearTimeout) por cada carga inválida.
6. **Drop**: listeners `dragover`/`drop` en `window`.
7. **Layout**: barra `h-16` a ≥768 px con `flex-nowrap`; móvil con filas ordenadas según §5.2 mediante `flex-wrap` y `order`/bloques `w-full`. `overflow-wrap:anywhere` global en textos largos. Tabla en contenedor `overflow-x-auto`.
8. **Pipeline SVG**: layout generado de datos; ancho medido con `ResizeObserver` (5 por fila en escritorio, 1 en móvil); etiquetas partidas en líneas por palabra con altura dinámica.
9. **Empaquetado**: build estándar; sin imports dinámicos, `cssCodeSplit:false`.

## Trazabilidad
R1,R2 → vite.config/package; R3 → types; R5,R6 → validate+App; R7,R8,R11 → App+engine; R9,R10 → engine; R12,R13 → ControlBar; R14 → AllFactoriesView; R15 → FactoryView/StagePipeline; R16 → receiptCanvas.
