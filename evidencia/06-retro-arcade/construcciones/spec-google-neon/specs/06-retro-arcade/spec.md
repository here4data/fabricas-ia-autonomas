# Especificación Técnica y Trazabilidad · PRD 06 "Retro Arcade"

**Proyecto:** Retro Arcade — Gabinete *Crónicas del Éter* (Hub + Circo + Pinball + Galería Alada)  
**Fuentes normativas:** `PRD-06.md` (v1.2, contrato de producto) y `ACEPTACION.md` (contrato de interfaz observable)  
**Estado:** Especificación congelada para el CONSTRUCTOR

---

## 1. Alcance, Stack e Invariantes Globales

### 1.1 Stack y empaquetado obligatorio (`PRD §0.1`, `§3`)
- **Lenguaje y bundler:** TypeScript 5 estricto (`"strict": true`) + Vite 5.
- **Dependencias:** únicamente `typescript` (^5.x) y `vite` (^5.x) en `devDependencies`. **Cero `dependencies` de runtime** (prohibidos React, Phaser, Pixi, Matter/Box2D, Howler, fuentes remotas o librerías externas).
- **Bundle único:** `npm run build` debe emitir en `dist/` un único bundle JS sin `import()` dinámico, CSS inlineable y rutas relativas (`base: './'`), listo tanto para servirse desde `dist/` en loopback como para empaquetarse en un único `index.html` offline mediante `fabricas/html_unico.py`.
- **Gate técnico obligatorio:** `npm install && npx tsc --noEmit && npm run build`.

### 1.2 Invariantes innegociables (`PRD §3`, `ACEPTACION §1–§9`)
1. **Offline absoluto (R-01 / NFR-01 / HUB-11):** cero `fetch`, `XMLHttpRequest`, `WebSocket`, `Worker` externo, `@font-face` remoto, CDN o URLs externas; funcional en `file://` y loopback aislado.
2. **Espacio lógico 800×600 y `<canvas>` 4:3 exacto (R-03 / HUB-07 / ACEPTACION §6, §9):** origen `(0,0)` arriba-izquierda, `+x` derecha, `+y` abajo. El elemento `<canvas data-testid="pantalla">` mantiene proporción física exacta `4:3` en pantalla; el letterbox queda fuera del `<canvas>`.
3. **Arte 100% procedural / matrices propias (R-04):** primitivas Canvas 2D y matrices de píxeles originales. En Circo, ambos acróbatas se dibujan exactamente a **16×16 unidades lógicas**. Prohibido imitar personajes, escenarios, música o marcas de obras existentes.
4. **Audio 100% Web Audio API procedural (R-05 / HUB-09 / ACEPTACION §9):** osciladores, buffers de ruido generados por código y envolventes ADSR; sin WAV/MP3/OGG embebidos. Creación/reanudación de `AudioContext` solo tras gesto de usuario. Con `mute === true`, **no se invoca `.start()` en ningún nodo de audio**. Si `AudioContext` no existe o falla, el juego continúa silencioso sin errores.
5. **Un único scheduler global a 60 ticks/s (R-07 / HUB-08 / ACEPTACION §1, §2, §9):** `1 tick = 1000/60 ms`. Con `?manual=1`, `requestAnimationFrame` solo dibuja y la simulación avanza exclusivamente mediante `window.__arcade.paso(ms)`. Sin `?manual=1`, `requestAnimationFrame` acumula delta acotado (`<= 50 ms`) y ejecuta pasos fijos de `1/60 s`.
6. **Determinismo por semilla (ACEPTACION §1):** con `?seed=<entero>`, todo azar de la aplicación proviene de un PRNG determinista (`mulberry32`) inicializado con esa semilla; queda prohibido `Math.random()` en lógica de juego o Hub.

---

## 2. Contrato de Interfaz Observable (`ACEPTACION.md`)

### 2.1 Parámetros de URL y objeto global `window.__arcade`
`window.__arcade` debe quedar definido síncronamente antes de finalizar la carga del script principal:

| Miembro | Firma / Tipo | Regla exacta de cumplimiento |
|---|---|---|
| `?seed=<n>` | Query param entero | Si es entero válido (`/^-?\d+$/`), fija la semilla inicial de `mulberry32(n >>> 0)`. |
| `?manual=1` | Query param `'1'` | Desacopla simulación del reloj real: `rAF` renderiza, pero ni ticks ni temporizadores avanzan salvo por `paso(ms)`. |
| `estado()` | `() => EstadoArcade` | Devuelve `{ pantalla: 'menu'\|'circo'\|'pinball'\|'tiro', seleccion: 0\|1\|2, records: {circo, pinball, tiro}, almacenamiento: 'local'\|'memoria', mute, reducirDestellos, reducirMovimiento, simulaciones, tick }`. `simulaciones` es `0` en `'menu'` y `1` en juego activo. |
| `paso(ms)` | `(ms: number) => void` | Acumula `(ms * 60) / 1000` y ejecuta `floor(acum + 1e-9)` ticks fijos conservando el resto. `paso(1000/60)` avanza exactamente 1 tick; trocear `ms` produce idéntico estado lógico que una sola llamada. |
| `abrir(j)` | `(j: 'circo'\|'pinball'\|'tiro') => void` | Destruye juego previo si existe, sincroniza `seleccion` (`0, 1, 2`), monta `j` (`simulaciones = 1`) y actualiza UI contextual. |
| `menu()` | `() => void` | Destruye juego activo (`simulaciones = 0`), detiene nodos de audio del juego, limpia inputs retenidos y pasa a `pantalla = 'menu'`. |
| `menuItems()` | `() => MenuItemRect[]` | Devuelve `[{ juego: 'circo', x, y, w, h }, { juego: 'pinball', x, y, w, h }, { juego: 'tiro', x, y, w, h }]` en coordenadas lógicas `800×600`. |
| `juego()` | `() => JuegoAPI \| null` | Devuelve la API específica del juego activo o `null` cuando `pantalla === 'menu'`. |

