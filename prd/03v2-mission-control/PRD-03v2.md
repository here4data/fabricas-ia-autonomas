# PRD 03 v2 FINAL: "AI Factory Mission Control — Cómo trabaja cada fábrica" (v2.0 - Production Locked)

## 1. Resumen ejecutivo y arquitectura
- **Qué es:** un visor que reproduce, paso a paso y con sus tiempos reales, cómo construyó cada una de las 8 fábricas
  autónomas de IA los productos del programa (PRD 01, 02 y 03). A diferencia de la v1, que usaba 4 agentes
  genéricos, cada fábrica muestra **sus propias etapas** (Spec Kit: spec.md → plan.md → tasks.md → implement; BMAD:
  historia → sesión dev → 4 revisores → verify; mini-SWE-agent: bucle de pasos bash; etc.).
- **Acción principal:** elegir un PRD y ver las 8 fábricas lado a lado en el mismo reloj, o elegir una fábrica y ver
  su pipeline paso a paso.
- **Stack fijo:** Vite 5 + React 18 + TypeScript 5 (`strict: true`) + Tailwind CSS 3. Gráficos con SVG nativo y
  Canvas 2D nativo. Sin librerías de gráficos ni de estado. `lucide-react` permitido para íconos.
- **Sin red en ejecución.** Todos los datos vienen de `public/replays.json` o de archivos que el usuario carga.
- **Entrega como HTML único:** el build debe poder empaquetarse en un solo HTML que funcione desde `file://`: un
  solo bundle JS y un CSS sin chunks por import dinámico; `replays.json` vive en la raíz de `public/` y se lee con
  `fetch("replays.json")`. El orquestador empaqueta `dist/` y lo verifica; no hace falta ningún plugin.

## 2. Estructura de archivos
```
src/
  main.tsx                     # monta <App/>
  App.tsx                      # reloj, selección (PRD, fábrica), carga de JSON, enlace compartible
  types/replay.ts              # tipos de §3
  utils/replayEngine.ts        # funciones puras de §4 (sin React)
  utils/validate.ts            # validación de §3.3
  utils/receiptCanvas.ts       # recibo PNG de §6
  components/ControlBar.tsx    # barra superior (§5.1)
  components/AllFactoriesView.tsx  # vista "todas" (§5.3)
  components/FactoryView.tsx   # vista de una fábrica (§5.4)
  components/StagePipeline.tsx # pipeline SVG de etapas (§5.4)
public/replays.json            # 24 réplicas reales (insumo: no se modifica)
```

## 3. Contratos de datos (`src/types/replay.ts`)
### 3.1 Réplica (`factory-replay/2`)
```ts
export type EventKind = 'SESSION' | 'TOOL' | 'FILE' | 'CMD' | 'GATE' | 'EVAL' | 'VISUAL' | 'REPAIR' | 'WAIT';
export interface Stage { id: string; label: string; tipo: EventKind; }
export interface ReplayEvent {
  id: string; tMs: number; etapa: string; actor: string; tipo: EventKind; summary: string;
  rol?: string; filePath?: string; command?: string; candidato?: number; fallidos?: string[];
  veredicto?: 'PASS' | 'FAIL'; tokensDelta?: number; usdDelta?: number;
}
export interface FactoryReplay {
  schema: 'factory-replay/2';
  prd: { id: string; nombre: string };
  factory: { id: string; base: string; nombre: string; cliente: 'copilot' | 'claude'; modelo: string; etapas: Stage[] };
  startedAt: string; totalDurationMs: number; events: ReplayEvent[];
  resultado: { aceptada: boolean; curva: number[]; rechazosVisuales: number; minutos: number; usd: number | null; tokens: number };
}
```
Los eventos vienen ordenados por `tMs` (no decreciente). `tMs` es tiempo real desde el primer evento de esa réplica.

### 3.2 Bundle
`public/replays.json` es un arreglo de `FactoryReplay`. Clave de una réplica: `prd.id + "/" + factory.id`.

