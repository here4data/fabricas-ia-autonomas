# Lista de Tareas Ordenadas y Verificables · Sin Conexión (`PRD-04`)

Cada tarea indica su archivo destino exacto, las reglas que debe implementar sin ambigüedad y cómo verificarla antes de pasar a la siguiente.

---

## Fase 1 · Configuración base y empaquetado sin red

### T01 · Manifiesto `package.json`, `tsconfig.json`, `vite.config.ts` e `index.html`
- **Archivos destino:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/vite-env.d.ts`
- **Dependencias previas:** ninguna.
- **Implementación:**
  1. `package.json`: `"type": "module"`, scripts `"dev": "vite"`, `"build": "vite build"`, `"preview": "vite preview"`. `dependencies`: `"react": "^18.3.1"`, `"react-dom": "^18.3.1"`. `devDependencies`: `"@types/react": "^18.3.12"`, `"@types/react-dom": "^18.3.1"`, `"@vitejs/plugin-react": "^4.3.4"`, `"typescript": "^5.6.3"`, `"vite": "^5.4.11"`. No añadir librerías de física, dibujo ni motores de juego.
  2. `tsconfig.json`: `"strict": true`, `"target": "ES2020"`, `"lib": ["ES2020", "DOM", "DOM.Iterable"]`, `"module": "ESNext"`, `"moduleResolution": "bundler"`, `"jsx": "react-jsx"`, `"noEmit": true`, `"skipLibCheck": true`, `"include": ["src"]`.
  3. `vite.config.ts`: `base: './'`, `plugins: [react()]`, `build: { target: 'es2020', cssCodeSplit: false, assetsInlineLimit: 100000000, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } }`.
  4. `index.html`: `lang="es"`, `<meta charset="UTF-8" />`, `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`, `<title>Sin Conexión | Runner</title>`, favicon inline `data:image/svg+xml,...` (sin petición a `/vite.svg` ni a red externa), `<div id="root"></div>` y `<script type="module" src="/src/main.tsx"></script>`.
  5. `src/vite-env.d.ts`: referencia `vite/client` e interfaz global `Window { __juego: InterfazJuegoGlobal }` tipada contra `Estado` y `Entrada`.
- **Cómo comprobarla:** ejecutar `npm install` y verificar que `<title>` en `index.html` es exactamente `Sin Conexión | Runner` y que no hay URLs `http://` o `https://` en `index.html`.

---

## Fase 2 · Motor determinista puro (`src/engine/`)

### T02 · PRNG `mulberry32` y resolución de semilla (`src/engine/random.ts`)
- **Archivo destino:** `src/engine/random.ts`
- **Dependencias previas:** T01.
- **Implementación:**
  - Implementar `pasoMulberry32(estadoActual: number): { valor: number; estadoSiguiente: number }` y `crearMulberry32(semilla: number): () => number` siguiendo literalmente la fórmula de `PRD-04` §4.6 sobre `semilla >>> 0`.
  - Implementar `resolverSemilla(search: string, ahoraMs?: number): number`: lee `seed` con `URLSearchParams`, aplica `parseInt(raw, 10)` y, si es entero `>= 0` (incluido `0`), lo retorna; de lo contrario retorna `Date.now() % 2147483647`.
  - Prohibido usar `Math.random`.
- **Cómo comprobarla:** compilar en memoria con `./node_modules/.bin/esbuild src/engine/random.ts --bundle --format=esm` hacia `node --input-type=module` verificando que `crearMulberry32(7)()` produce `0.011704753153026104`, luego `0.06195825757458806`, luego `0.97690763277933`, y que `resolverSemilla('?seed=0') === 0` y `resolverSemilla('?seed=-3', 1000) === 1000`.