### 2.2 Elementos DOM obligatorios (`data-testid`) y reglas de UI (`ACEPTACION §6, §9`)

| `data-testid` | Visibilidad exigida | Comportamiento exacto |
|---|---|---|
| `pantalla` | Siempre visible | `<canvas width="800" height="600">` escalado en CSS a `4k × 3k` px exactos (`aspect-ratio` 4:3 real; letterbox externo). |
| `btn-menu` | Siempre visible | Equivale a `ESC` / `__arcade.menu()`; vuelve al menú en 1 clic desde cualquier estado y juego. |
| `btn-mute` | Siempre visible | Conmuta `mute` (igual que tecla `U`); actualiza estado visual inmediatamente. |
| `btn-pausa` | Siempre visible | En juego activo alterna pausa/reanudación (2.º clic reanuda). En menú es operación inocua. |
| `btn-reiniciar` | Siempre visible | Reinicia partida limpia del juego activo (conservando récords y ajustes). En menú es inocuo. |
| `btn-ayuda` | Siempre visible | Abre y cierra (toggle en 2.º clic) el panel `[data-testid="ayuda"]`. |
| `opt-destellos` | Visible en menú y en `ayuda` | `<input type="checkbox">` único en el DOM que conmuta `reducirDestellos` (por defecto `false`). |
| `opt-movimiento` | Visible en menú y en `ayuda` | `<input type="checkbox">` único en el DOM que conmuta `reducirMovimiento` (por defecto `false`). |
| `aviso-almacenamiento` | Visible si `almacenamiento === 'memoria'` | Indicador discreto de récord temporal en sesión cuando `localStorage` falla o está bloqueado. |
| `ayuda` | Visible al activar `btn-ayuda` | Panel contextual con controles, objetivo y reglas del menú o del juego activo. |
| `tactil-izq`, `tactil-der`, `tactil-girar` | Pantallas táctiles en `circo` | Mover balancín izquierda/derecha (sostenido o toque breve >=1 tick) e invertir orientación. |
| `tactil-flipper-izq`, `tactil-flipper-der`, `tactil-embolo`, `tactil-tilt` | Pantallas táctiles en `pinball` | Multitouch independiente para ambos flippers, mantener/soltar carga de émbolo y activar tilt. |

---

## 3. Trazabilidad del Módulo 1: Arcade Hub (`PRD §4`, `ACEPTACION §1, §2, §6, §7, §9`)