### 3.3 Validación de JSON cargado (`src/utils/validate.ts`)
Un objeto es una réplica válida si: `schema === 'factory-replay/2'`, `typeof prd?.id === 'string'`,
`typeof factory?.id === 'string'`, `Array.isArray(factory.etapas) && factory.etapas.length > 0`,
`typeof totalDurationMs === 'number' && totalDurationMs > 0`, `Array.isArray(events) && events.length > 0`,
`resultado` es un objeto, y cada evento tiene `id` string, `tMs` número ≥ 0 y `etapa` igual al `id` de alguna etapa
de `factory.etapas`.
Un archivo cargado es válido si es una réplica válida o un arreglo no vacío donde todas lo son. Si no es válido
(incluido JSON mal formado), se muestra el banner `alerta-json` con el texto exacto
`JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.` durante 5 s (un único banner: una nueva carga inválida lo reemplaza y reinicia los 5 s) y **nada cambia**: ni el
bundle, ni la selección, ni el tiempo, ni el estado de play/pausa. Se acepta soltar un `.json` sobre cualquier parte
de la ventana.
Si es válido, cada réplica se agrega al bundle en memoria (reemplaza la de misma clave) y se seleccionan su PRD y,
si es una sola réplica, su fábrica; si es un arreglo, la vista "todas" de su primer PRD. El tiempo vuelve a 0 y
arranca en play.

## 4. Motor determinista (`src/utils/replayEngine.ts`, funciones puras)
### 4.1 Reloj (`App.tsx`)
- Estado: `isPlaying` (inicia `true`), `speed: 1 | 2 | 5 | 10` (inicia `2`), `timeMs` (inicia `0`).
- **Compresión:** a 1x, 1 s real = 60 s de réplica. En cada `requestAnimationFrame`, si `isPlaying`:
  `timeMs = Math.min(durationMs, timeMs + deltaRealMs * 60 * speed)`.
- `durationMs` de la vista actual: en una fábrica, su `totalDurationMs`; en "todas", el **máximo** `totalDurationMs`
  de las réplicas del PRD elegido.
- Al llegar a `durationMs` se detiene (`isPlaying = false`). Play sobre una reproducción terminada vuelve a 0.
- Cambiar de PRD o de fábrica (incluido elegir `todas`) pone `timeMs = 0` y `isPlaying = true`. Cambiar de PRD
  selecciona `todas`. Aplicar la URL al cargar la página no cuenta como cambio (§4.4).

### 4.2 Estado de una réplica: `computeView(r: FactoryReplay, t: number): ReplayView`
- `visible = r.events.filter(e => e.tMs <= t)`; `latest = visible.at(-1) ?? null`.
- `activeStage = t >= r.totalDurationMs ? null : (latest ? latest.etapa : r.factory.etapas[0].id)`.
- `stageCounts[id]` = cantidad de eventos visibles con `etapa === id` (todas las etapas, 0 si ninguno).
- `stageStatus[id]` = `'activa'` si `id === activeStage`; si no, `'hecha'` si `stageCounts[id] > 0`; si no,
  `'pendiente'`.
- `tokens` = suma de `e.tokensDelta ?? 0` en `visible`. `usd` = suma de `e.usdDelta ?? 0` en `visible`.
- `archivos` = cantidad de `filePath` **distintos** entre los eventos visibles de tipo `FILE` que tienen `filePath`
  no vacío (los eventos `FILE` sin `filePath` no cuentan; hay muchos en los datos reales).
- `reparaciones` = cantidad de eventos visibles de tipo `REPAIR`.
- `fallosSuite` = cantidad de eventos visibles de tipo `EVAL` con `fallidos` definido y no vacío.
- `rechazosVisuales` = cantidad de eventos visibles de tipo `VISUAL` con `veredicto === 'FAIL'`.
- `log = visible.slice(-50).reverse()` (más reciente primero). El orden es el del arreglo: ante `tMs` iguales manda
  la posición en `events`; no se reordena.
- `progreso = Math.min(100, Math.round(t / r.totalDurationMs * 100))`. `terminada = t >= r.totalDurationMs`.

