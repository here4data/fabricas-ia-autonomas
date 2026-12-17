# Plan de Arquitectura e Implementación · PRD 06 "Retro Arcade"

**Proyecto:** Retro Arcade — Gabinete *Crónicas del Éter*  
**Destinatario:** Agente CONSTRUCTOR (implementación sin ambigüedad a partir de `PRD-06.md`, `ACEPTACION.md` y `specs/06-retro-arcade/*`)

---

## 1. Dirección Visual, Temática y Sonora Original

### 1.1 Concepto estético unificado: *Gabinete Neón-Latón «Crónicas del Éter» (1987)*
Para cumplir con la originalidad estricta (`PRD §3, §5, §6, §7, §9`, `NFR-08`) sin imitar personajes, escenarios, música ni marcas de videojuegos comerciales existentes, los cuatro módulos comparten la identidad de una máquina recreativa electro-mecánica europea ficticia de finales de los años 80 que fusiona **fósforo CRT nocturno** y **relojería de latón luminiscente**:

1. **Arcade Hub (*Terminal Éter-CRT*):**
   - Fondo exterior al canvas (letterbox): pizarra anodizada `#080b12`. Marco del `<canvas>` con bisel sutil `#1e293b`.
   - En el lienzo `800×600`: fondo azul abisal `#0b1020`, rejilla de perspectiva suave y engranajes astrales animados en *attract mode* (congelados o suavizados si `reducirMovimiento === true`).
   - Tres tarjetas horizontales interactivas (`menuItems()`) con borde cian activo `#22d3ee`, insignia de récord individual, miniatura vectorial procedural de cada juego y pie de créditos genérico: `"Inspired by classic arcade mechanics · 100% Original Code, Art & Synth"`.
2. **Juego 1 — Circo (*Acróbatas del Cielo Cobalto*):**
   - **Escenario:** Cúpula de un observatorio astronómico nocturno (`#0d1326` a `#172554`) iluminada por faroles colgantes; sin carpas rojiblancas clásicas ni payasos.
   - **Personajes:** **Lumen** (traje cian `#38bdf8`, bufanda ámbar) y **Vesper** (traje coral-oro `#fbbf24`, visor blanco), dibujados mediante matrices de píxeles originales de **`16×16` unidades lógicas exactas** con 3 poses (espera en tabla, ascenso extendido y giro/descenso).
   - **Balancín y orbes:** Fulcro de latón `#d97706` en `y = 540` con brazos de energía que iluminan en verde/cian el extremo libre receptor (`orientacion`) y tres hileras de orbes flotantes: superior rubí (`#ff4d6d`, 10 pts), central zafiro (`#38bdf8`, 5 pts) e inferior ámbar solar (`#fde047`, 2 pts).
3. **Juego 2 — Pinball (*Pinball Sonda Astral*):**
   - **Escenario:** Tablero de telemetría espacial 16-bit sobre cubierta índigo `#0f172a`, carriles de plasma cian `#22d3ee`, rampa curva izquierda *"WARP CHUTE"* `#818cf8`, deflectores triangulares magenta `#e879f9` y tres núcleos de reactor circulares (`bumpers`) en rosa `#fb7185`, cian `#38bdf8` y oro `#facc15`.
   - **Bola y controles:** Esfera cromada (`r = 9`) con destello especular; flippers articulados de titanio-neón y medidor graduado para el resorte del émbolo derecho.
4. **Juego 3 — Galería Alada (*Galería Alada de Bruma*):**
   - **Escenario:** Pradera crepuscular de feria mecánica con cielo degradado violeta-cobre-ámbar (`#1e1b4b -> #9a3412 -> #f59e0b`), colinas en silueta y seto frontal de hojas de bronce `#14532d`/`#ca8a04`.
   - **Compañero original:** **Bruma**, búho mecánico de latón bruñido (`#d97706` / `#fef08a`) con lentes esmeralda `#10b981`, cabeza giratoria articulada y alas plegables de cobre. **Cero perros y cero risas burlonas.**
   - **Objetivos:** Patos mecánicos de cuerda (*autómatas alados de feria*) con placas de cobre, llave dorsal giratoria y alas de hojalata animadas.

### 1.2 Paleta de alto contraste y tipografía local
- Texto primario HUD/UI: `#f8fafc` sobre `#0b1020` / `#0f172a` (contraste `> 14:1`, supera ampliamente WCAG AA `4.5:1`).
- Acentos semánticos: Selección/Activo `#22d3ee` (`> 9:1`), Alerta/Bono `#facc15` (`> 11:1`), Peligro/Tilt/Fallo `#fb7185` (`> 6.5:1`).
- Tipografía 100% local de sistema (`'Courier New', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`), cero `@font-face` remotos.
- Foco teclado: contorno visible `2px solid #facc15` con `outline-offset: 2px` en todos los botones y casillas HTML.

### 1.3 Catálogo de síntesis sonora procedural (Web Audio API)

| Evento | Síntesis procedural (sin samples externos) | Duración |
|---|---|---|
| Navegación / UI click | Oscilador `triangle` `520 -> 780 Hz`, gain `0.08 -> 0.001` exponencial | `45 ms` |
| Circo: Rebote (`boing`) | Oscilador `sine` + `triangle` con barrido `190 -> 480 Hz` proporcional a `d` | `120 ms` |
| Circo: Globo (`pop`) | Ruido blanco filtrado pasa-banda (`1200 Hz`) + `sine` `600 -> 180 Hz` (tono según fila) | `70 ms` |
| Circo: Caída / Vida menos | Oscilador `sawtooth` filtrado `420 -> 95 Hz` lineal descendente | `320 ms` |
| Circo / Galería: Bono / Nivel | Arpegio de 3 notas `square` suave (`523, 659, 784 Hz`) | `240 ms` |
| Pinball: Flipper / Émbolo | Impulso corto `triangle` `140 -> 310 Hz` (flipper) / `110 -> 260 Hz` (émbolo) | `65 ms` |
| Pinball: Bumper / Slingshot | Campana FM simple (`sine` `880 -> 440 Hz` / `620 -> 300 Hz`) | `90 ms` |
| Pinball: Tilt | Zumbido grave `sawtooth` `130 -> 85 Hz` | `250 ms` |
| Galería: Disparo | Burst de ruido blanco con filtro pasa-bajos (`1800 -> 220 Hz`) | `95 ms` |
| Galería: Bruma (captura / ulular) | Captura: doble nota `triangle` `660 -> 880 Hz`; Huida (`shrug`): ulular `sine` con vibrato `390 -> 290 Hz` | `260 ms` |