| ID | Prioridad | Requisito del PRD | Criterio de aceptación verificable | Trazabilidad a `ACEPTACION.md` |
|---|---|---|---|---|
| HUB-01 | Must | Menú con estética CRT/attract mode y selección por teclado (`↑`/`↓` + `Enter`), clic y tap sin doble clic. | Navegar las 3 tarjetas con flechas + `Enter` y abrir cualquiera con 1 clic/tap dentro de su rectángulo lógico. | `estado().pantalla === 'menu'`, `estado().seleccion`, `menuItems()`, `abrir(j)`. |
| HUB-02 | Must | `ESC` global y botón visible «Menú» salen desde cualquier juego y fase en 1 interacción, desactivando el input saliente. | Pulsar `Escape` o `btn-menu` en intro, jugando, pausa, tilt o fin regresa a `'menu'` con `simulaciones === 0`. | `[data-testid="btn-menu"]`, `menu()`, `estado().simulaciones === 0`. |
| HUB-03 | Must | Récords aislados por título, mostrados al volver al menú y sin contaminación cruzada. | Superar récord en Circo actualiza solo `records.circo`; `records.pinball` y `records.tiro` permanecen intactos. | `estado().records.{circo, pinball, tiro}`. |
| HUB-04 | Must | `localStorage` best-effort (`retroArcade.v1.{circus,pinball,duck}`) y fallback transparente en memoria. | Persiste tras recarga si el navegador lo permite; ante `SecurityError`/`QuotaExceededError` o valores corruptos no lanza excepción, usa `'memoria'` y muestra aviso. | `estado().almacenamiento`, `[data-testid="aviso-almacenamiento"]`, §7 Persistencia. |
| HUB-05 | Must | Pausa, reanudar, reiniciar partida y fin de juego en cada título. | Pausa congela física y temporizadores; 2.º clic en `btn-pausa` reanuda sin saltos; `btn-reiniciar` restablece estado inicial del juego. | `[data-testid="btn-pausa"]`, `[data-testid="btn-reiniciar"]`, `juego().estado().fase`, §9 Botones/Foco. |
| HUB-06 | Must | Routing contextual de controles y `preventDefault()` en teclas de juego. | `M` acciona flipper derecho **solo** en Pinball; `U` conmuta mute global; `Escape` prevalece; `↑`/`↓`/`←`/`→`/`Espacio` no desplazan el documento. | Controles contextuales §2–§5 y E2E-21. |
| HUB-07 | Must | Espacio lógico `800×600` con escalado responsive 4:3 exacto y remapeo de puntero/touch. | Sin recortes ni solapamientos en `1440×900`, `1280×720`, `800×600`, `390×844` y `375×667`; clic visual coincide con coordenada lógica. | `<canvas data-testid="pantalla">` 4:3 (letterbox externo), §8 y §9. |
| HUB-08 | Must | Un único scheduler global y teardown limpio tras 30 ciclos de abrir/jugar/salir. | Tras 30 ciclos consecutivos, `simulaciones <= 1`, sin listeners duplicados, timers huérfanos ni osciladores activos tras salir. | `estado().simulaciones`, `estado().tick`, `paso(ms)`. |
| HUB-09 | Must | Audio sintetizado activado solo tras gesto de usuario; mute global inmediato. | Cero errores de autoplay al cargar; con `mute === true` se inician `0` nodos de audio (`.start()` nunca llamado). | `estado().mute`, `[data-testid="btn-mute"]`, §8 y §9 Audio. |
| HUB-10 | Must | Ayuda contextual y panel táctil funcional por juego sin requerir teclado físico. | Panel `ayuda` explica controles del módulo activo; botones `tactil-*` permiten jugar Circo y Pinball; tap en canvas dispara en Tiro. | `[data-testid="btn-ayuda"]`, `[data-testid="ayuda"]`, `[data-testid^="tactil-"]`. |
| HUB-11 | Must | Bundle único offline sin dependencias externas ni solicitudes fuera de origen. | `0` peticiones externas en Network; `package.json` sin dependencias runtime. | Preámbulo `ACEPTACION.md` y §8. |
| HUB-12 | Must | Opciones accesibles de reducción de destellos y reducción de movimiento; alto contraste (`>= 4.5:1`). | `opt-destellos` y `opt-movimiento` conmutan `reducirDestellos` y `reducirMovimiento` desde menú o `ayuda`. | `[data-testid="opt-destellos"]`, `[data-testid="opt-movimiento"]`, `estado()`. |
| HUB-13 | Must | Estados explícitos y recuperables ante fallos de entorno o fin de partida. | Con `AudioContext` inexistente o `localStorage` bloqueado, los 3 juegos completan ciclo entero incluido reinicio tras Game Over. | `[data-testid="btn-reiniciar"]`, E2E-05, E2E-19, E2E-28. |

---

## 4. Trazabilidad del Módulo 2: Circo — *Acróbatas del Cielo Cobalto* (`PRD §5`, `ACEPTACION §3, §9`)

### 4.1 API observable de `window.__arcade.juego()` en `pantalla === 'circo'`
- `estado()`: `{ fase: 'intro'|'jugando'|'pausa'|'transicion'|'fin', puntaje, vidas, nivel, pivoteX, orientacion: 'izq'|'der', acrobatas: [{x, y, vx, vy, enVuelo}, {x, y, vx, vy, enVuelo}], filas: [{puntos, direccion, globos: [{x, vivo}]}] }`.
  - `orientacion` identifica el **extremo receptor libre** elevado (`'izq'` o `'der'`); el otro extremo sostiene al acróbata en espera (`enVuelo: false`).
  - Durante `fase === 'jugando'`, **exactamente uno** de los dos acróbatas tiene `enVuelo === true`.
  - `filas` ordenadas de arriba abajo con `puntos` `[10, 5, 2]` y `direccion` alternada `[-1, 1, -1]` (o `[1, -1, 1]`). Los globos reventados conservan su posición en el arreglo con `vivo: false` (los índices nunca se corren).