### T03 · Contratos públicos y motor puro (`src/engine/runner.ts`)
- **Archivo destino:** `src/engine/runner.ts`
- **Dependencias previas:** T02.
- **Implementación:**
  - Sin importar nada de DOM ni React.
  - Exportar literalmente `Fase`, `TipoObstaculo`, `Obstaculo`, `Estado` y `Entrada` según `PRD-04` §3.
  - Exportar `nuevo(semilla: number, record: number): Estado` (§4.3) con metadato interno inmutable vía `Symbol` `{ proximaX: 700, rngEstado: semilla >>> 0 }`.
  - Exportar `paso(e: Estado, ms: number, entrada?: Entrada): Estado` (§4.1, §4.4, §4.5):
    - Si `e.fase !== 'jugando'` o `!(ms > 0)`, retornar estado sin cambios.
    - Subpasos de máximo `16 ms` (`40 ms` → `16, 16, 8`).
    - Orden exacto por subpaso: (1) Entrada (`saltar` solo en el primer subpaso; `agachar` en todos), (2) Vertical (`vy -= 2700 * dt; y += vy * dt; y <= 0 -> y = 0, vy = 0`), (3) Velocidad (`t += dt * 1000; Math.min(900, 300 + 12 * (t / 1000))`), (4) Avance y descarte `x + ancho < 0`, `puntaje = Math.floor(distancia / 25)`, (5) Aparición mientras `proximaX <= 1100` consumiendo siempre `r0, r1, r2` en ese orden, (6) Colisión estricta con jugador `[80, 124] × [y, y + (agachado ? 30 : 60)]` deteniendo subpasos restantes y actualizando `fase = 'fin'`, `record = Math.max(record, puntaje)`.
  - Exportar `reiniciar(semilla: number, record: number): Estado` (`fase = 'jugando'`, `proximaX = 700`, PRNG reiniciado con `semilla`) y `clonarEstadoPublico(e: Estado): Estado` (copia plana profunda sin `Symbol`).
- **Cómo comprobarla:** verificar con `./node_modules/.bin/esbuild src/engine/runner.ts --bundle --format=esm` + `node --input-type=module` los tres vectores dorados de `plan.md` §3.2:
  1. `seed = 7`, `fase = 'jugando'`, `paso(16, {})` → `distancia === 4.803072` y `obstaculos[0].x === 695.196928` (tolerancia `< 1e-12`).
  2. Continuando con `paso(40, { saltar: true })` → `t === 56`, `y === 33.0624`, `vy` ≈ `792`.
  3. `seed = 7`, `paso(5000, {})` sin saltar → `fase === 'fin'`, `t === 1856`, `puntaje === 23`, `record === 23`.
  4. Verificar pureza: invocar `paso(e0, 16, {})` dos veces sobre el mismo `e0` devuelve resultados idénticos y `structuredClone(clonarEstadoPublico(e1))` no lanza error.

---

## Fase 3 · Persistencia, audio y tarjeta PNG para compartir

### T04 · Persistencia segura del récord (`src/storage/record.ts`)
- **Archivo destino:** `src/storage/record.ts`
- **Dependencias previas:** T01.
- **Implementación:**
  - Clave constante `'sin-conexion:record'`.
  - `leerRecord(): number`: dentro de `try/catch`, obtiene `localStorage.getItem('sin-conexion:record')`; retorna `Number(raw)` solo si `raw !== null && /^\d+$/.test(raw)` y es entero seguro `>= 0`; si no, retorna `0`.
  - `guardarRecord(record: number): void`: dentro de `try/catch`, guarda `String(Math.max(0, Math.floor(record)))`.
- **Cómo comprobarla:** `npx tsc --noEmit` sobre el archivo y prueba rápida simulando valores `'42'` → `42`, `'-5'` → `0`, `'12.3'` → `0`, `'abc'` → `0`, `null` → `0`.

### T05 · Audio procedural opcional con Web Audio API (`src/audio/sound.ts`)
- **Archivo destino:** `src/audio/sound.ts`
- **Dependencias previas:** T01.
- **Implementación:**
  - Sin cargar ningún archivo de audio.
  - Crear `AudioContext` perezosamente tras gesto de usuario dentro de `try/catch` (si falla o no existe en entorno headless, degradar en silencio sin errores de consola).
  - Síntesis breve y amable acorde al invernadero: nota ascendente suave al saltar, roce corto al agacharse y toque grave de terracota al chocar.
  - Estado `silenciado: boolean` (inicial `false`) con `alternarSilencio(): boolean` y `estaSilenciado(): boolean`.
- **Cómo comprobarla:** verificar con búsqueda estática que no existe `new Audio` ni rutas a archivos `.mp3`/`.wav`/`.ogg` y que `npx tsc --noEmit` pasa.