---

## 2. Arquitectura de Módulos, Árbol de Archivos y Build

### 2.1 Configuración estricta del proyecto (`PRD §0.1.1`)
- `package.json`:
  - `"type": "module"`.
  - `"scripts"`: `"dev": "vite"`, `"build": "vite build"`, `"typecheck": "tsc --noEmit"`, `"test": "tsc -p tsconfig.test.json && node --test build-test/tests/*.test.js"` (añadiendo `build-test/` en `.gitignore`).
  - `"devDependencies"`: **exclusivamente** `"typescript": "^5.6.3"` y `"vite": "^5.4.11"`. **Sin `dependencies`**.
- `tsconfig.json`: `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "Bundler"`, `"strict": true`, `"noImplicitAny": true`, `"noUncheckedIndexedAccess": true`, `"noEmit": true`, `"lib": ["ES2022", "DOM", "DOM.Iterable"]`, `"include": ["src"]`.
- `tsconfig.test.json`: extiende `tsconfig.json` con `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"noEmit": false`, `"outDir": "build-test"`, `"include": ["src/core/**/*", "src/games/**/*", "tests/**/*"]` para ejecutar `node:test` nativo sobre motores y contratos puros sin instalar librerías adicionales.
- `vite.config.ts`:
  - `base: './'`, `build.target: 'es2022'`, `build.cssCodeSplit: false`, `build.assetsInlineLimit: 100000000`, `build.modulePreload: { polyfill: false }`, `build.rollupOptions.output.inlineDynamicImports: true`. Garantiza un único archivo JS y un único CSS en `dist/`, sin `import()` dinámico, 100% compatible con `fabricas/html_unico.py`.

### 2.2 Estructura modular y responsabilidad por archivo

| Ruta | Responsabilidad única y acotada |
|---|---|
| `index.html` | Cascarón HTML semántico con todos los `data-testid` obligatorios, contenedor del `<canvas data-testid="pantalla" width="800" height="600">` y `<script type="module" src="/src/main.ts">`. |
| `src/styles.css` | Estilos embebibles del gabinete: layout flex sin solapamientos en los 5 viewports, barra global, controles táctiles, modal `ayuda`, `:focus-visible` y alto contraste. |
| `src/types.ts` | Contratos TypeScript exactos para `window.__arcade`, estados públicos (`EstadoArcade`, `EstadoCirco`, `EstadoPinball`, `EstadoTiro`), `JuegoInterno` y eventos de entrada. |
| `src/core/rng.ts` | PRNG determinista `mulberry32(seed)` con métodos `next()`, `range(min, max)`, `int(min, max)` y `pick(arr)`. Única fuente de azar de toda la app. |
| `src/core/storage.ts` | Servicio de récords (`retroArcade.v1.{circus,pinball,duck}`): sonda de lectura/escritura segura en `try/catch`, validación estricta `/^\d+$/`, fallback a `'memoria'` y escritura solo al superar récord. |
| `src/core/audio.ts` | Sintetizador Web Audio procedural: creación diferida tras gesto de usuario, guarda estricta `if (this.mute) return;` antes de cualquier `.start()`, registro de nodos activos y parada inmediata en `mute`/`menu`/`pausa`. |
| `src/core/input.ts` | Router contextual de teclado y puntero/touch, cola de retención mínima de 1 tick (*input latch*), remapeo exacto `(clientX, clientY) -> (0..800, 0..600)` y liberación total en `blur`/`visibilitychange`/`menu`. |
| `src/core/scheduler.ts` | Bucle único `requestAnimationFrame` + acumulador racional de ticks fijos (`60 Hz`), soporte de `?manual=1` y exposición de `paso(ms)` libre de deriva en punto flotante. |
| `src/core/sprites.ts` | Primitivas reutilizables Canvas 2D y matrices de píxeles originales (`16×16` de Lumen y Vesper, búho Bruma, patos mecánicos de cobre, efectos CRT y partículas). |
| `src/hub/menu.ts` | Renderizado del menú CRT, animación procedural de *attract mode*, geometría de `menuItems()`, selección por flechas/`Enter`/puntero y textos de ayuda contextual por pantalla. |
| `src/hub/arcade.ts` | Orquestador central: monta/destruye juegos garantizando `simulaciones ∈ {0, 1}`, enlaza botones DOM `data-testid`, gestiona foco/pausa y publica `window.__arcade`. |
| `src/games/circo/physics.ts` | Función pura `impulso(d, v)`, cinemática aérea, colisión con extremo libre del balancín y colisión discreta con orbes/globos. |
| `src/games/circo/circoGame.ts` | Estado, ciclo de vida, 4 `fixture(...)`, progresión de filas/vidas/niveles, mejora reversible `modoEstelar` y renderizado Canvas 800×600 de Circo. |
| `src/games/pinball/physics.ts` | Integrador trapezoidal de 4 substeps (`g = 0.25`), colisiones círculo-segmento, círculo-círculo (bumpers) y círculo-cápsula rotatoria (flippers con transferencia de velocidad tangencial). |
| `src/games/pinball/table.ts` | Geometría exacta de la mesa espacial: paredes, carril de émbolo con compuerta unidireccional, rampa izquierda, slingshots, 3 bumpers, `carrilesPos()`, `zonaLibre()` y `drenajePos()`. |
| `src/games/pinball/pinballGame.ts` | Estado, reglas ABC (`x2`), 3 bolas, penalización `TILT` (120 ticks / cooldown 300 ticks), `colocarBola`, mejora reversible `modoMision` y renderizado de Pinball. |
| `src/games/tiro/tiroGame.ts` | Máquina de 11 estados de Galería Alada, coreografía de Bruma, generador exacto de 10 patos/nivel, cola `disparar(x, y)` al tick siguiente, `destello` de 2 ticks, mejora `modoRafagaDorada` y renderizado. |
| `src/main.ts` | Punto de entrada síncrono: lee `?seed=` y `?manual=1`, instancia `ArcadeController`, asigna `window.__arcade` e inicia el loop visual. |
| `tests/*.test.ts` | Suite determinista en `node:test` para física pura, monotonía de `impulso`, 4 substeps/no-tunneling, máquina de estados de Tiro, acumulador `paso(ms)`, storage y mejoras A/B. |
| `docs/*.md` | Los 5 reportes auxiliares exigidos en `PRD §0.1.5` y `§14`. |