- `impulso(d, v)`: función pura determinista usada directamente por la simulación real. Con `d ∈ [0, 1]` (distancia normalizada del impacto al pivote; `0` = centro, `1` = extremo) y `v > 0` (rapidez vertical de llegada), devuelve `{ vy, angulo }` donde `vy > 0` es rapidez vertical hacia arriba y `angulo` (en grados) crece estrictamente con `d`. Al aplicarse al acróbata lanzado, su velocidad lógica toma `acrobata.vy = -vy`.
- `fixture(nombre, ...args)`: solo posiciona entidades (la simulación resuelve la regla en los ticks siguientes):
  - `'recepcion'`: sitúa al acróbata en vuelo justo encima del extremo libre receptor descendiendo (`vy > 0`); se resuelve en recepción válida y alternancia sin perder vidas.
  - `'caida'`: sitúa al acróbata en vuelo descendiendo fuera del balancín justo sobre el suelo; cuesta exactamente 1 vida al tocar piso (`fin` si llega a `0`).
  - `'globo', fila, i`: sitúa al acróbata en vuelo subiendo (`vy < 0`) directamente hacia el globo `i` de `filas[fila]`.
  - `'dejarUno', fila`: marca `vivo = true` únicamente en `filas[fila].globos[0]` y `vivo = false` en `globos[1..n-1]`, sin alterar puntaje ni longitud.

### 4.2 Matriz de requisitos de Circo

| ID | Prioridad | Regla del PRD | Criterio de aceptación y fixture | Contrato `ACEPTACION.md` |
|---|---|---|---|---|
| CIR-01 | Must | Balancín en `y=540` movible por puntero/arrastre, `A`/`D`, `←`/`→` y `tactil-izq`/`tactil-der` dentro de márgenes visibles. | `pivoteX` recorre todo el rango legal `[minX, maxX]` sin permitir que los extremos salgan de `[0, 800]`. | `estado().pivoteX`, `tactil-izq`, `tactil-der`. |
| CIR-02 | Must | Dos acróbatas 16×16 lógicos; recepción en extremo libre intercambia papeles y alterna lado receptor. | 10 ejecuciones sucesivas de `fixture('recepcion')` alternan el índice `enVuelo` sin duplicados ni pérdida de vidas. | `estado().acrobatas`, `fixture('recepcion')`, §9. |
| CIR-03 | Must | Impulso y ángulo monótonos respecto a la distancia `d` al pivote. | Para igual `v`, `impulso(d2, v).vy > impulso(d1, v).vy` y `angulo(d2) !== angulo(d1)` cuando `d2 > d1`; en simulación el extremo alcanza mayor altura máxima que el centro en 10/10 pruebas. | `impulso(d, v)`, `estado().acrobatas`. |
| CIR-04 | Must | Clic, `Espacio` o `tactil-girar` invierte `orientacion` con feedback visual, cooldown breve anti-spam y sin teletransportar al acróbata en vuelo. | Pulsar `Espacio` + 1 tick cambia `orientacion` (`'izq' <-> 'der'`), mantiene `puntaje` intacto y afecta la siguiente recepción. | `estado().orientacion`, `tactil-girar`. |
| CIR-05 | Must | 3 filas móviles en sentidos alternos con puntuación `10` (roja), `5` (azul), `2` (ámbar/blanca); colisión única por globo. | `fixture('globo', f, i)` suma exactamente `10`, `5` o `2` una sola vez y pasa `globos[i].vivo` a `false` conservando índices. | `estado().filas`, `fixture('globo', fila, i)`, §9. |
| CIR-06 | Must | Limpiar toda la fila superior (`10 pts`) otorga `+1` vida una sola vez por limpieza (tope `9`) y repone la fila tras breve transición segura. | `fixture('dejarUno', 0)` + `fixture('globo', 0, 0)` incrementa `vidas` en `+1` (hasta `9`), pasa por `'transicion'` sin riesgo de caída y repone la fila. | `fixture('dejarUno', 0)`, `estado().vidas`, `estado().fase`. |
| CIR-07 | Must | Inicia con `5` vidas; tocar suelo fuera del extremo libre resta `1` vida con audio descendente y reset limpio; en `0` pasa a `'fin'`. | 5 ejecuciones de `fixture('caida')` llevan `vidas` `5 -> 4 -> 3 -> 2 -> 1 -> 0` y `fase === 'fin'`, nunca `vidas < 0`. | `fixture('caida')`, `estado().vidas`, `estado().fase === 'fin'`. |
| CIR-08 | Must | HUD claro (`SCORE`, `LIVES`, `LEVEL`), SFX procedurales (boing, pop, caída, vida extra) y ciclo completo pausa/reinicio/ESC. | Visibilidad completa en canvas 800×600; pausa congela acróbatas y globos; reinicio restaura 5 vidas, nivel 1 y score 0. | `btn-pausa`, `btn-reiniciar`, `btn-menu`. |
| CIR-09 | Should | Progresión de nivel al limpiar las 3 filas + mejora creativa reversible (*Aro de Sincronía Estelar*, desactivada por defecto). | Con interruptor apagado mantiene reglas Must exactas; encendido habilita aro de equilibrio testeable A/B. | `estado().nivel`, `docs/CREATIVITY_LOG.md`. |

---

## 5. Trazabilidad del Módulo 3: Pinball — *Pinball Sonda Astral* (`PRD §6`, `ACEPTACION §4, §9`)

