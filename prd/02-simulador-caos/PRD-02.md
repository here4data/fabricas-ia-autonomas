# PRD 02 FINAL: "Simulador de Caos: Datos vs. IA" (v1.1 - Production Locked)

## 1. Arquitectura y Restricciones Duras
- **Nombre del producto:** Simulador de Caos: Datos vs. IA (UI: *¿Por qué fallan el 80% de los proyectos de IA?*).
- **Propósito:** Visualizador interactivo en tiempo real basado en física de partículas donde los usuarios ajustan 3 variables organizacionales (Hype de IA, Gobernanza de Datos y Alineación Ejecutiva) y observan cómo fluyen o colapsan las decisiones de negocio en pantalla. Incluye exportación de diagnóstico ejecutivo en PNG (`1080x1080`) para compartir en LinkedIn.
- **Cero Red y Cero Dependencias de Física:**
  - Single Page Application (SPA) 100% *client-side*. Prohibido realizar llamadas a APIs externas, cargar Google Fonts o usar backend.
  - **Sin librerías externas de física o gráficos** (prohibido `d3`, `matter-js`, `three`, `tsparticles`). La simulación corre en un `<canvas>` HTML5 nativo con `requestAnimationFrame` y matemáticas puras en TypeScript para garantizar 60 FPS estables y cero errores de compilación.
- **Stack Exacto (`package.json` con `"type": "module"`):**
  - `react`: `^18.3.1`
  - `react-dom`: `^18.3.1`
  - `lucide-react`: `^0.454.0`
  - DevDependencies: `vite` (`^5.4.10`), `@vitejs/plugin-react` (`^4.3.3`), `typescript` (`^5.6.3`), `tailwindcss` (`^3.4.14`), `postcss` (`^8.4.47`), `autoprefixer` (`^10.4.20`), `@types/react` (`^18.3.11`), `@types/react-dom` (`^18.3.1`).
- **Configuración Obligatoria en Raíz (Sintaxis ESM `export default`):**
  - `vite.config.ts`: Configurado con `plugins: [react()]` desde `@vitejs/plugin-react`.
  - `tailwind.config.js`: Debe incluir exactamente `content: ["./index.html", "./src/**/*.{ts,tsx}"]` para evitar el purgado de estilos en `npm run build`.
  - `tsconfig.json`: Standalone con `"target": "ES2020"`, `"moduleResolution": "bundler"`, `"jsx": "react-jsx"`, `"strict": true` (sin depender de `tsconfig.node.json`).

---

## 2. Estructura Exacta de Archivos
```text
├── index.html                  # Título: "Simulador de Caos: Datos vs. IA | Laboratorio Interactivo"
├── package.json
├── vite.config.ts
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── index.css               # Directivas Tailwind + estilos custom mínimos para inputs range
    ├── App.tsx                 # Layout principal: Canvas interactivo + Panel de Controles + KPIs en vivo
    ├── types/
    │   └── simulation.ts       # Interfaces estrictas de parámetros, partículas y diagnósticos
    ├── utils/
    │   ├── chaosEngine.ts      # Ecuaciones deterministas de KPIs, diagnóstico y paso de física
    │   └── exportReportPng.ts  # Generador nativo HTML5 Canvas (1080x1080 PNG) para LinkedIn
    └── components/
        ├── ParticleCanvas.tsx  # Canvas responsivo (ResizeObserver + DPR) con loop requestAnimationFrame
        ├── ControlPanel.tsx    # 3 sliders + 3 botones de escenarios preconfigurados
        └── LiveMetricsBar.tsx  # Indicadores en tiempo real: Valor Capturado, Alucinaciones, Deuda Técnica
```

---

## 3. Contratos de Datos (`src/types/simulation.ts`)
```typescript
export interface SimulationParams {
  aiHype: number;         // [0..100], inicial: 85 (Velocidad y volumen de iniciativas IA)
  dataGovernance: number; // [0..100], inicial: 20 (Calidad, linaje y limpieza del dato)
  alignment: number;      // [0..100], inicial: 35 (Alineación estratégica entre negocio y TI)
}

export interface LiveKPIs {
  valueDeliveredPct: number;   // [0..100] % de decisiones que generan ROI real
  hallucinationRatePct: number;// [0..100] % de decisiones corruptas/alucinaciones
  bottleneckRatePct: number;   // [0..100] % de decisiones frenadas por silos/burocracia
  regimeName: string;          // Nombre del estado organizacional actual
  regimeDiagnosis: string;     // Explicación ejecutiva de 1-2 líneas
  regimeColor: string;         // Hex color del régimen (#EF4444 | #F59E0B | #3B82F6 | #10B981)
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  state: 'healthy' | 'corrupted' | 'blocked';
  alpha: number;
  phase: number;
  evaluated: boolean; // Garantiza que la barrera en x = 48% evalúe la partícula una sola vez
}
```

