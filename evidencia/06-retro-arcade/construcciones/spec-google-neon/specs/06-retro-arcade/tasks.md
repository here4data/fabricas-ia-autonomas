# Plan de Tareas Verificables · PRD 06 "Retro Arcade"

**Proyecto:** Retro Arcade — Gabinete *Crónicas del Éter*  
**Denominador base congelado (`PRD §9.2`):** `16` tareas ordenadas (`T-01` a `T-16`)  
**Responsable de ejecución:** `CONSTRUCTOR`  
**Restricción de entorno:** construir y verificar en WSL con Node/TypeScript/Vite; **no instalar navegadores, paquetes del sistema ni dependencias fuera de `typescript` y `vite`**.

---

## Resumen del Tablero Base (`PRD §9.1`)

| ID | Fase | Archivo(s) destino | Requisitos cubiertos | Estado inicial |
|---|---|---|---|---|
| T-01 | Fundaciones y Build | `package.json`, `tsconfig.json`, `tsconfig.test.json`, `vite.config.ts`, `.gitignore` | PRD §0.1.1, HUB-11, NFR-01 | Todo |
| T-02 | Contratos y Core Determinista | `src/types.ts`, `src/core/rng.ts`, `src/core/scheduler.ts` | ACEPTACION §1–§5, §9, HUB-08, NFR-06 | Todo |
| T-03 | Persistencia Resiliente | `src/core/storage.ts` | HUB-03, HUB-04, NFR-05, ACEPTACION §7 | Todo |
| T-04 | Síntesis Web Audio Segura | `src/core/audio.ts` | HUB-09, NFR-04, ACEPTACION §8, §9 | Todo |
| T-05 | Entrada Unificada y Latch 1-Tick | `src/core/input.ts` | HUB-06, HUB-07, HUB-10, PIN-09, ACEPTACION §9 | Todo |
| T-06 | Arte Procedural y Sprites 16×16 | `src/core/sprites.ts` | PRD §3 (R-04), §5, §6, §7, NFR-08 | Todo |
| T-07 | Motor Físico y Lógica de Circo | `src/games/circo/physics.ts`, `src/games/circo/circoGame.ts` | CIR-01..09, ACEPTACION §3, §9 | Todo |
| T-08 | Motor Físico y Mesa de Pinball | `src/games/pinball/physics.ts`, `src/games/pinball/table.ts` | PIN-02..05, PIN-08, ACEPTACION §4 | Todo |
| T-09 | Reglas, Émbolo, Tilt y Render de Pinball | `src/games/pinball/pinballGame.ts` | PIN-01, PIN-05..07, PIN-09, PIN-10, ACEPTACION §4, §9 | Todo |
| T-10 | Máquina de Estados y Render de Galería Alada | `src/games/tiro/tiroGame.ts` | DUCK-01..11, HUB-12, ACEPTACION §5, §9 | Todo |
| T-11 | Arcade Hub, Menú CRT y Orquestador `__arcade` | `src/hub/menu.ts`, `src/hub/arcade.ts` | HUB-01..13, UX-01..03, ACEPTACION §2, §6, §9 | Todo |
| T-12 | Cascarón HTML, CSS Responsive 4:3 y Bootstrap | `index.html`, `src/styles.css`, `src/main.ts` | HUB-07, HUB-10, HUB-12, UX-01, ACEPTACION §6, §9 | Todo |
| T-13 | Pruebas Unitarias: Core, Hub y Circo | `tests/core-hub.test.ts`, `tests/circo.test.ts` | E2E-04..10, E2E-26..28, CIR-01..09 | Todo |
| T-14 | Pruebas Unitarias: Pinball y Galería Alada | `tests/pinball.test.ts`, `tests/tiro.test.ts` | E2E-11..18, E2E-22, E2E-24..25, PIN-01..10, DUCK-01..11 | Todo |
| T-15 | Auditoría Estática de Bundle Único y Offline | `tests/bundle-audit.test.ts` | HUB-11, NFR-01, NFR-08, NFR-12, E2E-20 | Todo |
| T-16 | Documentación Auxiliar y Gate Final | `docs/*.md` + Gate completo | PRD §0.1.1, §0.1.5, §14, Todos los Must | Todo |

---

## Detalle de Tareas Ordenadas