---

## 3. Modelo de Estado, Scheduler Fijo y Ciclo de Vida

### 3.1 Acumulador exacto de `paso(ms)` y modo `?manual=1` (`ACEPTACION §1, §2, §9`)
Para evitar el error clásico IEEE-754 donde `5 × (10 * 60 / 1000)` produce `0.9999999999999999` (`floor = 0` en lugar de `1`):
```ts
// En Scheduler: 1 tick = 1000 / 60 ms
private accTicks = 0;

public paso(ms: number): void {
  if (!Number.isFinite(ms) || ms <= 0) return;
  this.accTicks += (ms * 60) / 1000;
  const ticks = Math.floor(this.accTicks + 1e-9);
  if (ticks > 0) {
    this.accTicks = Math.max(0, this.accTicks - ticks);
    for (let i = 0; i < ticks; i++) {
      this.onTick(); // incrementa arcade.tick en +1, procesa juego activo y limpia latches de 1 tick
    }
  }
}
```
- `paso(1000 / 60)`: `accTicks = 1.0000000000000002` -> ejecuta **exactamente 1 tick** y guarda residuo despreciable sin deriva.
- `paso(50)` frente a `5 × paso(10)` o `3 × paso(1000/60)`: ejecutan exactamente `3` ticks con **idéntico estado bit a bit**.
- En modo normal (`!manual`): el callback `requestAnimationFrame(now)` calcula `const dt = Math.min(50, Math.max(0, now - lastTime))` y llama `this.paso(dt)` antes de `this.render()`.
- En modo manual (`?manual=1`): `requestAnimationFrame` **únicamente invoca `this.render()`**; jamás llama `this.paso()`.

### 3.2 Gestión de ciclo de vida, `simulaciones` y pérdida de foco (`HUB-08`, `NFR-06`, `ACEPTACION §9`)
- `ArcadeController` mantiene `activeGame: JuegoModulo | null = null` y un contador auditado `mountedCount` (`0` en `'menu'`, incrementado al montar un juego y decrementado en `destroy()`). `estado().simulaciones` expone `mountedCount`.
- Al invocar `abrir(j)`: si `activeGame !== null`, ejecuta `activeGame.destroy()`, verifica `mountedCount === 0`, limpia inputs retenidos, detiene SFX previos e instancia únicamente el juego `j` (`mountedCount = 1`).
- Al invocar `menu()` o pulsar `Escape` / `btn-menu`: ejecuta `activeGame?.destroy()`, `activeGame = null` (`mountedCount = 0`), cierra `ayuda`, detiene todo nodo de audio de juego y pasa `pantalla = 'menu'`.
- **Foco (`window.blur` y `document.visibilitychange` hacia `'hidden'`):**
  1. `input.releaseAll()` suelta inmediatamente todas las teclas, punteros y botones táctiles sostenidos.
  2. `audio.stopAllActiveNodes()` silencia cualquier oscilador en curso.
  3. Si `pantalla === 'circo'` o `'pinball'` y `fase !== 'fin'` y `fase !== 'pausa'`, guarda `fasePrevia` y pasa `fase = 'pausa'`.
  4. Si `pantalla === 'tiro'` y `fase !== 'GAME_OVER'`, activa `pausadoInterno = true` congelando toda simulación y temporizadores **conservando intacto `estado().fase`** dentro de los 11 estados válidos del contrato.

---

## 4. Entrada Unificada, Latch de 1 Tick y Layout Responsive 4:3

### 4.1 Cola de retención mínima de 1 tick (`ACEPTACION §9`)
Para que un `keyboard.press` o tap instantáneo ocurrido entre dos llamadas a `paso()` cuente al menos 1 tick:
- `InputManager` mantiene cuatro conjuntos por código de acción lógica: `held` (actualmente presionado), `latched` (presionado desde el último tick ejecutado), `justPressed` (flanco de subida para acciones discretas como girar balancín, `T` tilt o pausa) y `activePointers: Map<number, string>` para multitouch independiente.
- Al ocurrir `keydown` / `pointerdown`: añade la acción a `held`, `latched` y (si no estaba ya en `held`) a `justPressed`.
- Al ocurrir `keyup` / `pointerup` / `pointercancel`: elimina la acción de `held` (pero **no** de `latched`).
- Durante `onTick()`: una acción continua (mover balancín, flipper izq/der, cargar émbolo) se evalúa activa si `held.has(a) || latched.has(a)`; una acción discreta se evalúa con `justPressed.has(a)`. Al **finalizar** ese tick se vacían `latched.clear()` y `justPressed.clear()`.
- **Routing contextual estricto (`HUB-06`):**
  - `Escape`: siempre vuelve al menú (`menu()`).
  - `KeyU`: siempre conmuta `mute` globalmente.
  - `KeyM`: activa flipper derecho **exclusivamente** cuando `pantalla === 'pinball'`; ignorada en menú, Circo y Galería.
  - `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Space`: llaman `event.preventDefault()` para impedir scroll de página.