### 5.1 API observable de `window.__arcade.juego()` en `pantalla === 'pinball'`
- `estado()`: `{ fase: 'lanzamiento'|'jugando'|'tilt'|'pausa'|'fin', puntaje, bolas, multiplicador: 1|2, carriles: [boolean, boolean, boolean], tilt: boolean, bola: {x, y, vx, vy, r}, flippers: {izq, der}, carga, bumpers: [{x, y, r}], tick }`.
  - `bolas`: inicia en `3` (incluye la bola actual); al drenar la 3.ª bola pasa a `0` y `fase === 'fin'`.
  - `flippers`: ángulos actuales en radianes (`izq` y `der`). `carga`: nivel normalizado del émbolo en `[0, 1]`.
- `zonaLibre()` → `{x, y}`: punto despejado del tablero donde `colocarBola(x, y, 0, 0)` cae libremente `>= 20` ticks sin colisionar con ningún elemento.
- `carrilesPos()` → `[{x, y}, {x, y}, {x, y}]`: centros de los carriles superiores A, B y C; atravesar un carril verticalmente (incluido hacia arriba con `vy < 0`) lo enciende.
- `drenajePos()` → `{x, y}`: punto situado bajo los flippers desde el cual una bola en caída drena directamente.
- `colocarBola(x, y, vx, vy)`: coloca la bola con esa posición y velocidad; pasa `fase` a `'jugando'` si estaba en `'lanzamiento'` o `'jugando'`, y conserva `'tilt'` si estaba penalizado.

### 5.2 Matriz de requisitos de Pinball

| ID | Prioridad | Regla del PRD | Criterio de aceptación y fixture | Contrato `ACEPTACION.md` |
|---|---|---|---|---|
| PIN-01 | Must | 1 bola activa y émbolo con resorte de carga proporcional (`↓`, `Espacio`, `tactil-embolo`) acotada en `[0, 1]`. | Mantener 3 tiempos distintos (ej. 10, 25 y 45 ticks) y soltar genera velocidades iniciales ordenadas estrictamente; fuera del carril de saque no altera la bola. | `estado().carga`, `estado().bola.vy`, `tactil-embolo`. |
| PIN-02 | Must | Flippers giratorios con velocidad angular finita (`Z`/`←` izq, `M`/`→` der) que transfieren impulso dinámico real. | Impactar un flipper en movimiento ascendente imparte energía vertical superior a impactarlo en reposo; cero `NaN`/`Infinity`. | `estado().flippers`, `colocarBola`, `estado().bola`. |
| PIN-03 | Must | Motor 2D círculo-segmento/cápsula y círculo-círculo con **4 substeps por tick** (`dt_sub = 0.25` tick). | 100 impactos de prueba contra paredes, bumpers y flippers activos hasta velocidad máxima de diseño sin atravesar geometría (sin tunneling). | Substepping interno en cada tick de `paso(ms)`. |
| PIN-04 | Must | 3 bumpers circulares: cada impacto discreto otorga `+100 × multiplicador`, empuje radial, flash y cooldown anti-doble conteo. | Dirigir la bola con `colocarBola` contra cada uno de `estado().bumpers` suma exactamente `+100` (o `+200` con `x2`) una vez por choque y rebota radialmente. | `estado().bumpers`, `estado().puntaje`. |
| PIN-05 | Must | 2 slingshots triangulares, rampa espacial superior funcional y 3 carriles A-B-C que activan `multiplicador = 2` (reiniciando luces ABC, sin acumulación exponencial). | Atravesar `carrilesPos()[0..2]` enciende A, B y luego activa `multiplicador === 2` y reinicia `carriles` a `[false, false, false]`; posterior bumper suma `+200`. | `carrilesPos()`, `estado().carriles`, `estado().multiplicador`. |
| PIN-06 | Must | 3 bolas por partida; cruzar drenaje resta 1 bola, reinicia `multiplicador = 1` y sirve bola nueva en émbolo; 3.º drenaje -> `bolas = 0`, `fase = 'fin'`. | Colocar bola en `drenajePos()` 3 veces seguidas reduce `bolas` `3 -> 2 -> 1 -> 0` y termina en `fase === 'fin'` sin servir 4.ª bola. | `drenajePos()`, `estado().bolas === 0`, `estado().fase === 'fin'`. |
| PIN-07 | Must | Tecla `T` o `tactil-tilt` activa penalización `TILT` durante 2 s (120 ticks) con cooldown de 5 s (300 ticks): desactiva flippers y congela puntos sin sacudir/romper física. | En `fase === 'tilt'` (`tilt === true`), `Z`/`M` no mueven flippers y chocar un bumper suma `0` puntos; tras 120 ticks se restaura control. | `estado().tilt`, `estado().fase === 'tilt'`, `tactil-tilt`. |
| PIN-08 | Must | Simulación a 60 ticks/s con gravedad `g = 0.25 px/tick²` repartida exactamente en los 4 substeps (`+0.0625 px/tick` por substep). | En `zonaLibre()`, tras 20 ticks desde reposo `vy === 5.0` y `Δy === 50.0`; misma semilla y entradas producen idéntico estado lógico a 30/60/120 Hz o troceando `paso(ms)`. | `zonaLibre()`, `estado().tick`, `paso(ms)`. |
| PIN-09 | Must | Controles simultáneos sin colisión de bindings (`Z` + `M`, multitouch en `tactil-flipper-izq` + `tactil-flipper-der`, `U` para mute). | 10 activaciones simultáneas de ambos flippers mueven `flippers.izq` y `flippers.der` al unísono; `M` nunca silencia el audio. | `tactil-flipper-izq`, `tactil-flipper-der`, `estado().mute`. |
| PIN-10 | Should | Mejora creativa reversible (*Misión Pulso del Reactor*, desactivada por defecto) conservando física y tabla de balance base. | Con interruptor apagado no altera scores Must; encendido habilita diana de misión al encender los 3 bumpers. | `docs/CREATIVITY_LOG.md`. |