### T-01 · Configurar proyecto TypeScript 5 + Vite 5 sin dependencias runtime
- **Archivos destino:** `package.json`, `tsconfig.json`, `tsconfig.test.json`, `vite.config.ts`, `.gitignore`
- **Requisitos:** `PRD §0.1.1`, `HUB-11`, `NFR-01`
- **Detalle:** Declarar exclusivamente `"typescript": "^5.6.3"` y `"vite": "^5.4.11"` en `devDependencies` (cero `dependencies`). Configurar `strict: true` en `tsconfig.json`, salida a `build-test/` en `tsconfig.test.json` (añadiendo `build-test/` a `.gitignore`) y `base: './'`, `cssCodeSplit: false`, `inlineDynamicImports: true` en `vite.config.ts`. Ejecutar `npm install` una vez creados los manifiestos.
- **Cómo comprobarla:**
  - `node -e "const p=require('./package.json'); if(p.dependencies || Object.keys(p.devDependencies).sort().join(',')!=='typescript,vite') process.exit(1);"` retorna código `0`.

### T-02 · Implementar tipos del contrato, PRNG con semilla y Scheduler de 60 Hz
- **Archivos destino:** `src/types.ts`, `src/core/rng.ts`, `src/core/scheduler.ts`
- **Requisitos:** `ACEPTACION §1–§5, §9`, `HUB-08`, `NFR-06`
- **Detalle:** Definir las interfaces exactas de `window.__arcade` y los 3 juegos. Implementar `mulberry32(seed)` como única fuente aleatoria. Implementar `Scheduler` con acumulador `accTicks += (ms * 60) / 1000` y `Math.floor(accTicks + 1e-9)`, bloqueando avance automático en `requestAnimationFrame` cuando `manual === true` y acotando delta a `<= 50 ms` cuando `manual === false`.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` pasa sin errores; verificar que `paso(1000 / 60)` ejecuta exactamente `1` tick y que `5 × paso(10)` ejecuta exactamente `3` ticks igual que `paso(50)`.

### T-03 · Implementar servicio de persistencia resiliente (`localStorage` + memoria)
- **Archivo destino:** `src/core/storage.ts`
- **Requisitos:** `HUB-03`, `HUB-04`, `NFR-05`, `ACEPTACION §7`, `E2E-04`, `E2E-05`, `E2E-28`
- **Detalle:** Gestionar claves `retroArcade.v1.circus`, `retroArcade.v1.pinball`, `retroArcade.v1.duck`. Envolver acceso al getter `window.localStorage`, sonda inicial de lectura/escritura y escrituras posteriores en `try/catch`. Validar lecturas con `/^\d+$/` e ignorar corruptos como `0`. Exponer `almacenamiento: 'local' | 'memoria'` y persistir solo al superar el récord vigente del juego correspondiente.
- **Cómo comprobarla:**
  - Compila con `npx tsc --noEmit`; soporta entorno Node sin `window.localStorage` cayendo limpiamente en `'memoria'` y conservando récords aislados por sesión.

### T-04 · Implementar motor de síntesis Web Audio API procedural
- **Archivo destino:** `src/core/audio.ts`
- **Requisitos:** `HUB-09`, `NFR-04`, `ACEPTACION §8, §9`, `E2E-19`
- **Detalle:** Implementar sintetizador de los 10 efectos sonoros de `plan.md §1.3` con osciladores y ruido generado por código. Inicializar/reanudar `AudioContext` solo tras gesto de usuario. Incluir `if (this.mute) return;` al inicio de cada método **antes** de crear nodos o invocar `.start()`. Mantener `Set` de nodos activos con parada inmediata (`stop()` + `disconnect()`) al silenciar, pausar, perder foco o volver al menú.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; con un doble de prueba de `AudioContext`, verificar `0` llamadas a `.start()` cuando `mute === true` y `0` excepciones cuando `AudioContext` es `undefined`.

### T-05 · Implementar gestor de entrada contextual, remapeo 4:3 y latch de 1 tick
- **Archivo destino:** `src/core/input.ts`
- **Requisitos:** `HUB-06`, `HUB-07`, `HUB-10`, `PIN-09`, `ACEPTACION §9`, `E2E-21`, `E2E-27`
- **Detalle:** Implementar `held`, `latched`, `justPressed` y `activePointers` (multitouch por `pointerId`), limpiando `latched` y `justPressed` solo tras consumirse al cierre de un tick lógico. Enrutar `Escape` -> menú, `KeyU` -> mute, `KeyM` -> flipper derecho solo en Pinball, y `preventDefault()` en flechas y `Space`. Implementar `releaseAll()` al perder foco o cambiar de pantalla y función pura de remapeo `(clientX, clientY, rect) -> (lx, ly)` en `800×600`.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; simular `keydown` + `keyup` antes de `consumeTick()` y comprobar que la acción figura activa durante exactamente `1` tick y se apaga en el siguiente.

### T-06 · Implementar catálogo de arte procedural y matrices 16×16 originales
- **Archivo destino:** `src/core/sprites.ts`
- **Requisitos:** `PRD §3 (R-04)`, `§5.1`, `§7`, `NFR-08`
- **Detalle:** Codificar matrices originales `16×16` para los acróbatas **Lumen** y **Vesper** (poses de espera, vuelo ascendente y caída, dibujadas a escala `1:1` de `16×16` unidades lógicas), renderizador vectorial/pixelado del búho de latón **Bruma** (planeo, giro de cabeza izq/der, muestra de captura y encogimiento de alas), patos mecánicos de cobre (`44×34` centrados en `(x, y)`), bisel/scanlines CRT condicionales a `reducirMovimiento` y helpers de HUD de alto contraste.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; las dimensiones de las matrices de Lumen y Vesper son exactamente `16` filas × `16` columnas.

### T-07 · Implementar motor físico, fixtures y juego completo de Circo
- **Archivos destino:** `src/games/circo/physics.ts`, `src/games/circo/circoGame.ts`
- **Requisitos:** `CIR-01..09`, `ACEPTACION §3, §9`, `E2E-08..10`, `E2E-26`
- **Detalle:** Implementar `impulso(d, v)` monótona estricta en `d ∈ [0, 1]` y creciente en `v > 0` (retornando `{ vy > 0, angulo }`), empleada directamente al aterrizar en el brazo libre `orientacion`. Implementar balancín en `y = 540` (`pivoteX ∈ [72, 728]`), inversión de `orientacion` (`Espacio`/clic/`tactil-girar`) con cooldown de `3` ticks, `5` vidas iniciales, `3` filas de `10` globos (`10, 5, 2` pts, sentidos alternos, índices preservados con `vivo: false`), `+1` vida al limpiar fila roja (máx `9`), `'transicion'` segura de reposición, las 4 `fixture('recepcion' | 'caida' | 'globo' | 'dejarUno')`, mejora reversible `modoEstelar` (`false` por defecto) y renderizado HUD/escenario.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; verificar programáticamente en Node las 4 fixtures, `impulso(0.9, 10).vy > impulso(0.2, 10).vy`, `10` recepciones alternando `enVuelo` y `5` caídas terminando en `fase === 'fin'` con `vidas === 0`.

### T-08 · Implementar física 2D de 4 substeps y geometría de mesa de Pinball
- **Archivos destino:** `src/games/pinball/physics.ts`, `src/games/pinball/table.ts`
- **Requisitos:** `PIN-02..05`, `PIN-08`, `ACEPTACION §4`, `E2E-14`
- **Detalle:** Implementar integrador trapezoidal con `4` substeps por tick (`h = 0.25`, `G = 0.25` px/tick²) sin rozamiento viscoso en caída libre. Resolver colisiones círculo-segmento (con guarda ante longitud/distancia `< 1e-6` sin `NaN`), círculo-círculo (`3` bumpers con empuje radial `>= 6.8` y cooldown `6` ticks) y círculo-cápsula rotatoria para flippers izquierdo y derecho con transferencia de velocidad tangencial. Definir geometría exacta de paredes, carril de saque con válvula superior, rampa izquierda (*Warp Chute*), slingshots, `zonaLibre()`, `carrilesPos()` y `drenajePos()`.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; verificar que en `zonaLibre()` tras `20` ticks `bola.vy === 5.0` y `Δy === 50.0`, y que `100` lanzamientos rápidos contra flippers activos no atraviesan la cápsula ni producen `NaN`.

### T-09 · Implementar reglas, émbolo, carriles ABC, Tilt y renderizado de Pinball
- **Archivo destino:** `src/games/pinball/pinballGame.ts`
- **Requisitos:** `PIN-01`, `PIN-05..07`, `PIN-09`, `PIN-10`, `ACEPTACION §4, §9`, `E2E-11..13`, `E2E-25`
- **Detalle:** Integrar carga gradual `carga ∈ [0, 1]` del émbolo (`↓`/`Espacio`/`tactil-embolo`), encendido por cruce vertical de `carrilesPos()[0..2]` (incluido ascenso `vy < 0`) activando `multiplicador = 2` y reiniciando `carriles` a `[false, false, false]`, `3` bolas con reset de `multiplicador = 1` en cada drenaje y `bolas === 0` en `'fin'`, penalización `TILT` (`T`/`tactil-tilt`, `120` ticks sin flippers ni puntos, cooldown `300` ticks), método `colocarBola(x, y, vx, vy)` operativo en `'lanzamiento'`, `'jugando'` y `'tilt'`, mejora `modoMision` (`false` por defecto) y renderizado espacial 16-bit.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; comprobar en Node que 3 cargas ordenadas producen impulsos ordenados, ABC sube `multiplicador` a `2` (`+200` por bumper), `T` congela puntos/flippers y 3 drenajes llevan a `fase === 'fin'` con `bolas === 0`.

### T-10 · Implementar máquina de 11 estados, Bruma y renderizado de Galería Alada
- **Archivo destino:** `src/games/tiro/tiroGame.ts`
- **Requisitos:** `DUCK-01..11`, `HUB-12`, `ACEPTACION §5, §9`, `E2E-15..18`, `E2E-24`
- **Detalle:** Implementar las `11` fases exactas arrancando en `'INTRO_COMPANION'` con la secuencia de aterrizaje, mirada bilateral y ocultamiento de **Bruma**. Generar oleadas deterministas de `1–2` patos hasta totalizar exactamente `10` por nivel (`umbral`: `6, 7, 8, 9`). Encolar `disparar(x, y)` para resolver al inicio del tick siguiente (consumiendo bala solo en `'FLYING'`), manteniendo `destello === true` exactamente `2` ticks lógicos. Renderizar flash cálido completo (`>50%` del canvas) en modo normal y pulso local alrededor del impacto con `opt-destellos` activo. Implementar captura parcial (primero captura, luego huida), escape inmediato al agotar `3` balas o `tiempoRestante`, congelación en pausa sin salir del enum de `11` estados, y mejora `modoRafagaDorada` (`false` por defecto).
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; verificar en Node: disparos ignorados en intro, `destello` activo exactamente en ticks `1` y `2` tras `disparar(p.x, p.y)`, `5/10 -> GAME_OVER`, `6/10 -> NEXT_LEVEL` (`umbral = 7`) y `3` fallos -> `'FLY_AWAY' -> 'COMPANION_SHRUG'`.

### T-11 · Implementar menú CRT del Hub, ciclo de vida y API `window.__arcade`
- **Archivos destino:** `src/hub/menu.ts`, `src/hub/arcade.ts`
- **Requisitos:** `HUB-01..13`, `UX-01..03`, `ACEPTACION §1, §2, §6, §9`, `E2E-01..07`
- **Detalle:** Implementar tarjetas interactivas `menuItems()`, selección con `↑`/`↓` + `Enter` y clic/tap directo en 1 toque, *attract mode* silencioso respetando `reducirMovimiento`, montaje/destrucción limpio garantizando `simulaciones === 0` en `'menu'` y `1` en juego activo, manejo de `blur`/`visibilitychange` (Circo y Pinball a `'pausa'`, Galería congelada, liberación de teclas), sincronización de récords en caliente, ayuda contextual por pantalla y exposición completa de `window.__arcade`.
- **Cómo comprobarla:**
  - `npx tsc --noEmit` limpio; ejecutar `30` ciclos programáticos `abrir(j) -> paso(500) -> menu()` comprobando `simulaciones === 0` al salir y ausencia de acumuladores o juegos huérfanos.

### T-12 · Construir `index.html`, estilos responsive `4k × 3k` y `src/main.ts`
- **Archivos destino:** `index.html`, `src/styles.css`, `src/main.ts`
- **Requisitos:** `HUB-07`, `HUB-10`, `HUB-12`, `UX-01`, `ACEPTACION §6, §8, §9`
- **Detalle:** Maquetar todos los `data-testid` obligatorios (`pantalla`, `btn-menu`, `btn-mute`, `btn-pausa`, `btn-reiniciar`, `btn-ayuda`, instancia única de `opt-destellos` y `opt-movimiento` reubicada entre menú y `ayuda`, `aviso-almacenamiento`, `ayuda`, y los 7 botones `tactil-*` contextuales). Aplicar cálculo exacto `4k × 3k` al `<canvas>` con letterbox exterior y cero solapamientos en `1440×900`, `1280×720`, `800×600`, `390×844` y `375×667`. Inicializar `window.__arcade` síncronamente al cargar `src/main.ts`.
- **Cómo comprobarla:**
  - `npm run build` genera `dist/index.html` conteniendo todos los `data-testid` exactos del contrato §6 sin duplicados.

### T-13 · Crear suite automatizada `node:test` para Core, Hub y Circo
- **Archivos destino:** `tests/core-hub.test.ts`, `tests/circo.test.ts`
- **Requisitos:** `ACEPTACION §1–§3, §7, §9`, `E2E-04..10`, `E2E-26..28`, `CIR-01..09`
- **Detalle:** Probar determinismo de `mulberry32`, equivalencia exacta de `paso(ms)` entero vs fraccionado (`paso(1000/60)` = 1 tick, `5 × paso(10)` = `paso(50)`), latch de entrada de 1 tick, aislamiento y corrupción de `storage`, `0` llamadas a `.start()` en `mute`, `30` ciclos de ciclo de vida del Hub, todas las reglas/fixtures de Circo, monotonía de `impulso(d, v)` en 10 escenarios y prueba A/B de `modoEstelar`.
- **Cómo comprobarla:**
  - `npx tsc -p tsconfig.test.json && node --test build-test/tests/core-hub.test.js build-test/tests/circo.test.js` pasa al 100%.

### T-14 · Crear suite automatizada `node:test` para Pinball y Galería Alada
- **Archivos destino:** `tests/pinball.test.ts`, `tests/tiro.test.ts`
- **Requisitos:** `ACEPTACION §4, §5, §9`, `E2E-11..18`, `E2E-22`, `E2E-24..25`, `PIN-01..10`, `DUCK-01..11`
- **Detalle:** Probar en Pinball: caída libre exacta en `zonaLibre()` (`20` ticks -> `vy = 5.0`, `Δy = 50.0`), equivalencia a frecuencias de paso equivalentes a 30/60/120 Hz, `100` impactos contra flippers sin tunneling ni `NaN`, 3 intensidades de émbolo, `+100` por bumper único, rampa + ABC (`x2`) + reset en drenaje, `T` tilt, 3 drenajes a `'fin'` (`bolas === 0`) y mejora A/B `modoMision`. Probar en Galería: secuencia completa desde `'INTRO_COMPANION'`, resolución de `disparar` al tick siguiente, `destello` exacto de 2 ticks, `10` patos/nivel, umbrales `6/7/8/9`, captura parcial, timeout/3 fallos -> `'FLY_AWAY'` y mejora A/B `modoRafagaDorada`.
- **Cómo comprobarla:**
  - `npx tsc -p tsconfig.test.json && node --test build-test/tests/pinball.test.js build-test/tests/tiro.test.js` pasa al 100%.

### T-15 · Crear auditoría estática del bundle (`dist/`) y restricciones offline
- **Archivo destino:** `tests/bundle-audit.test.ts`
- **Requisitos:** `PRD §0.1.1`, `§3`, `HUB-11`, `NFR-01`, `NFR-08`, `NFR-12`, `E2E-20`
- **Detalle:** Verificar tras `npm run build` que: (1) `dist/assets/` contiene exactamente **un** archivo `.js` (cero `import(` dinámico o chunks secundarios); (2) no aparecen `http://`, `https://`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `@font-face` remotos ni data-URIs de audio/imagen copiadas; (3) `dist/index.html` incluye una sola vez cada `data-testid` obligatorio de `ACEPTACION §6`.
- **Cómo comprobarla:**
  - `npm run build && npx tsc -p tsconfig.test.json && node --test build-test/tests/bundle-audit.test.js` pasa al 100%.

### T-16 · Redactar evidencias en `docs/` y ejecutar el Gate Final obligatorio
- **Archivos destino:** `docs/DECISIONS.md`, `docs/THIRD_PARTY_AUDIT.md`, `docs/CREATIVITY_LOG.md`, `docs/QA_REPORT.md`, `docs/FACTORY_RUN.md`
- **Requisitos:** `PRD §0.1.1`, `§0.1.5`, `§12`, `§14`
- **Detalle:** Documentar con datos reales de la construcción: ADRs, auditoría de cero código/assets de terceros, registro estructurado de las 3 mejoras creativas reversibles con resultados A/B, matriz QA honesta (distinguiendo pruebas ejecutadas en Node/build de las pruebas visuales reservadas al evaluador Chromium externo en Windows, conforme a `PRD §9` y `§15`) y bitácora de ejecución. Limpiar artefactos temporales de test si procede y correr el gate oficial.
- **Cómo comprobarla (GATE OBLIGATORIO):**
  1. `npm test` -> `0` fallos en todas las suites (`core-hub`, `circo`, `pinball`, `tiro`, `bundle-audit`).
  2. **Gate oficial del PRD (`§0.1.1`):**
     ```bash
     npm install && npx tsc --noEmit && npm run build
     ```
     Debe finalizar con código de salida `0`, `0` errores de TypeScript y `dist/` listo para empaquetado en `index.html` único.