### 4.2 Escalado exacto `4k × 3k` y disposición sin solapamientos (`HUB-07`, `UX-01`, `ACEPTACION §6, §8, §9`)
Estructura DOM vertical (`height: 100dvh; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: space-between; background: #080b12`):
1. **Barra superior (`#barra-global`, altura fija `40px`):** fila compacta con `btn-menu`, `btn-pausa`, `btn-reiniciar`, `btn-mute`, `btn-ayuda` (`font-size: 12px; padding: 4px 7px; gap: 4px`, cabe holgadamente en `375px` de ancho) más el badge `[data-testid="aviso-almacenamiento"]` (`hidden` cuando `almacenamiento === 'local'`).
2. **Escenario central (`#contenedor-canvas`):** aloja `<canvas data-testid="pantalla" width="800" height="600">` y el panel superpuesto `[data-testid="ayuda"]` (oculto salvo toggle con `btn-ayuda`).
3. **Zona inferior contextual (`#barra-inferior`, altura `0px`–`68px`):**
   - En `pantalla === 'menu'` (sin `ayuda` abierta): aloja el nodo único `#panel-opciones` con las casillas `<input type="checkbox" data-testid="opt-destellos">` y `<input type="checkbox" data-testid="opt-movimiento">`. Cuando `ayuda` se abre en cualquier pantalla, `#panel-opciones` se mueve por `appendChild` dentro de `[data-testid="ayuda"]` y regresa a `#barra-inferior` al cerrarse: así **existe un único nodo por `data-testid` en todo el DOM** y es accesible tanto desde el menú como desde `ayuda`.
   - En pantalla táctil (`matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0 || window.innerWidth <= 640`): muestra `[tactil-izq, tactil-der, tactil-girar]` en `circo`, `[tactil-flipper-izq, tactil-flipper-der, tactil-embolo, tactil-tilt]` en `pinball` y se oculta en `tiro` y `menu`.
4. **Cálculo exacto 4:3 del `<canvas>`** (en `resize` y cambios de pantalla):
   ```ts
   const availW = Math.max(160, window.innerWidth - 8);
   const availH = Math.max(120, window.innerHeight - headerHeight - bottomHeight - 8);
   const k = Math.max(1, Math.floor(Math.min(availW / 4, availH / 3)));
   canvas.style.width = `${4 * k}px`;
   canvas.style.height = `${3 * k}px`;
   ```
   Dimensiones resultantes comprobadas: `1440×900 -> 1136×852`, `1280×720 -> 896×672`, `800×600 -> 736×552`, `390×844 (táctil) -> 380×285`, `375×667 (táctil) -> 364×273`. En todos los casos `width / height === 4 / 3` al píxel exacto, el letterbox queda fuera del `<canvas>`, y ningún control se sale ni se superpone.
5. **Remapeo de puntero/touch:** `lx = ((clientX - rect.left) / rect.width) * 800`, `ly = ((clientY - rect.top) / rect.height) * 600`.

---

## 5. Especificación Exacta de Motores, Física y Máquinas de Estado

### 5.1 Juego 1: Circo (*Acróbatas del Cielo Cobalto* — `src/games/circo/`)

#### Geometría y parámetros físicos (espacio lógico `800×600`, `1 tick = 1/60 s`)
- **Balancín:** pivote en `pivoteY = 540`, semiancho de tabla `halfArm = 56` px (longitud total `112` px). Rango permitido de `pivoteX`: `[72, 728]` (mantiene ambos extremos siempre dentro de `[16, 784]`). Velocidad por teclado/botón táctil: `7.5` px/tick; con puntero/arrastre sobre el canvas sigue `lx` sujeto a `[72, 728]`.
- **Orientación (`orientacion: 'izq' | 'der'`):** indica qué brazo está **elevado y libre para recibir**. Si `orientacion === 'izq'`, el segmento receptor libre es `[pivoteX - 56, pivoteX - 4]` (superficie `y = 532`) y el acróbata en espera (`enVuelo: false`) reposa centrado en `pivoteX + 36, y = 536`. Si `'der'`, el segmento receptor es `[pivoteX + 4, pivoteX + 56]` y la espera en `pivoteX - 36, y = 536`.
- **Inversión (`Espacio` / clic en canvas / `tactil-girar`):** con `flipCooldown === 0`, alterna inmediatamente `orientacion` (`'izq' <-> 'der'`), reubica al acróbata en espera en el extremo opuesto de la tabla sin alterar al acróbata en vuelo ni `puntaje`, y fija `flipCooldown = 3` ticks.
- **Sprites `16×16`:** ambos acróbatas se renderizan centrados en `(x, y)` ocupando exactamente `[x - 8, x + 8] × [y - 8, y + 8]`.
- **Estado inicial al abrir (`fase = 'jugando'`):** `vidas = 5`, `puntaje = 0`, `nivel = 1`, `pivoteX = 400`, `orientacion = 'izq'`. Acróbata 0 en vuelo alcanzable `{ x: 364, y: 250, vx: 0, vy: 0, enVuelo: true }` (cae directo hacia el brazo libre izquierdo si no se mueve); Acróbata 1 en espera `{ x: 436, y: 536, vx: 0, vy: 0, enVuelo: false }`. Gravedad aérea: `g_circo = 0.18 + Math.min(0.06, (nivel - 1) * 0.015)` px/tick²; rebote elástico limpio en paredes laterales `x ∈ [16, 784]` y techo suave en `y = 48` (`vy = Math.abs(vy) * 0.6`).

#### Función pura `impulso(d, v)` y recepción (`CIR-02`, `CIR-03`, `ACEPTACION §3`)
```ts
export function impulso(d: number, v: number): { vy: number; angulo: number } {
  const dc = Math.max(0, Math.min(1, Number.isFinite(d) ? d : 0));
  const vc = Math.max(0.5, Number.isFinite(v) ? Math.abs(v) : 0.5);
  const base = 7.4 + 6.0 * (1 - Math.exp(-vc / 12));
  const vy = base * (0.72 + 0.46 * dc); // estrictamente creciente en dc y vc; siempre positiva (hacia arriba)
  const angulo = 5 + 25 * dc;           // grados: 5° en pivote (d=0) -> 30° en extremo (d=1)
  return { vy, angulo };
}
```
- **Detección de recepción válida:** cuando el acróbata en vuelo desciende (`vy > 0`) y su base cruza `y = 532` (`prevY <= 532 && currY >= 532` o `currY ∈ [528, 546]`) con `x` dentro del brazo libre ampliado por tolerancia de medio sprite (`±10` px):
  1. Calcula `d = Math.min(1, Math.max(0, (Math.abs(x - pivoteX) - 4) / 52))` y `const { vy, angulo } = impulso(d, currVy)`.
  2. El acróbata que aterriza pasa a `enVuelo = false` sobre ese brazo; el compañero que esperaba pasa a `enVuelo = true` con `launched.vy = -vy` y `launched.vx = sideSign * Math.min(5.2, vy * Math.sin((angulo * Math.PI) / 180) * 0.48)` (`sideSign` dirige suavemente hacia el centro/arco jugable).
  3. `orientacion` se invierte automáticamente al brazo que acaba de quedar libre.