### T06 · Paleta, constantes temáticas y sprites del invernadero (`src/render/theme.ts` y `src/render/sprites.ts`)
- **Archivos destino:** `src/render/theme.ts`, `src/render/sprites.ts`
- **Dependencias previas:** T03.
- **Implementación:**
  - `src/render/theme.ts`: exportar todos los colores hexadecimales exactos de `TEMA.md` (`#F4EFE3`, `#FFFDF7`, `#24352B`, `#5E6F62`, `#2F7D4F`, `#C8693B`, `#B8432F`, `#9CC5B4`, `#5E8F7C`, `#DDEFE6`, `#BFD8C2`, `#E9C46A`, `#E07A5F`, `#3FA7A0`, `#6BAA5C`), pilas tipográficas (`Georgia, "Times New Roman", serif` y `system-ui, -apple-system, "Segoe UI", sans-serif`) y constantes del mundo (`WORLD_W = 1100`, `WORLD_H = 1100 / 3`, `SUELO_OFFSET = 46`).
  - `src/render/sprites.ts`: funciones de dibujo Canvas 2D en unidades `"u"` del mundo para:
    1. Fondo del invernadero de día (degradado `#DDEFE6`→`#F4EFE3`, estructura acristalada `#9CC5B4`/`#5E8F7C` con paralaje, plantas lejanas `#BFD8C2`, bancal de suelo con hojitas y gotas).
    2. **"Brote"** en `x ∈ [80, 124]`: de pie (`44 × 60 u`, maceta terracota con ojos de punto y dos hojas erguidas) y agachado (`44 × 30 u`, hojas plegadas horizontalmente), sin exceder jamás `4 u` fuera de su caja AABB (§5.3).
    3. Obstáculos de `suelo`: **macetas apiladas** (`ancho` 26 y 43) y **regadera** (`ancho` 60) inscritas en `[o.x, o.x + o.ancho] × [0, o.alto]`.
    4. Obstáculo de `aire`: **abejorro** (`#E9C46A` con franjas `#24352B` y alitas `#FFFDF7`) inscrito en `[o.x, o.x + 46] × [38, 62]` con margen ≤ `3 u`.
- **Cómo comprobarla:** verificar que ninguna coordenada dibujada en `sprites.ts` rebasa `[boxMin - 4, boxMax + 4]` y que no hay referencias a dinosaurios, cactus ni pterodáctilos.