---

## 6. Trazabilidad del Módulo 4: Galería Alada — *Galería Alada de Bruma* (`PRD §7`, `ACEPTACION §5, §9`)

### 6.1 API observable de `window.__arcade.juego()` en `pantalla === 'tiro'`
- `estado()`: `{ fase, nivel, umbral, patosNivel, aciertos, balas, tiempoRestante, puntaje, destello, patos: [{id, x, y, vivo, estado}] }`.
  - `fase` pertenece estrictamente a: `'INTRO_COMPANION' | 'SPAWN' | 'FLYING' | 'HIT_FALL' | 'FLY_AWAY' | 'COMPANION_RETRIEVE' | 'COMPANION_SHRUG' | 'NEXT_WAVE' | 'LEVEL_RESULT' | 'NEXT_LEVEL' | 'GAME_OVER'`.
  - Tras `abrir('tiro')`, la fase inicial es obligatoriamente `'INTRO_COMPANION'`.
  - Cuando el jugador pausa (`btn-pausa`) o la pestaña pierde el foco (`blur` / `visibilitychange`), Galería Alada **congela su simulación** manteniendo el valor vigente de `fase` (sin introducir estados fuera de la enumeración).
  - `{x, y}` de cada pato representa exactamente su **centro lógico**; `estado` ∈ `'volando' | 'cayendo' | 'huyendo' | 'fuera'`.
- `disparar(x, y)`: encola un disparo en coordenadas lógicas `(x, y)` que **se resuelve en el tick siguiente** únicamente si `fase === 'FLYING'` y `balas > 0`. Activa `destello = true` durante exactamente **2 ticks lógicos** consecutivos (independientemente de que el disparo cambie `fase` o de que `opt-destellos` esté activo).

### 6.2 Matriz de requisitos de Galería Alada