### 4.3 Vista "todas": `computeAll(rs: FactoryReplay[], t: number)`
Para cada réplica del PRD elegido, `computeView(r, t)` con el **mismo `t` absoluto** (no normalizado): así se ve quién
termina antes. Las réplicas se muestran en este orden de `factory.id`: `dark`, `spec`, `bmad`, `openspec`, `cc-sdd`,
`ralph`, `openhands`, `mini-swe`, y después cualquier otra en orden alfabético.

### 4.4 Enlace compartible
La URL admite `?prd=<prd.id>&fabrica=<factory.id|todas>&t=<ms>&play=<0|1>`. Al cargar: si `prd` no existe en el
bundle, se ignoran todos los parámetros (selección por defecto); si `fabrica` falta o no existe en ese PRD, se usa
`todas`; `t` se interpreta como número y se acota a `[0, durationMs]` (inválido = 0); `play=0` arranca en pausa y
cualquier otro valor o su ausencia, en play. El botón `copiar-enlace` copia al portapapeles la URL
actual con esos 4 parámetros. Sin parámetros: PRD = el último PRD del bundle por orden de `prd.id`, fábrica `todas`,
`t = 0`, en play.

## 5. Especificación visual y UI/UX
Paleta: fondo global `#050507`; paneles `#0F1117` con borde `1px solid #1E293B`; texto `#E2E8F0`. Color por tipo de
evento: `SESSION #38BDF8`, `TOOL #94A3B8`, `FILE #10B981`, `CMD #A78BFA`, `GATE #F59E0B`, `EVAL #22D3EE`,
`VISUAL #F472B6`, `REPAIR #F43F5E`, `WAIT #64748B`. Monoespaciada para métricas y comandos. Idioma: español.
Título del documento exacto: `AI Factory Mission Control | Cómo trabaja cada fábrica`.

### 5.1 Barra superior (`ControlBar.tsx`) — escritorio: una fila de 64 px
Izquierda: título `Mission Control` y los selectores `select-prd` (opciones: `prd.nombre` de cada PRD del bundle,
valor `prd.id`) y `select-fabrica` (opción `todas` con texto `Todas las fábricas`, más una por fábrica del PRD con
texto `factory.nombre`). Centro: play/pausa, `1x 2x 5x 10x`, scrubber (al menos 120 px de ancho) y reloj. El reloj muestra **solo**
`mm:ss` del tiempo de réplica, con segundos truncados y minutos totales sin tope de 59 (`125:07`); si se quiere
mostrar la duración total, va en otro elemento. Derecha: `Cargar JSON`, `Copiar enlace`, `Recibo PNG`. Todo cabe en
una fila de 64 px a 1440 px de ancho: los selects pueden ser angostos (su texto puede no verse entero dentro del
select cerrado), pero ningún botón ni etiqueta usa elipsis ni se corta.

### 5.2 Plegado móvil (390 x 844)
En < 768 px la barra se pliega en filas, en este orden: (1) título y `select-prd`; (2) `select-fabrica` a todo el
ancho; (3) play/pausa, las cuatro velocidades y el reloj; (4) scrubber a todo el ancho; (5) `Cargar JSON`, `Copiar
enlace` y `Recibo PNG` (pueden ocupar más de una fila). Las vistas se apilan en una columna. Los textos largos
(resúmenes, comandos, rutas sin espacios de más de 100 caracteres) parten palabra (`overflow-wrap: anywhere`); la
tabla comparativa puede desplazarse horizontalmente dentro de su propio contenedor. **Regla verificable:** en 390 px ningún control visible
sale del viewport ni de su contenedor, ninguno se superpone con otro elemento con `data-testid` y ningún texto de
control queda truncado.

### 5.3 Vista "todas" (`AllFactoriesView.tsx`)
- Un carril por réplica (`carril-<factory.id>`): nombre de la fábrica, `cliente · modelo`, etiqueta de la etapa
  activa, barra de progreso de **su** duración y marca `✓ terminó` cuando `terminada`. Clic en el carril abre la vista
  de esa fábrica.