### T07 · Renderizador de escena HiDPI y carteles de fase (`src/render/scene.ts`)
- **Archivo destino:** `src/render/scene.ts`
- **Dependencias previas:** T06.
- **Implementación:**
  - Leer `rect = canvas.getBoundingClientRect()`, `dpr = window.devicePixelRatio || 1`. Ajustar `canvas.width = Math.max(1, Math.round(rect.width * dpr))` y `canvas.height = Math.max(1, Math.round(rect.height * dpr))` cuando cambien.
  - Escalar a coordenadas del mundo (`escala = canvas.width / WORLD_W`) y dibujar fondo, obstáculos y a "Brote".
  - En coordenadas CSS (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`), dibujar etiqueta de jardín centrada (`#FFFDF7`, borde `#5E8F7C`) usando `ctx.fillText` y reduciendo tamaño de fuente dinámicamente con `ctx.measureText` para que nunca supere `rect.width - 40`:
    - `fase === 'inicio'`: `'Pulsa espacio o toca para correr'`
    - `fase === 'pausa'`: `'Pausa'`
    - `fase === 'fin'`: `'Sin conexión'` (`#B8432F`) y `` `Puntaje ${estado.puntaje}` `` (`#24352B`).
- **Cómo comprobarla:** verificar que incluso con `rect.width = 390` y `rect.height = 130` la tarjeta y las llamadas `fillText` quedan íntegramente dentro de `[0, 390] × [0, 130]`.

### T08 · Generador y descarga de tarjeta PNG `1080 x 1080` (`src/share/card.ts`)
- **Archivo destino:** `src/share/card.ts`
- **Dependencias previas:** T06.
- **Implementación:**
  - `generarTarjetaCanvas({ puntaje, record, semilla })`: crea `<canvas>` con `width = 1080` y `height = 1080` exactos.
  - Dibuja composición de invernadero + ilustración de "Brote" con la paleta de `TEMA.md` y escribe mediante `ctx.fillText` (verificando cabida con `measureText` ≤ `840 px`):
    - `'Sin Conexión'`
    - `` `Puntaje ${puntaje}` ``
    - `` `Récord ${record}` ``
    - `` `Semilla ${semilla}` ``
    - `'Mientras vuelve la red, el invernadero sigue creciendo.'`
  - `descargarTarjetaPuntaje(datos)`: convierte `canvas.toDataURL('image/png')` síncronamente a `Blob` (`image/png`), crea `URL.createObjectURL(blob)` y dispara `<a download="sin-conexion-${datos.puntaje}.png">` dentro del gesto de clic, limpiando el nodo y revocando la URL después.
- **Cómo comprobarla:** verificar que `canvas.width === 1080`, `canvas.height === 1080`, el nombre de descarga es exactamente `` `sin-conexion-${puntaje}.png` `` y las 5 cadenas se emiten por `fillText`.

---

## Fase 4 · Controlador, interfaz React y plegado móvil

### T09 · Controlador de juego, modo manual `window.__juego` y entradas (`src/controller/gameController.ts`)
- **Archivo destino:** `src/controller/gameController.ts`
- **Dependencias previas:** T02, T03, T04, T05, T07.
- **Implementación:**
  - Inicializar `semilla = resolverSemilla(window.location.search)`, `esManual = new URLSearchParams(window.location.search).get('manual') === '1'` y `estado = nuevo(semilla, leerRecord())`.
  - Registrar `window.__juego` **síncronamente en la creación del controlador**:
    - `estado()`: devuelve `clonarEstadoPublico(estado)` en ambos modos.
    - En `?manual=1`: `paso(ms, entrada?)` y `tecla('saltar' | 'pausa')` activos; sin bucle `rAF` del motor y sin pausa por `blur`/`visibilitychange`.
    - Sin `?manual=1`: `paso` y `tecla` son no-op; bucle `requestAnimationFrame` activo.
  - Implementar todas las reglas de §4.2:
    - Consumo de pulsación en transiciones `inicio → jugando`, `pausa → jugando` y `fin → jugando`.
    - Espera de `>= 400 ms` con `performance.now()` desde el choque antes de aceptar `saltar` en `fin`; método `nuevaPartidaInmediata()` sin espera para el botón `Nueva partida`.
    - Teclado (`Space`, `ArrowUp`, `KeyW` para saltar ignorando `e.repeat`; `ArrowDown`, `KeyS` mantenidas para agacharse; `KeyP`, `Escape` para pausa; `preventDefault` en teclas de juego).
    - Gestos en canvas: `touchmove` con `dy > 20` mantiene agache; `touchend` con desplazamiento máximo `<= 20` salta/transiciona una sola vez y bloquea el `click` sintético (`< 500 ms`) para evitar doble conteo.
    - `blur` de `window` y `visibilitychange` (`hidden`) pausan cuando `fase === 'jugando'` (solo si `!esManual`) y limpian teclas mantenidas.
    - Actualizar `canvas.dataset.fase` y `canvas.dataset.puntaje` y redibujar en cada frame y tras cada llamada manual; observar `ResizeObserver` en el canvas para redibujar si cambia el tamaño del viewport.
- **Cómo comprobarla:** `npx tsc --noEmit` y revisión línea por línea de las 4 transiciones de §4.2 y del contrato de §4.7.

### T10 · Estilos de `TEMA.md` y plegado móvil `390 x 844` (`src/styles.css`)
- **Archivo destino:** `src/styles.css`
- **Dependencias previas:** T06.
- **Implementación:**
  - Definir custom properties con todos los hex de `TEMA.md`, fuentes `Georgia, "Times New Roman", serif` (títulos) y `system-ui, -apple-system, "Segoe UI", sans-serif` (UI).
  - Ningún texto menor de `12px` en ningún breakpoint; todos los pares color/fondo con ratio ≥ `4,5:1` (texto `#24352B` en botones secundarios con borde `#C8693B`; sin `opacity` en `:disabled`).
  - Canvas (`[data-testid="juego"]`): `display: block; width: 100%; max-width: 1100px; aspect-ratio: 3 / 1; touch-action: none; user-select: none;`.
  - En `@media (max-width: 640px)` (incluye `390 x 844`):
    - Contenedor del canvas a `100%` del ancho sin padding ni bordes laterales para que el `<canvas>` mida **exactamente `390 x 130` CSS px** en un viewport de `390 px`.
    - Debajo del canvas, filas apiladas sin superposición: (1) fila de Puntaje + Récord, (2) leyenda de controles, (3) botones con `width: 100%`, **uno por fila** (`flex-direction: column`).
- **Cómo comprobarla:** verificar que la suma de alturas en `390 x 844` (incluso en `fase === 'fin'` con los 3 botones visibles) queda por debajo de `520 px` (`< 844 px`) y que no hay anchos fijos ni márgenes laterales que superen `390 px`.

### T11 · Componente principal y punto de entrada (`src/App.tsx` y `src/main.tsx`)
- **Archivos destino:** `src/App.tsx`, `src/main.tsx`
- **Dependencias previas:** T08, T09, T10.
- **Implementación:**
  - `src/main.tsx`: asegura `document.title = 'Sin Conexión | Runner'`, instancia el controlador (dejando `window.__juego` disponible síncronamente antes del primer render) y monta `<App controller={controller} />`.
  - `src/App.tsx`:
    - Cabecera compacta con título `Sin Conexión` e indicador de fase.
    - `<canvas ref={...} data-testid="juego" data-fase={snap.fase} data-puntaje={snap.puntaje} />` conectado a los handlers de clic/toque del controlador.
    - Fila HUD con `Puntaje` (`snap.puntaje`), `Récord` (`<span data-testid="record">{snap.record}</span>`) y texto de estado (`Pulsa espacio o toca para correr` en `inicio`, `Pausa` en `pausa`, `Sin conexión · Puntaje ${snap.puntaje}` en `fin`).
    - Leyenda literal de controles: `Espacio / ↑ saltar · ↓ agacharse · P pausa`.
    - Fila/columna de botones:
      - Si `snap.fase === 'fin'`: `<button type="button" data-testid="nueva-partida" ...>Nueva partida</button>` (en `onClick` llama `e.currentTarget.blur()` + `controller.nuevaPartidaInmediata()`).
      - Siempre presente: `<button type="button" data-testid="compartir" disabled={snap.fase !== 'fin'} ...>Compartir puntaje</button>` (en `onClick` llama `descargarTarjetaPuntaje(...)`).
      - Siempre presente: `<button type="button" aria-pressed={snap.silenciado} ...>Silenciar</button>`.
- **Cómo comprobarla:** verificar presencia exacta de los cuatro `data-testid` (`juego`, `record`, `compartir`, `nueva-partida`) y de todos los textos literales de `PRD-04` §5.1.

---

## Fase 5 · Documentación de diseño y Gate final de aceptación

### T12 · Redacción de `DISENO.md` en la raíz (`DISENO.md`)
- **Archivo destino:** `DISENO.md`
- **Dependencias previas:** T06, T10, T11.
- **Implementación:**
  - Escribir en español (~1 página) siguiendo `PRD-04` §5.3, `ACEPTACION.md` y `TEMA.md`:
    1. El concepto en una frase (*"Invernadero de día"*).
    2. Descripción del personaje original **"Brote"** y de los obstáculos (**macetas apiladas**, **regaderas** y **abejorros**) y su correspondencia con las cajas AABB de §4.4 (margen ≤ `4 u`).
    3. Tabla de la paleta con todos los colores en formato `#RRGGBB` (mínimo 3, incluyendo los 9+ de `TEMA.md`) y sus contrastes ≥ `4,5:1`.
    4. Explicación explícita de cómo se aplicó `TEMA.md` en la interfaz HTML, el `<canvas>` 3:1, el plegado móvil `390 x 844`, la tarjeta PNG `1080 x 1080` y el sonido Web Audio sin activos de red.
- **Cómo comprobarla:** comprobar que `DISENO.md` existe en la raíz, está en español y contiene al menos 9 coincidencias `/#[0-9A-Fa-f]{6}\b/`.

### T13 · Verificación integral de contratos, vectores deterministas y empaquetado `file://`
- **Archivos destino:** verificación sobre artefactos generados en `dist/` y `src/` (eliminar cualquier script temporal tras comprobar).
- **Dependencias previas:** T01–T12.
- **Implementación y comprobaciones obligatorias:**
  1. Ejecutar el **Gate oficial** (`PRD-04` §10.1):
     ```bash
     npm install && npx tsc --noEmit && npm run build
     ```
     Debe terminar con código `0` y sin advertencias de chunks dinámicos.
  2. Verificar estructura de `dist/` para empaquetado en HTML único (`file://`, §1 y §10.7):
     - Exactamente **1** archivo `.js` y **1** archivo `.css` en `dist/assets/`.
     - `dist/index.html` usa rutas relativas `./assets/...` y no referencia ningún recurso externo (`http://`, `https://`, `//`) ni `/vite.svg`.
  3. Verificar ausencia total de `Math.random` en `src/` y presencia de `DISENO.md` en la raíz con códigos `#RRGGBB`.
  4. Ejecutar verificación en Node sobre `src/engine/runner.ts` confirmando el ejemplo de control de §4.7 (`?manual=1&seed=7` → `tecla('saltar')` → `paso(16)` → `obstaculos[0].x === 695.196928` y `distancia === 4.803072`) y limpiar cualquier archivo temporal antes de finalizar.