| ID | Prioridad | Regla del PRD | Criterio de aceptación y fixture | Contrato `ACEPTACION.md` |
|---|---|---|---|---|
| DUCK-01 | Must | Intro de **Bruma** (búho mecánico de latón): aterriza, gira la cabeza a ambos lados y se oculta tras los arbustos antes del 1.º pato; ignora disparos prematuros. | Tras `abrir('tiro')`, `fase === 'INTRO_COMPANION'`; llamar `disparar()` en intro no gasta `balas`; tras la animación pasa a `'SPAWN' -> 'FLYING'`. | `estado().fase === 'INTRO_COMPANION'`, §9. |
| DUCK-02 | Must | Oleadas de 1–2 patos mecánicos con vuelo errático determinista (por semilla) y rebotes limpios en bordes laterales, superior y horizonte de arbustos. | Ningún pato con `estado === 'volando'` sale de la región aérea ni se teletransporta; trayectorias reproducibles con `?seed=`. | `estado().patos`, `?seed=<entero>`. |
| DUCK-03 | Must | Cursor nativo oculto solo sobre el área jugable activa (`FLYING`), retícula Canvas visible y remapeo exacto en cualquier viewport escalado. | Clic/tap o `disparar(p.x, p.y)` en el centro de un pato visible en `1440×900`, `800×600`, `390×844` o `375×667` acierta el blanco. | `disparar(x, y)`, `<canvas data-testid="pantalla">`, §5 y §9. |
| DUCK-04 | Must | Exactamente `3` balas por oleada visibles en HUD; un 4.º intento no dispara; recarga a `3` al iniciar cada nueva oleada (`SPAWN`). | En una oleada de 2 patos, 3 llamadas a `disparar` en vacío llevan `balas` `3 -> 2 -> 1 -> 0` y cierran la oleada; un 4.º clic no altera nada. | `estado().balas`. |
| DUCK-05 | Must | Destello de `2` ticks lógicos por disparo válido: ilumina `>50%` del canvas en modo normal; con `opt-destellos` activo usa pulso local alrededor del punto sin flash de pantalla completa. | Tras `disparar` + 1 tick: `destello === true`; + 2.º tick: `destello === true`; + 3.º tick: `destello === false`. Con `opt-destellos` cambia el render a local mantendo `destello` e hit detection idénticos. | `estado().destello`, `[data-testid="opt-destellos"]`, §9. |
| DUCK-06 | Must | Flujo completo: acierto (`+100 pts`, `'HIT_FALL'` -> `'COMPANION_RETRIEVE'` con Bruma mostrando pieza) y fallo/escape (`'FLY_AWAY'` -> `'COMPANION_SHRUG'` con Bruma encogiendo alas y ululando). Captura parcial muestra primero captura y luego huida sin doble conteo. | Todas las transiciones respetan el grafo de §7.1; cero referencias a perros o risas burlonas. | `estado().fase`, `estado().patos[i].estado`, `estado().puntaje`. |
| DUCK-07 | Must | Exactamente `10` patos totales por nivel (`patosNivel` llega a `10` sumando olas de 1–2); umbral inicial `6/10` en nivel 1. | Con `5/10` aciertos al cerrar `LEVEL_RESULT` pasa a `'GAME_OVER'`; con `6/10` pasa a `'NEXT_LEVEL'` y sube `nivel` a `2`. | `estado().patosNivel`, `estado().aciertos`, `estado().umbral`. |
| DUCK-08 | Must | Umbral progresivo por nivel: Nivel 1 = `6`, Nivel 2 = `7`, Nivel 3 = `8`, Nivel 4+ = `9` (nunca `>10`), con velocidad creciente y tiempo acotado `[5, 15]` s. | Al avanzar a niveles 2, 3, 4 y 5, `estado().umbral` toma `7, 8, 9, 9` y se anuncia en pantalla al iniciar el nivel. | `estado().nivel`, `estado().umbral`. |
| DUCK-09 | Must | `tiempoRestante` decrece solo en `'FLYING'`; llegar a `0` o agotar las `3` balas resuelve el último tiro y hace huir a los sobrevivientes sin bloquear la ronda. | Dejar correr `tiempoRestante` hasta `0` sin disparar transiciona `'FLYING' -> 'FLY_AWAY' -> 'COMPANION_SHRUG' -> 'NEXT_WAVE'`. | `estado().tiempoRestante`, E2E-16, E2E-24. |
| DUCK-10 | Must | Soporte táctil directo (tocar sobre pato en el canvas apunta y dispara con retícula temporal) y controles globales `ESC`/pausa/reinicio operativos en toda fase. | En `390×844` y `375×667`, tocar patos completa una oleada; `btn-pausa`, `btn-reiniciar` y `btn-menu` responden en cualquier fase. | `<canvas data-testid="pantalla">`, botones globales §6. |
| DUCK-11 | Should | Mejora creativa justa y reversible (*Ráfaga de Cuerda Dorada*, desactivada por defecto) sin alterar 3 balas ni umbrales. | Apagada preserva puntuación base exacta (`+100`/pato); encendida añade racha de precisión de primer disparo testeable A/B. | `docs/CREATIVITY_LOG.md`. |

---

## 7. Requisitos No Funcionales y de Experiencia (`PRD §8, §9.3`, `ACEPTACION §8, §9`)

| ID | Prioridad | Requisito | Criterio y mapeo al contrato |
|---|---|---|---|
| NFR-01 | Must | Operación 100% offline sin peticiones fuera del origen ni activos remotos. | 0 requests externos en Chromium aislado; HTML autocontenido. |
| NFR-02 | Must | Cero excepciones JS no capturadas, `console.error`, `NaN` o `Infinity` en estados/coordenadas. | Validación numérica defensiva en física, colisiones degeneradas y API `__arcade`. |
| NFR-03 | Must | Escalado 4:3 exacto y controles táctiles/escritorio sin recortes ni solapamientos. | Verificado en `1440×900`, `1280×720`, `800×600`, `390×844` y `375×667`. |
| NFR-04 | Must | Tolerancia total a bloqueo de autoplay o ausencia de `AudioContext`. | Guardas `try/catch` y chequeo de existencia; `mute` bloquea `.start()`. |
| NFR-05 | Must | Protección ante fallo/corrupción de `localStorage`; cero telemetría o datos personales. | `almacenamiento: 'local'\|'memoria'`, validación `/^\d+$/`, `aviso-almacenamiento`. |
| NFR-06 | Must | Timestep fijo acotado y pausa automática al perder foco (`blur` / `visibilitychange -> hidden`). | Al perder foco: Circo y Pinball pasan a `fase = 'pausa'`, Galería congela simulación y todas las teclas sostenidas se liberan (§9 Foco). |
| NFR-07 | Must | Liberación estricta de estado, nodos de audio y colas al volver al menú. | 30 ciclos `abrir(j) -> paso -> menu()` mantienen `simulaciones` en `0`/`1` y 0 listeners extra. |
| NFR-08 | Must | Originalidad legal absoluta de código, gráficos, personajes y síntesis sonora. | Inventario documentado en `docs/THIRD_PARTY_AUDIT.md`. |
| NFR-09 | Must | Accesibilidad visual: contraste legible, foco `:focus-visible`, `opt-destellos` y `opt-movimiento`. | Controles accesibles desde menú y `ayuda`; destello local en modo reducido. |
| NFR-10 | Should | Fluidez `>= 30 FPS` en render manteniendo simulación determinista a 60 ticks/s. | Sin asignaciones masivas por frame ni filtros CSS costosos sobre el canvas. |
| NFR-11 | Must | Ayuda clara por módulo y pantallas explícitas de Game Over con opción de reintentar. | Panel `ayuda` contextual + HUD en canvas + `btn-reiniciar`. |
| NFR-12 | Must | Código limpio de claves, secretos, URLs de tracking o llamadas remotas. | Inspección estática sobre `src/` y `dist/` con 0 coincidencias remotas. |
| UX-01..03 | Must | Sin clipping de HUD/controles, foco visible, flujos completos de partida y destello seguro configurable. | Geometría validada en los 5 viewports del contrato + modo `opt-destellos`. |
| UX-04 | Should | Comparativa documental frente a mecánicas de referencia y mejoras distintivas. | Registrada en `docs/QA_REPORT.md` y `docs/CREATIVITY_LOG.md`. |

