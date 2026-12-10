# Plan técnico: Sin Conexión

## Arquitectura
- `src/engine/random.ts`: `mulberry32` como función de paso puro sobre el estado interno `a` (fórmula exacta §4.6).
- `src/engine/runner.ts`: motor puro sin DOM. `Estado` público más campos internos `proximaX` y `rng` (estado del PRNG); `paso` descompone `ms` en subpasos ≤16 ms y devuelve un estado nuevo. Incluye `nuevo`, `nuevaPartida`, `alternarPausa`, `parsearSemilla`, `leerRecord`.
- `src/engine/controlador.ts`: estado vivo fuera de React: guarda estado, salto pendiente, agachado por teclado/táctil, instante `performance.now()` del choque y persistencia del récord. Lo comparten el bucle rAF, la entrada y `window.__juego`. Toda pulsación que transiciona se consume y el salto pendiente se limpia en cada transición (lógica, no solo visual).
- `src/render/dibujo.ts`: dibujo del canvas en unidades del mundo (vista 900×300 u, escala = ancho_canvas/900) con textos ajustados al ancho.
- `src/share/card.ts`: tarjeta 1080×1080 con `fillText` y descarga por `<a download>`.
- `src/App.tsx`: UI HTML (puntaje, récord, controles, botones), canvas, `ResizeObserver` para tamaño nítido, listeners de teclado/ratón/táctil/foco.
- `vite.config.ts`: `base './'`, un solo bundle JS y un CSS.

## Decisiones
- Entrada: teclado en `window`; clic con `click`; táctil con `touchstart/move/end` (salto/transición en `touchend` si el dedo no se movió >20 px; deslizar >20 px hacia abajo = agachado mientras dure el dedo). `touchend` hace `preventDefault` y además se ignora un `click` ≤800 ms tras un toque, para no contar dos veces.
- Modo manual: sin bucle del motor; sigue dibujando; no pausa por foco. `tecla('saltar')` en `jugando` guarda salto para el próximo `paso`; en `fin` aplica la espera real de 400 ms.
- Récord: inicial desde `localStorage`; se persiste cuando el motor entra en `fin`.
- Pruebas propias: `scripts/verificar-motor.mjs` (node con strip de tipos) contra un modelo independiente y el ejemplo del PRD (`seed=7`).

## Trazabilidad
R3–R9 → runner.ts/random.ts · R5,R15 → controlador.ts/App.tsx · R10 → controlador.ts · R11–R14 → App.tsx/dibujo.ts/css · R16 → DISENO.md · R17 → card.ts · R18 → controlador.ts.