- **Fallo / caída (`CIR-07`):** si el acróbata en vuelo alcanza el suelo `y >= 568` sin recepción válida, reproduce SFX descendente, resta `vidas -= 1`. Si `vidas <= 0`, fija `vidas = 0` y `fase = 'fin'`. Si `vidas > 0`, restaura situación limpia de juego (`x = orientacion === 'izq' ? pivoteX - 36 : pivoteX + 36, y = 250, vx = 0, vy = 0, enVuelo = true`).

#### Filas de globos, bonificación y fixtures (`CIR-05`, `CIR-06`, `ACEPTACION §3, §9`)
- **3 filas:** `y = [105, 150, 195]`, `puntos = [10, 5, 2]`, `direccion = [1, -1, 1]`, rapidez base `[1.3, 1.0, 0.8] * (1 + 0.12 * (nivel - 1))` px/tick (tope `2.6`). Cada fila contiene **10 globos** iniciales equiespaciados en `[35, 765]` (paso `74` px) que envuelven cíclicamente dentro de `[30, 770]` para estar siempre visibles.
- **Colisión única:** radio efectivo `18` px. Al colisionar con un globo `vivo === true`, marca `globo.vivo = false` (**sin eliminar ni reordenar el elemento del arreglo**), suma `fila.puntos` una sola vez y emite SFX `pop`.
- **Limpieza de fila:** cuando `fila.globos.every(g => !g.vivo)`:
  - Si es la fila `0` (`10 pts`, roja) y aún no otorgó bono en este ciclo de fila, suma `+1` a `vidas` hasta un máximo de **`9`**.
  - Activa `fase = 'transicion'` durante `18` ticks (en `'transicion'` el acróbata congela su caída para no perder vidas), repone los 10 globos de esa fila con `vivo = true` y regresa a `'jugando'`. Cuando las 3 filas han sido limpiadas al menos una vez en el nivel actual, incrementa `nivel += 1`.
- **Fixtures exactas:**
  - `fixture('recepcion')`: asegura `fase = 'jugando'`; coloca al acróbata `enVuelo` en `x = pivoteX + (orientacion === 'izq' ? -38 : 38)`, `y = 514`, `vx = 0`, `vy = 9.6`.
  - `fixture('caida')`: asegura `fase = 'jugando'`; coloca al acróbata `enVuelo` lejos de la tabla (`x = pivoteX < 400 ? 690 : 110`), `y = 552`, `vx = 0`, `vy = 8.5` (toca suelo `568` en 2 ticks).
  - `fixture('globo', fila, i)`: asegura `fase = 'jugando'`; lee `g = filas[fila].globos[i]` y coloca al acróbata `enVuelo` en `x = g.x`, `y = rowY[fila] + 6`, `vx = filas[fila].direccion * rowSpeed[fila]`, `vy = -6.5` (subiendo directo al centro del globo `i`).
  - `fixture('dejarUno', fila)`: en `filas[fila].globos`, fija `globos[0].vivo = true` y para todo `k >= 1` fija `globos[k].vivo = false`.
- **Mejora creativa reversible (`CIR-09`):** interruptor `modoEstelar` (por defecto `false`). Activo: aparece un *Aro de Sincronía* en `y = 310`; atravesarlo amplía temporalmente la zona de recepción y suma bono estelar, documentado y probado A/B en `tests/`.

---

### 5.2 Juego 2: Pinball (*Pinball Sonda Astral* — `src/games/pinball/`)

#### Integrador exacto de 4 substeps y gravedad `g = 0.25` (`PIN-03`, `PIN-08`, `ACEPTACION §4`)
Cada tick lógico ejecuta `SUBSTEPS = 4` pasos con `h = 0.25` tick y `G = 0.25` px/tick² (sin rozamiento aéreo artificial en caída libre; tope de seguridad `MAX_SPEED = 17` px/tick):
```ts
for (let s = 0; s < 4; s++) {
  updateFlippersSubstep(h); // avanza ángulo de flippers a velocidad angular finita
  if (!enCarrilReposo) {
    const vyPrev = bola.vy;
    bola.vy += G * h; // +0.0625 px/tick por substep -> +0.25 exacto por tick
    bola.x += bola.vx * h;
    bola.y += 0.5 * (vyPrev + bola.vy) * h; // integración trapezoidal exacta en binario
  }
  resolveAllCollisions();   // paredes, rampa, slingshots, bumpers y cápsulas de flippers
  checkSensorsSubstep();    // cruce de carriles ABC, sensor de rampa y drenaje
}
```
- **Propiedad exacta en `zonaLibre()` (`{ x: 380, y: 305 }`):** al ejecutar `colocarBola(380, 305, 0, 0)` y avanzar `20` ticks, `bola.vy === 5.0` y `bola.y === 355.0` (`Δy = 50.0` exacto, cero colisiones durante `>30` ticks).