---

## 4. Modelo Matemático y Reglas de Simulación (`src/utils/chaosEngine.ts`)

### 4.1. Cálculo Determinista de KPIs y Régimen (`calculateLiveKPIs(params: SimulationParams): LiveKPIs`)
Dado `H = params.aiHype / 100`, `G = params.dataGovernance / 100`, `A = params.alignment / 100`:
1. **Tasa de Alucinaciones / Caos (`hallucinationRatePct`):**
   - `rawChaos = Math.max(0, (H * 1.15 - G * 0.95) * 100)`
   - `hallucinationRatePct = Math.round(Math.min(95, rawChaos))`
2. **Tasa de Cuello de Botella / Parálisis (`bottleneckRatePct`):**
   - `rawBottleneck = Math.max(0, ((1 - A) * 0.65 + Math.max(0, G - H) * 0.45) * 100)`
   - `bottleneckRatePct = Math.round(Math.min(90, rawBottleneck))`
3. **Valor Real Capturado (`valueDeliveredPct`):**
   - `rawValue = (Math.min(H, G) * 0.55 + A * 0.45) * 100 - (hallucinationRatePct * 0.35)`
   - `valueDeliveredPct = Math.round(Math.max(2, Math.min(98, rawValue)))`
4. **Clasificación de Régimen (Evaluar en este orden estricto):**
   - **Caso 1 (`hallucinationRatePct >= 45`):**
     - `regimeName`: `"Teatro de IA y Alucinaciones"`
     - `regimeDiagnosis`: `"Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio."`
     - `regimeColor`: `"#EF4444"` (Red 500)
   - **Caso 2 (`bottleneckRatePct >= 50`):**
     - `regimeName`: `"Parálisis por Silos y Burocracia"`
     - `regimeDiagnosis`: `"Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas."`
     - `regimeColor`: `"#F59E0B"` (Amber 500)
   - **Caso 3 (`valueDeliveredPct >= 70 && hallucinationRatePct <= 15`):**
     - `regimeName`: `"Arquitectura ROOT Equilibrada"`
     - `regimeDiagnosis`: `"Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida."`
     - `regimeColor`: `"#10B981"` (Emerald 500)
   - **Caso 4 (Default / Cualquier otro valor):**
     - `regimeName`: `"Pilotos Aislados Sin Escala"`
     - `regimeDiagnosis`: `"Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal."`
     - `regimeColor`: `"#3B82F6"` (Blue 500)

### 4.2. Física de Partículas en Canvas (`ParticleCanvas.tsx`)
- **Topología Visual del Canvas (Flujo de Izquierda a Derecha):**
  - **Zona Izquierda (`x = 12%` del ancho):** Nodo emisor `"FUENTES DE DATOS"` (círculo pulsante `#3F3F46` con etiqueta). Emite continuamente hasta mantener exactamente **140 partículas** activas en pantalla.
  - **Zona Central (`x = 48%` del ancho):** Barrera/Filtro visual `"CAPA DE GOBERNANZA Y ARQUITECTURA"` (línea vertical punteada con grosor y opacidad proporcional a `dataGovernance`).
  - **Zona Derecha (`x = 88%` del ancho):** Nodo receptor `"IMPACTO EN NEGOCIO (ROI)"` (anillo luminoso cuyo brillo crece con `valueDeliveredPct`).
- **Comportamiento Determinista por Frame (`dt`):**
  - **Velocidad horizontal base:** `vx = 1.2 + (aiHype / 100) * 3.8` px/frame.
  - **Turbulencia vertical:** `vy = Math.sin(particle.phase + time * 0.05) * ((100 - alignment) / 25)`.
  - **Evaluación Única al Cruzar `x >= width * 0.48`:** Si `!particle.evaluated`, marcar `particle.evaluated = true` inmediatamente y ejecutar una sola tirada `const roll = Math.random() * 100`:
    - Si `roll < kpis.hallucinationRatePct`: muta a `state = 'corrupted'` (color `#EF4444`), duplica su turbulencia aleatoria y se desvía hacia arriba/abajo fuera del nodo de negocio, desvaneciéndose (`alpha -= 0.02`).
    - Si no, y `roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5`: muta a `state = 'blocked'` (color `#F59E0B`), rebota hacia atrás (`vx = -Math.abs(vx) * 0.5`) y se desvanece (`alpha -= 0.025`).
    - De lo contrario: permanece `state = 'healthy'` (color `#10B981`), se alinea suavemente hacia el centro vertical del nodo `"IMPACTO EN NEGOCIO"`.
  - **Reciclaje Limpio:** Cuando `particle.alpha <= 0`, `particle.x >= width * 0.88`, `particle.x < 0`, `particle.y < 0` o `particle.y > height`, reiniciar la partícula en `x = width * 0.12`, `y = height * (0.25 + Math.random() * 0.5)`, `state = 'healthy'`, `alpha = 1`, `evaluated = false`.