- Línea de tiempo común: el ancho representa `durationMs` (el máximo); cada carril dibuja sus eventos visibles como
  marcas del color de su tipo en su posición `tMs / durationMs`.
- Tabla comparativa `tabla-comparativa` con una fila por réplica (`fila-<factory.id>`) y columnas: Fábrica, Minutos,
  Tokens, USD, Curva de fallos, Rechazos visuales, Resultado. Valores de `resultado` (finales, no dependen de `t`).
  Cada celda numérica lleva **solo el número**, sin unidad ni símbolo: minutos como `String(n)` de JS (`6`, `7.4`),
  tokens con o sin separador de miles, USD con 2 decimales y punto (`0.15`) o `sin precio` si es `null`; Resultado
  `Aceptada` o `No aceptada`.

### 5.4 Vista de una fábrica (`FactoryView.tsx`)
- **Pipeline de etapas (`StagePipeline.tsx`, SVG):** un nodo por etapa de `factory.etapas`, en su orden, conectados
  por flechas. El layout se genera desde los datos (sin coordenadas fijas): en escritorio, filas de hasta 5 nodos; en
  móvil, una columna. Cada nodo muestra la etiqueta completa (puede partirse en dos líneas, nunca recortarse) y su
  contador. Estado visual: activa (borde del color de la etapa y pulso), hecha (relleno tenue), pendiente (gris).
- **Paso actual:** `latest.summary`, `latest.actor`, `latest.filePath` y `latest.command`. Los cuatro elementos
  existen siempre; cada uno contiene exactamente el valor completo, sin rótulo ni recorte (vacío si no hay). Un
  comando largo puede desplazarse o partirse dentro de su caja, pero el texto es el original completo.
- **KPIs en vivo:** Tokens, USD (2 decimales; siempre la suma numérica, también si `resultado.usd` es `null`),
  Archivos, Reparaciones, Fallos de suite, Rechazos visuales.
- **Log de eventos:** `log` con hora `mm:ss`, badge del tipo y `summary`.
- **Resultado final:** curva de fallos, minutos de construcción, `Aceptada`/`No aceptada`.

## 6. Recibo PNG (`src/utils/receiptCanvas.ts`)
Canvas de 1080 x 1080 (`toBlob('image/png')`), descarga automática.
- Vista de una fábrica: archivo `factory-replay-<prd.id>-<factory.id>.png`. Dibuja: `AI FACTORY MISSION CONTROL`,
  `prd.nombre`, `factory.nombre`, `cliente · modelo`, y los valores finales `<minutos> min` (minutos como
  `String(n)` de JS: `6 min`, `7.4 min`), `<tokens> tokens` (con o sin separador de miles),
  `USD <usd con 2 decimales>` (o `sin precio`), `Curva <curva unida por ' → '>`, `Aceptada`/`No aceptada`.
- Vista "todas": archivo `factory-replay-<prd.id>-todas.png`. Dibuja el título, `prd.nombre` y una fila por fábrica
  con `factory.nombre` y `<minutos> min`.
- Todo texto dibujado cabe completo en el canvas.

## 7. Persistencia
Sin `localStorage`. El estado compartible es la URL (§4.4).

## 8. Datos precargados
`public/replays.json`: 24 réplicas reales (8 fábricas × PRD 01, 02 y 03) generadas por el orquestador desde los
registros de cada fábrica. Insumo: no se modifica.

## 9. Contrato de pruebas
Ver `ACEPTACION.md` (lo manda este PRD).

## 10. Criterios de aceptación (Definition of Done)
1. `npm install && npx tsc --noEmit && npm run build` sin errores.
2. Al abrir, arranca sola en la vista "todas" del último PRD a 2x y el reloj avanza.
3. Cada vista muestra exactamente el estado de §4.2 y §4.3 para cualquier `t`.
4. Play/pausa, velocidades, scrubber, fin y enlace compartible según §4.
5. Carga de JSON por selector y por arrastre, con validación §3.3.
6. Recibo PNG 1080 x 1080 según §6.
7. Plegado móvil §5.2, sin red ni errores de consola.
8. Se empaqueta como HTML único que funciona desde `file://` (§1).