#### Geometría del tablero (`800×600`), flippers, bumpers, carriles ABC y tilt
- **Recinto de mesa:** `x ∈ [210, 590]`, `y ∈ [28, 585]`, radio de bola `bola.r = 9`. Carril de saque derecho en `x ∈ [554, 586]` separado por muro interior `x = 550` (`y ∈ [120, 560]`), coronado por arco curvo superior (`6` segmentos poligonales de `(586, 120)` a `(310, 34)`) y válvula unidireccional en `(550, 105)` que impide el reingreso al carril de saque.
- **Émbolo (`PIN-01`):** bola inicial en `(570, 515)` con `fase = 'lanzamiento'`. Mientras la bola repose en el carril de saque (`x > 550 && y > 485`) y se mantenga `↓`/`Espacio`/`tactil-embolo`, `carga = Math.min(1, carga + 1 / 45)`. Al soltar con `carga > 0`, imprime `bola.vy = -(4.8 + 10.7 * carga)` (monótona estricta: de `-4.8` a `-15.5` px/tick), fija `carga = 0` y `fase = 'jugando'`.
- **3 Carriles superiores A, B, C (`PIN-05`, `ACEPTACION §4`):** `carrilesPos()` devuelve `[{ x: 330, y: 105 }, { x: 380, y: 105 }, { x: 430, y: 105 }]`, separados por tabiques cortos `x ∈ {305, 355, 405, 455}` (`y ∈ [90, 122]`) dejando paso libre vertical arriba y abajo. Se enciende `carriles[i] = true` (si `!tilt`) únicamente al **cruzar** el segmento horizontal `y = 105` con `|bola.x - cx_i| <= 14` (`(prevY >= 105 && bola.y < 105) || (prevY <= 105 && bola.y > 105)`), sumando `+50 * multiplicador`. Cuando los 3 quedan encendidos, activa `multiplicador = 2` (tope `2`, sin acumulación exponencial) y reinicia `carriles = [false, false, false]` para permitir nuevos ciclos.
- **Rampa espacial izquierda (`E2E-25`):** canal ascendente en `x ∈ [216, 254]` con entrada en `y = 355` alcanzable desde el flipper derecho; cruzar su sensor en `(235, 150)` hacia arriba otorga `+150 * multiplicador` y conduce la bola a la galería superior sobre A-B-C.
- **3 Bumpers (`PIN-04`):** `[{ x: 330, y: 185, r: 20 }, { x: 430, y: 185, r: 20 }, { x: 380, y: 238, r: 20 }]`. Colisión círculo-círculo corrige penetración, refleja velocidad e impone rapidez normal saliente `>= 6.8` px/tick. Si `cooldown[i] === 0` y `!tilt`, suma exactamente **`+100 * multiplicador`**, activa `flash[i] = 8` ticks y `cooldown[i] = 6` ticks.
- **2 Slingshots (`PIN-05`):** triángulos en `(248,420)-(248,485)-(295,498)` y `(512,420)-(512,485)-(465,498)`; la hipotenusa activa rebota con impulso normal `7.2` px/tick y suma `+25 * multiplicador` (cooldown `6` ticks, `0` en tilt).
- **Flippers dinámicos (`PIN-02`, `PIN-09`):** cápsulas de radio `6` px y longitud `62` px.
  - Izquierdo: pivote `(305, 518)`, ángulo reposo `+0.48` rad, activo `-0.48` rad (`ω_max = 0.36` rad/tick = `0.09` rad/substep).
  - Derecho: pivote `(455, 518)`, ángulo reposo `Math.PI - 0.48` (`≈ 2.6616` rad), activo `Math.PI + 0.48` (`≈ 3.6216` rad).
  - En colisión círculo-cápsula a distancia `r_arm` del pivote con velocidad angular instantánea `ω_tick`, la velocidad del punto de contacto `v_contact = (-sin(θ) * ω_tick * r_arm, cos(θ) * ω_tick * r_arm)` transfiere impulso directo `v_rel_n` con restitución `0.45` + componente tangencial `0.62 * dot(v_contact, normal)` (impulso ascendente claro al golpear frente a flipper pasivo). Cero divisiones por cero (`dist < 1e-6` usa normal perpendicular del segmento).
- **Drenaje y 3 bolas (`PIN-06`, `ACEPTACION §4, §9`):** `drenajePos()` devuelve `{ x: 380, y: 552 }` (hueco central entre puntas `[360, 400]`). Al cruzar `bola.y >= 578`: resta `bolas -= 1`, resetea `multiplicador = 1`, `carriles = [false, false, false]`, `tilt = false`, `carga = 0`. Si `bolas > 0`, sirve nueva bola en `(570, 515)` con `fase = 'lanzamiento'`; si `bolas === 0`, fija `fase = 'fin'`.
- **Tilt (`PIN-07`):** pulsar `T` o `tactil-tilt` con `tiltCooldown === 0` activa `tilt = true`, `fase = 'tilt'`, `tiltTimer = 120` ticks (2 s) y `tiltCooldown = 300` ticks (5 s). Durante `tilt`, los flippers vuelven a reposo y ningún elemento suma puntos ni enciende carriles; al expirar `tiltTimer`, `tilt = false` y `fase = 'jugando'` (o `'lanzamiento'` si está en saque).
- **Mejora creativa reversible (`PIN-10`):** interruptor `modoMision` (por defecto `false`); al encenderse, impactar los 3 bumpers habilita una diana central temporal *Reactor Core*.

---

### 5.3 Juego 3: Galería Alada (*Galería Alada de Bruma* — `src/games/tiro/`)