- **Responsividad:** Usar `ResizeObserver` en el contenedor del canvas y multiplicar dimensiones internas por `window.devicePixelRatio || 1` para nitidez total en pantallas Retina y móviles.

---

## 5. Especificación UI/UX y Escenarios Preconfigurados (`ControlPanel.tsx`)
- **Estética:** Dark Mode limpio estilo Linear/Vercel (`#09090B` fondo, `#18181B` paneles, `#27272A` bordes).
- **3 Botones de Escenarios Rápidos (1 clic para efecto "Wow" inmediato):**
  1. `"Caos Hype IA"` -> `{ aiHype: 95, dataGovernance: 15, alignment: 25 }`
  2. `"Burocracia Lenta"` -> `{ aiHype: 25, dataGovernance: 85, alignment: 20 }`
  3. `"Equilibrio ROOT"` -> `{ aiHype: 80, dataGovernance: 85, alignment: 90 }`
- **3 Sliders Interactivos (`<input type="range" min={0} max={100} />`):**
  1. `Velocidad e Inversión en IA (Hype)` — Valor inicial: `85%`
  2. `Gobernanza y Calidad del Dato` — Valor inicial: `20%`
  3. `Alineación Ejecutiva (Negocio + TI)` — Valor inicial: `35%`
  *(Nota: Iniciar por defecto en `85 / 20 / 35` garantiza que apenas el usuario abra la web vea partículas rojas chocando y dispersándose — movimiento inmediato en los primeros 2 segundos).*
- **Acción Viral:** Botón primario `"Descargar Radiografía PNG"` en la esquina superior derecha o debajo de los controles.

---

## 6. Generador de Radiografía Compartible (`src/utils/exportReportPng.ts`)
- Crea un `<canvas width="1080" height="1080">` en memoria usando exclusivamente `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
- **Elementos obligatorios del PNG (`radiografia-datos-ia.png`):**
  1. Fondo `#09090B` con tarjeta interior `#18181B` (`x=48, y=48, w=984, h=984`, borde `#27272A`).
  2. Encabezado `y=130`: `"SIMULADOR DE ARQUITECTURA DE DATOS E IA"`.
  3. Título del Régimen detectado (`y=230`, `44px` bold en `kpis.regimeColor`): `kpis.regimeName`.
  4. Diagnóstico (`y=300`, `24px` `#D4D4D8`, con ajuste de línea automático a máximo 880px de ancho): `kpis.regimeDiagnosis`.
  5. Bloque de 3 KPIs grandes en tarjetas (`y=430..610`):
     - `ROI Capturado`: `${kpis.valueDeliveredPct}%` (`#10B981`)
     - `Tasa de Caos/Alucinación`: `${kpis.hallucinationRatePct}%` (`#EF4444`)
     - `Fricción por Silos`: `${kpis.bottleneckRatePct}%` (`#F59E0B`)
  6. Resumen de parámetros configurados (`y=690..830`): Barras mostrando `Inversión IA: ${params.aiHype}%`, `Gobernanza Dato: ${params.dataGovernance}%`, `Alineación Liderazgo: ${params.alignment}%`.
  7. Pie de página (`y=950`): `"Simula tu organización antes de escalar IA."`.

---

## 7. Criterios de Aceptación (Definition of Done)
1. `npm run build` compila con `0` errores de TypeScript (`strict: true`) y `0` advertencias críticas.
2. Al abrir la aplicación, la simulación arranca automáticamente en estado de caos (`85 / 20 / 35`) mostrando 140 partículas animadas a 60 FPS sin necesidad de hacer clic.
3. Mover cualquiera de los 3 sliders o hacer clic en los 3 presets actualiza instantáneamente tanto el comportamiento físico de las partículas como los KPIs y el diagnóstico.
4. Al hacer clic en `"Descargar Radiografía PNG"`, se descarga una imagen PNG válida de `1080x1080` píxeles con los valores exactos de la simulación actual.