# Contrato de interfaz observable · PRD 02 "Simulador de Caos: Datos vs. IA"

`PRD-02.md` es el contrato de producto y manda sobre este archivo. Este archivo solo fija cómo el evaluador independiente
observa la aplicación. No agrega funciones al producto.

El evaluador construye con `npm install && npx tsc --noEmit && npm run build`, sirve `dist/` en un servidor local y lo
prueba en Chromium (escritorio 1440x900 y móvil 390x844, también con `devicePixelRatio` 2), bloqueando toda solicitud
fuera del origen local.

## Controles (`ControlPanel.tsx`)
- `data-testid="slider-hype"`, `data-testid="slider-gobernanza"` y `data-testid="slider-alineacion"`: los tres
  `<input type="range" min=0 max=100>` de §5, en ese orden. Su valor es el parámetro actual.
- `data-testid="preset-caos"`, `data-testid="preset-burocracia"` y `data-testid="preset-root"`: los tres botones de
  escenario, con el texto exacto de §5.
- `data-testid="descargar-radiografia"`: el botón "Descargar Radiografía PNG".

## KPIs en vivo (`LiveMetricsBar.tsx`)
- `data-testid="kpi-valor"`, `data-testid="kpi-alucinacion"` y `data-testid="kpi-friccion"`: su texto incluye el valor
  entero de `valueDeliveredPct`, `hallucinationRatePct` y `bottleneckRatePct`, seguido de `%`.
- `data-testid="regimen-nombre"`: texto exacto de `regimeName`; su color de texto computado es `regimeColor`.
- `data-testid="regimen-diagnostico"`: texto exacto de `regimeDiagnosis`.

## Simulación (`ParticleCanvas.tsx`)
- `data-testid="canvas-particulas"`: el `<canvas>` de la simulación. Lleva estos atributos, actualizados al menos cada
  500 ms mientras corre la animación:
  - `data-activas`: partículas activas en este momento (el PRD exige exactamente 140).
  - `data-frames`: cuadros dibujados desde el montaje (entero creciente).
  - `data-evaluadas`: partículas evaluadas en la barrera desde el último cambio de parámetros (cada partícula cuenta
    una sola vez por cruce).
  - `data-corruptas`, `data-bloqueadas` y `data-sanas`: cuántas de esas evaluaciones terminaron en cada estado. Las
    tres suman `data-evaluadas`.
  - Al cambiar cualquier parámetro (slider o preset), los cuatro contadores de evaluación vuelven a 0.