#### Máquina finita de 11 estados y duraciones exactas (`PRD §7.1`, `ACEPTACION §5, §9`)
- Estado inicial tras `abrir('tiro')`: `fase = 'INTRO_COMPANION'`, `nivel = 1`, `umbral = 6`, `patosNivel = 0`, `aciertos = 0`, `balas = 3`, `tiempoRestante = 10`, `puntaje = 0`, `destello = false`, `patos = []`.
- Función de umbral por nivel (`DUCK-07`, `DUCK-08`): `umbralNivel(n) = n === 1 ? 6 : n === 2 ? 7 : n === 3 ? 8 : 9`.
- Tiempo de vuelo por oleada (`DUCK-09`): `tiempoOleada(n) = Math.max(5, 10 - (n - 1) * 0.75)` segundos (`10.0` s en nivel 1). Solo decrece (`-= 1/60`) cuando `fase === 'FLYING'`.
- **Transiciones deterministas:**
  1. `'INTRO_COMPANION'` (`72` ticks = `1.2` s): ticks `0..24` Bruma planea hasta `(400, 428)`; ticks `25..48` gira la cabeza a izquierda y derecha; ticks `49..72` desciende tras el seto (`y = 492`). Ignora disparos (`balas` sigue en `3`). Pasa a `'SPAWN'`.
  2. `'SPAWN'` (`10` ticks): calcula tamaño de oleada `k` usando el PRNG con semilla (`1` o `2` patos, forzando `k = 1` si `10 - patosNivel === 1`, de modo que la suma de patos del nivel sea **exactamente `10`**). Recarga `balas = 3`, fija `tiempoRestante = tiempoOleada(nivel)`, incrementa `patosNivel += k` y crea `k` patos en `y = 432` con `{ id, x, y, vivo: true, estado: 'volando' }` y velocidad ascendente-diagonal (`speed = 2.6 + (nivel - 1) * 0.35` px/tick). Al terminar pasa a `'FLYING'`.
  3. `'FLYING'`:
     - **Cola `disparar(x, y)` al tick siguiente (`ACEPTACION §9`):** invocar `disparar(x, y)` (o hacer clic/tap en el `<canvas>`) cuando `fase === 'FLYING'` y `balas > 0` encola `{ x, y }` en `shotQueue` sin mutar estado síncronamente.
     - Al **inicio** del siguiente tick (antes de mover los patos para que `disparar(p.x, p.y)` impacte el centro exacto leído en el tick previo), si `shotQueue` tiene un disparo y `balas > 0`:
       - Consume `balas -= 1`, guarda `(lastShotX, lastShotY)` y activa el contador global `destelloTicks = 2`.
       - Evalúa colisión contra patos con `vivo === true && estado === 'volando'` con hitbox centrada `|x - pato.x| <= 24 && |y - pato.y| <= 20` (coherente con el sprite `44×34` centrado en `(pato.x, pato.y)`). Si acierta (máximo 1 pato por bala, el más cercano al disparo): `pato.vivo = false`, `pato.estado = 'cayendo'`, `aciertos += 1`, `puntaje += 100`.
     - Luego actualiza patos en vuelo (cambios suaves de rumbo cada `45..70` ticks con `rng`, rebote limpio en `x ∈ [42, 758]` y `y ∈ [52, 432]`) y patos `'cayendo'` (`vy = 5.5` hasta `y >= 450`, donde pasan a `estado = 'fuera'`).
     - **Cierre de oleada** (evaluado tras resolver disparos del tick): cuando `patos.every(p => !p.vivo)` **o** `balas === 0` **o** `tiempoRestante <= 0`:
       - Si todos murieron (`survivors === 0`): pasa a `'HIT_FALL'` (permanece hasta que todos lleguen a `'fuera'`, mínimo `12` ticks) -> `'COMPANION_RETRIEVE'` (`28` ticks, Bruma muestra captura) -> `'NEXT_WAVE'` (`10` ticks).
       - Si hubo captura parcial (`hitsInWave > 0 && survivors > 0`, `PRD §7.1 PROP`): pasa primero a `'HIT_FALL'` -> `'COMPANION_RETRIEVE'` (`24` ticks) y **después** marca sobrevivientes como `estado = 'huyendo'` (`vy = -7.2`) pasando a `'FLY_AWAY'` (`24` ticks, cartel `"FLY AWAY"`) -> `'COMPANION_SHRUG'` (`26` ticks, Bruma encoge alas y ulula) -> `'NEXT_WAVE'` (`10` ticks), sin doble conteo.
       - Si hubo `0` aciertos (`hitsInWave === 0 && survivors > 0`, `E2E-16`, `E2E-24`): marca inmediatamente sobrevivientes `estado = 'huyendo'` (`vy = -7.2`) y pasa directo a `'FLY_AWAY'` (`24` ticks; al salir por `y < -20` pasan a `'fuera'`) -> `'COMPANION_SHRUG'` (`26` ticks) -> `'NEXT_WAVE'` (`10` ticks).
  4. `'NEXT_WAVE'`: si `patosNivel < 10`, vuelve a `'SPAWN'`; si `patosNivel === 10`, pasa a `'LEVEL_RESULT'` (`36` ticks; si `aciertos === 10` otorga bono visible de perfección `+500` pts).
  5. `'LEVEL_RESULT'`: si `aciertos >= umbral`, pasa a `'NEXT_LEVEL'` (`28` ticks: incrementa `nivel += 1`, recalcula `umbral`, resetea `patosNivel = 0`, `aciertos = 0`, anuncia nuevo requisito y va a `'SPAWN'`); si `aciertos < umbral`, pasa a `'GAME_OVER'`.

#### Regla exacta del destello de 2 ticks (`DUCK-05`, `ACEPTACION §5, §9`)
- Contador independiente de `fase`: al inicio de cada tick de Tiro, **antes** de procesar `shotQueue`, si `destelloTicks > 0` ejecuta `destelloTicks -= 1`. Si en ese mismo tick se resuelve un disparo válido de `shotQueue`, fija `destelloTicks = 2`. `estado().destello` devuelve `destelloTicks > 0`.
  - Secuencia resultante tras `disparar(x, y)`: antes de `paso` -> `false`; tras tick 1 -> `true` (`destelloTicks === 2`); tras tick 2 -> `true` (`destelloTicks === 1`); tras tick 3 -> `false` (`destelloTicks === 0`). Exactamente **2 ticks lógicos** incluso si el disparo cerró la oleada.
- Renderizado del destello:
  - Con `reducirDestellos === false` (valor inicial): dibuja un rectángulo luminoso cálido `rgba(255, 250, 235, 0.82)` sobre todo el lienzo `800×600` (ilumina el `100%` > `50%` del canvas durante esos 2 ticks).
  - Con `reducirDestellos === true` (`opt-destellos` marcado): **no** dibuja rectángulo global; traza únicamente dos anillos concéntricos tenues (`r = 16` y `r = 28` px) en `(lastShotX, lastShotY)`, manteniendo `estado().destello === true` durante los mismos 2 ticks.