---

## 8. Trazabilidad de la Suite End-to-End (`PRD §10`, `E2E-01` a `E2E-29`)

| Escenario | Cobertura de requisitos | Mecanismo de verificación sobre el contrato |
|---|---|---|
| **E2E-01..03** | HUB-01, HUB-02, HUB-10, HUB-11, NFR-01 | Carga offline, `estado().pantalla === 'menu'`, navegación `↑`/`↓`/`Enter`, `Escape`, clic/tap en `menuItems()` y paneles `tactil-*`. |
| **E2E-04..05, E2E-28** | HUB-03, HUB-04, HUB-13, NFR-05 | Superar récord en un juego, recargar, aislar `records.{circo,pinball,tiro}`; inyectar fallo/basura en `localStorage` y comprobar `almacenamiento === 'memoria'` + `aviso-almacenamiento`. |
| **E2E-06..07, E2E-27** | HUB-05, HUB-08, NFR-06, NFR-07 | 30 ciclos `abrir`/`paso`/`menu` verificando `simulaciones` y ausencia de fugas; `blur`/`visibilitychange` suelta teclas y pausa/congela sin salto tras 20 s. |
| **E2E-08..10, E2E-26** | CIR-01..08 | En `circo`: 5× `fixture('caida')` -> `fin` y `btn-reiniciar` -> 5 vidas; `fixture('globo')` 10/5/2 pts; `fixture('dejarUno', 0)` -> `+1` vida y reposición; monotonía de `impulso(d, v)` y altura pico extremo > centro. |
| **E2E-11..14, E2E-25** | PIN-01..09 | En `pinball`: 3 cargas de émbolo ordenadas; `Z+M` simultáneos y `T` tilt; `colocarBola` contra los 3 `bumpers` (`+100`), rampa y `carrilesPos()` (`multiplicador === 2`), 3× `drenajePos()` (`reset x1` y `fin` con `bolas === 0`); equivalencia en `zonaLibre()` a 30/60/120 Hz. |
| **E2E-15..18, E2E-24** | DUCK-01..10, HUB-12 | En `tiro`: 10 patos por nivel (`5/10 -> GAME_OVER`, `6/10 -> NEXT_LEVEL`); 3 fallos o timeout con patos vivos -> `'FLY_AWAY'` inmediato y `'COMPANION_SHRUG'`; precisión de clic en escritorio/móvil; `destello` de 2 ticks normal vs local con `opt-destellos`. |
| **E2E-19..21, E2E-23, E2E-29** | HUB-06, HUB-09, UX-01..03, NFR-02, NFR-12 | `AudioContext` ausente y `mute` (0 llamadas a `.start()`); `M` solo en Pinball y `U` mute global; inspección estática de bundle único sin URLs externas; partidas completas con teclado y touch. |
| **E2E-22** | CIR-09, PIN-10, DUCK-11, UX-04 (Should) | Pruebas A/B de mejoras creativas con interruptor reversible y cero regresiones sobre los tests Must. |

---

## 9. Artefactos Auxiliares Exigidos al Constructor (`PRD §0.1.5`, `§14`)

El CONSTRUCTOR deberá generar en `docs/` (fuera del bundle de juego, nunca importados en runtime):
1. `docs/DECISIONS.md` — Registro de ADRs (`ADR-001` a `ADR-012`) y parámetros PROP adoptados.
2. `docs/THIRD_PARTY_AUDIT.md` — Declaración verificable de código, matrices de sprites y síntesis Web Audio 100% originales, con 0 dependencias runtime y 0 copias de repositorios GPL/sin licencia.
3. `docs/CREATIVITY_LOG.md` — Documentación estructurada `(idea, motivación, impacto, interruptor/reversibilidad, test A/B)` de las mejoras Should de los tres juegos.
4. `docs/QA_REPORT.md` — Matriz completa de verificación unitaria/contrato/estática mapeada a Must, NFR y E2E, indicando explícitamente qué se ejecutó en Node/TS y qué queda sujeto al arnés Chromium externo en Windows.
5. `docs/FACTORY_RUN.md` — Bitácora real de etapas ejecutadas, comandos corridos, resultados del gate e incidencias resueltas.