- Cursor: `canvas.style.cursor = (pantalla === 'tiro' && fase === 'FLYING') ? 'none' : 'pointer'` (o `'default'`), dibujando mira retro en Canvas en `(pointerX, pointerY)` (y retícula temporal de `18` ticks al disparar por touch).
- **Mejora creativa reversible (`DUCK-11`):** interruptor `modoRafagaDorada` (por defecto `false`); encendido añade brisa lateral visible y bono por racha de primer disparo sin tocar las 3 balas ni los umbrales.

---

## 6. Persistencia y Motor de Audio Seguro

### 6.1 Persistencia resiliente (`src/core/storage.ts` — `HUB-03`, `HUB-04`, `ACEPTACION §7`)
1. Claves exactas: `circo -> 'retroArcade.v1.circus'`, `pinball -> 'retroArcade.v1.pinball'`, `tiro -> 'retroArcade.v1.duck'`.
2. Al inicializar, ejecuta dentro de `try { ... } catch { modo = 'memoria'; }`:
   - Accede a `const ls = window.localStorage` (protegiendo el getter por si lanza `SecurityError`).
   - Ejecuta sonda de escritura/borrado `ls.setItem('__retroArcade_test__', '1'); ls.removeItem('__retroArcade_test__');` para detectar inmediatamente bloqueo de escritura en `file://` o modo privado estricto y mostrar `[data-testid="aviso-almacenamiento"]` desde el arranque.
   - Lee cada clave: solo acepta cadenas que cumplan `/^\d+$/` con `Number.isSafeInteger(Number(val))`; cualquier `null`, negativo, decimal, `NaN` o JSON corrupto se descarta silenciosamente como `0`.
3. Al actualizar puntaje en partida: si `nuevoPuntaje > records[juego]`, actualiza `records[juego] = nuevoPuntaje` en memoria y escribe en `localStorage` únicamente esa clave dentro de `try/catch` (si falla en caliente, conmuta `almacenamiento = 'memoria'` y activa `[data-testid="aviso-almacenamiento"]` sin perder los récords de la sesión).

### 6.2 Audio Web Audio API sin fugas (`src/core/audio.ts` — `HUB-09`, `NFR-04`, `ACEPTACION §8, §9`)
1. **Cero nodos en `mute`:** todos los métodos públicos comienzan con `if (this.mute) return;` **antes** de instanciar `OscillatorNode`, `AudioBufferSourceNode` o llamar `.start()`. El evaluador que cuente invocaciones a `.start()` observará exactamente **`0`** llamadas mientras `mute === true`.
2. **Desbloqueo por gesto:** `AudioContext` se instancia perezosamente en el primer evento real de usuario (`pointerdown`, `keydown`, `click`) y nunca en `DOMContentLoaded` ni en *attract mode*. Si no existe `AudioContext` o lanza error, entra en modo silencioso sin romper `mute` ni el gameplay.
3. **Limpieza activa:** cada fuente iniciada se guarda en `activeSources: Set<AudioScheduledSourceNode>` y se elimina en su `onended`. Al activar `mute`, pausar, perder foco o volver a `menu()`, se itera `activeSources` invocando `try { node.stop(); node.disconnect(); } catch {}` y vaciando el conjunto.

---

## 7. Decisiones Arquitectónicas (ADRs) y Alternativas Descartadas

| ID | Decisión adoptada | Alternativa descartada y motivo |
|---|---|---|
| **ADR-001** | Stack puro TypeScript 5 + Vite 5 con `0` dependencias runtime y `inlineDynamicImports: true`. | *Phaser / Pixi / Matter.js / Howler*: violan `PRD §0.1.1` y `§3`, inflan el HTML y añaden riesgos de licencia. |
| **ADR-002** | Suite de tests sobre `node:test` nativo + `tsconfig.test.json` sin paquetes extra en `package.json`. | *Vitest / Jest / JSDOM*: añadirían dependencias fuera de la lista estricta `vite` + `typescript` exigida en `PRD §0.1.1`. |
| **ADR-003** | Dimensionamiento entero `4k × 3k` en `<canvas>` con barras de UI externas arriba/abajo. | *Escalado CSS libre o controles flotantes sobre el canvas*: causaría deformación de relación 4:3 o solapamientos en `375×667` y `390×844` (`UX-01`, `ACEPTACION §8, §9`). |
| **ADR-004** | Acumulador en unidades de tick `Math.floor(accTicks + 1e-9)` y latch de entrada de 1 tick mínimo. | *Acumulador en ms puro y lectura instantánea de `keydown`*: falla por redondeo `0.9999999999999999` al trocear `paso(ms)` y pierde pulsaciones breves entre ticks (`ACEPTACION §2, §9`). |
| **ADR-005** | Integración trapezoidal en 4 substeps (`h = 0.25`, `g = 0.25`) sin arrastre viscoso en caída libre. | *Euler con fricción `0.999` por substep*: desviaría `zonaLibre()` del desplazamiento físico exacto `0.5·g·t²` y dificultaría `PIN-08`. |
| **ADR-006** | En Galería Alada, pausa por booleano interno congelando simulación sin alterar el enum `fase`; en Circo y Pinball, `fase = 'pausa'` explícita. | *Añadir `'PAUSED'` a `fase` en Galería*: violaría la lista cerrada de 11 estados de `ACEPTACION §5` y contradiría `ACEPTACION §9` (*"la galería congela su simulación"*). |
| **ADR-007** | Un único contenedor DOM `#panel-opciones` para `opt-destellos` y `opt-movimiento` reubicado entre menú y `ayuda`. | *Duplicar casillas en menú y modal*: rompería selectores estrictos `[data-testid="opt-destellos"]` por duplicidad de nodos. |
| **ADR-008** | Mejoras creativas Should apagadas por defecto con interruptor explícito y tests A/B dedicados. | *Activar bonos variables por defecto*: alteraría las comparaciones discretas exactas (`10/5/2`, `+100` bumper, `+100` pato) del evaluador independiente. |



