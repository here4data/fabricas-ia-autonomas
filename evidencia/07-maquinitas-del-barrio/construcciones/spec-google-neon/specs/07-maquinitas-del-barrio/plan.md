# Plan de Arquitectura · Las Maquinitas del Barrio (`PRD-07`)

**Destinatario:** Agente CONSTRUCTOR (implementación directa sin adivinanzas).  
**Stack:** TypeScript `^5.6.3` (`strict: true`) + Vite `^5.4.10` (`devDependencies` únicamente; cero `dependencies`).  

---

## 1. Arquitectura Modular y Árbol de Archivos

Toda la aplicación compila en un único bundle estático sin `import()` dinámico, sin Web Workers externos y sin activos binarios externos (`base: './'`, `cssCodeSplit: false`, `inlineDynamicImports: true`).

```text
/
├── index.html                        # Carcasa HTML semántica con todos los data-testid obligatorios
├── package.json                      # Solo devDependencies: typescript ^5, vite ^5; scripts build/dev
├── tsconfig.json                     # strict: true, noUnusedLocals, target ES2022, moduleResolution bundler
├── vite.config.ts                    # base: './', single-bundle, sin modulePreload polyfill externo
├── src/
│   ├── main.ts                       # Punto de entrada: instancia ConsolaApp y registra window.__maquinitas
│   ├── estilos/
│   │   └── consola.css               # Carcasa física responsiva (5 resoluciones), CRT externo, foco accesible
│   ├── nucleo/
│   │   ├── tipos.ts                  # Contratos TypeScript de estado, cartuchos, reto y window.__maquinitas
│   │   ├── paleta.ts                 # BARRIO-16 (#rrggbb y tabla Uint32 ABGR para ImageData)
│   │   ├── prng.ts                   # Mulberry32 puro + generador de semilla por crypto.getRandomValues
│   │   ├── reto-codigos.ts           # Codificador/decodificador Base-31 y verificador mod 961 (MQ- / MQR-)
│   │   ├── persistencia.ts           # Almacén resiliente localStorage con fallback en memoria y cola FIFO 200
│   │   └── reloj.ts                  # Acumulador entero de sub-ticks (60 Hz exactos sin deriva float)
│   ├── motor/
│   │   ├── lienzo.ts                 # Framebuffer indexado Uint8Array(320*240) -> ImageData (cero antialiasing)
│   │   ├── fuente.ts                 # Fuente bitmap propia 5x7 y 3x5 en mayúsculas sin tildes
│   │   ├── sprites.ts                # Matrices de sprites originales (16x24..16x32, <=3 colores + 0 transp.)
│   │   ├── entrada.ts                # Gestor unificado teclado J1/J2, táctil, arrastre y latch de 1 tick
│   │   └── audio.ts                  # Sintetizador WebAudio estricto de 4 voces (2 square, 1 triangle, 1 noise)
│   ├── juegos/
│   │   ├── calle-bravo.ts            # Simulación, IA, tramos, render y fixtures de CALLE BRAVO
│   │   ├── acro-pop.ts               # Simulación, física lona/globos/nubes, render y fixtures de ACRO-POP
│   │   └── canicazo.ts               # Simulación 4 subpasos, choques elásticos, render y fixtures de CANICAZO
│   └── consola/
│       ├── pantallas-menu.ts         # Render en canvas de arranque, selector, inserción, modo, reto y resultados
│       ├── dom-carcasa.ts            # Escalado entero k, paneles HTML (reto, ayuda, avisos, aria-live)
│       └── app.ts                    # Orquestador de estados, ciclo rAF/?manual=1 y fachada __maquinitas
└── docs/
    ├── DECISIONS.md                  # Registro de decisiones técnicas y visuales tomadas
    ├── QA_REPORT.md                  # Matriz de verificación de AC-01..AC-22 y pruebas ejecutadas
    ├── ORIGINALIDAD.md               # Declaración de autoría procedural de arte, mecánicas y música
    └── FACTORY_RUN.md                # Bitácora de ejecución de la fábrica y resultado del gate
```

---

## 2. Dirección Visual, Carcasa Responsiva y Audio Original

### 2.1 Armonización `PRD-07.md` + Libertad Visual + `TEMA.md`
- **Exterior (página y carcasa HTML/CSS):** plástico retro crema cálido sobre fondo `#F4EFE3`, cuerpo de consola `#EAE2D0` con bisel `#D5C9B1`, detalles terracota `#C8693B`, botones primarios/foco en verde hoja `#2F7D4F`, botón A en rojo ladrillo `#B8432F`, botón B en terracota `#C8693B`, cruceta carbón-bosque `#24352B`, texto `#24352B` con contraste ≥ 4,5:1 y tipografía de interfaz `system-ui, sans-serif` nunca menor de `12 px` en `390 px` de ancho.
- **Interior del CRT (`320×240` px lógicos):** estética genuina de consola doméstica de 8 bits de finales de los 80 gobernada exclusivamente por la paleta fija **`BARRIO-16`**.

### 2.2 Paleta `BARRIO-16` (`__maquinitas.paleta()`, 16 colores exactos en minúsculas)

| Índice | Hex | Nombre interno | Uso principal en los 3 cartuchos y menús |
|---|---|---|---|
| `0` | `#141824` | Noche Asfalto | Contornos, cielo nocturno de `ACRO-POP`, fondos oscuros |
| `1` | `#263248` | Pizarra Azotea | Sombras urbanas, pavimento profundo, edificios lejanos |
| `2` | `#4a586e` | Cemento Vereda | Baldosas de `CANICAZO`, calzada de `CALLE BRAVO`, tapitas |
| `3` | `#8c9bae` | Gris Tiza Suave | Sombras de nubes, bordes metálicos, grietas de vereda |
| `4` | `#f4efe3` | Blanco Tiza | Texto bitmap, círculo y raya de `CANICAZO`, nubes, brillos |
| `5` | `#5c3422` | Barro Oscuro | Madera de puestos, cabello, sombra de ladrillo |
| `6` | `#a85432` | Ladrillo Barrio | Muros del mercado y cancha, masa tostada de churro |
| `7` | `#e08b4f` | Ocre Cálido | Piel cálida de personajes, churro dorado, toldos |
| `8` | `#d9383a` | Rojo Globo | Globos rojos, corazones de vida, cinta/detalles de combate |
| `9` | `#f27289` | Coral Feria | Destello de aviso enemigo (`avisando`), guirnaldas de feria |
| `10` | `#f2c94c` | Amarillo Sol | Globos amarillos, canica dorada (`300` pts), chispas de golpe |
| `11` | `#2f7d4f` | Verde Toldo | Vegetación de barrio, atuendo base J2, toldos de feria |
| `12` | `#6fcf97` | Menta Feria | Acento luminoso J2, barras llenas, canicas verdes |
| `13` | `#2d6cdf` | Azul Mezclilla | Globos azules, chaleco J1, cielo crepuscular |
| `14` | `#56ccf2` | Celeste Tirita | *Tirita* del jugador, traje de acróbata, destellos de combo |
| `15` | `#9b51e0` | Violeta Carpa | Carpa de feria, atuendo del jefe de tramo, cielo de azoteas |

### 2.3 Geometría exacta de la carcasa para las 5 vistas (`AC-02`, `ACEPTACION §§7, 9`)
Regla crítica: `html, body` usan `margin: 0; width: 100vw; height: 100vh; overflow: hidden;`. `[data-testid="consola"]` ocupa `100% × 100%` (`box-sizing: border-box`) mediante CSS Grid para que `[data-testid="marco-pantalla"]` reciba su dimensión **desde las pistas del grid**, jamás desde el `<canvas>`:
- **Escritorio horizontal (`@media (min-width: 760px)` — cubre `1440×900`, `1280×720`, `800×600`):**
  - Fila superior (`40px`): marca `"LAS MAQUINITAS DEL BARRIO"`, ranura de cartucho y tira de 6 botones compactos no solapados (`btn-start`, `btn-sonido`, `btn-menu`, `btn-ayuda`, `opt-crt`, `opt-movimiento`).
  - Fila central (`1fr`): `grid-template-columns: 144px minmax(328px, 1fr) 144px; gap: 12px;`.
    - Columna izquierda: cruceta en grid `3×3` de `44×44px` (`btn-arriba` en `(1,2)`, `btn-izquierda` en `(2,1)`, `btn-derecha` en `(2,3)`, `btn-abajo` en `(3,2)` — cajas `getBoundingClientRect()` disjuntas, cero solape).
    - Columna central (`marco-pantalla`): en `1440×900` mide `~1090×828` → `k = 3` (`960×720`, cumple `k ≥ 2`); en `1280×720` mide `~930×648` → `k = 2` (`640×480`); en `800×600` mide `~450×528` → `k = 1` (`320×240`).
    - Columna derecha: `btn-a` y `btn-b` redondos (`58×58px`) separados por `gap: 16px`.
- **Móvil vertical (`@media (max-width: 759px)` — cubre `390×844` y `375×667`):**
  - `padding: 6px 8px; gap: 6px; grid-template-rows: 30px minmax(248px, 1fr) 64px 136px;`.
  - Fila 1 (`30px`): título `"LAS MAQUINITAS DEL BARRIO"` + cartucho activo.
  - Fila 2 (`marco-pantalla`, `1fr`): ancho interior `≥ 343px` y alto `≥ 380px` incluso en `375×667` → `k = 1` (`320×240`) cabe holgadamente con bisel.
  - Fila 3 (`64px`): grid `3×2` (`gap: 4px`, fuente `12px`) con `btn-start`, `btn-sonido`, `btn-menu`, `btn-ayuda`, `opt-crt`, `opt-movimiento` siempre visibles y clicables sin abrir submenús.
  - Fila 4 (`136px`): izquierda cruceta `3×3` de `42×42px` (`126×126px`); derecha `btn-b` y `btn-a` (`54×54px`, `gap: 12px`). Suma vertical mínima `500px < 667px`: cero scroll y cero solapes.
- **Escalado JS (`ResizeObserver` + `window.resize`):** lee `marco.clientWidth` y `marco.clientHeight` (restando padding interno del marco), calcula `k = Math.max(1, Math.min(Math.floor(w / 320), Math.floor(h / 240)))` y aplica ` `${320 * k}px` × `${240 * k}px` ` tanto a `[data-testid="pantalla"]` como a su hermano superpuesto `[data-testid="crt"]`.

---

## 3. Subsistemas del Motor (`src/nucleo/` y `src/motor/`)

### 3.1 Reloj fijo a 60 Hz sin deriva en punto flotante (`src/nucleo/reloj.ts`)
El contrato `ACEPTACION §2` exige que `__maquinitas.paso(ms)` produzca **exactamente el mismo estado lógico** llamado de una sola vez (`paso(1000)`) o en trozos (`60 × paso(1000/60)` o `100 × paso(10)`). Sumar flotantes `(ms * 60) / 1000` sufre deriva IEEE-754 (`5 × 0.6 = 2.9999999999999996`, truncando a `2` en vez de `3`).
- **Solución exacta:** trabajar en unidades enteras `UNIDADES_POR_TICK = 1_000_000` (`1 ms = 60_000` unidades):
  ```ts
  acumulador += Math.round(ms * 60_000);
  const ticks = Math.floor(acumulador / 1_000_000);
  acumulador -= ticks * 1_000_000;
  ```
  Con `ms = 1000 / 60`, `Math.round(1_000_000) = 1_000_000` → exactamente `1` tick y resto `0`; con `5 × paso(10)`, `5 × 600_000 = 3_000_000` → exactamente `3` ticks, idéntico a `paso(50)`.
- En modo normal (`!manual`), el bucle `requestAnimationFrame` acota `deltaMs = Math.min(100, now - prevNow)` y alimenta el mismo método `avanzarMs(deltaMs)` seguido de `renderizar()`. Con `?manual=1`, `requestAnimationFrame` ejecuta **únicamente** `renderizar()`; toda mutación lógica y de temporizadores (`arranque`, inserción de cartucho, `'preparados'`, simulación, `tickReto`) ocurre solo cuando se invoca `paso(ms)`.

### 3.2 Lienzo por Software Indexado (`src/motor/lienzo.ts`) — Cumplimiento matemático de `AC-04`
Para imposibilitar que `ctx.getImageData(0, 0, 320, 240)` devuelva jamás un píxel suavizado o mezclado fuera de `BARRIO-16`:
- `LienzoIndexado` mantiene un `indices = new Uint8Array(320 * 240)` donde cada celda guarda `indiceColor & 0x0F` (`0..15`) y un `ImageData(320, 240)` respaldado por `Uint32Array` con los 16 valores `0xFFBBGGRR` (little-endian) precalculados desde `BARRIO-16`.
- Todas las primitivas escriben enteros puros sobre `indices` aplicando `(offsetX, offsetY)` entero cuando hay sacudida `±2 px` (`0` si `reducirMovimiento === true`):
  - `limpiar(idx)`, `pixel(x, y, idx)`, `rect(x, y, w, h, idx)`, `rectBorde(x, y, w, h, idx)`.
  - `circuloRelleno(cx, cy, r, idx)` y `circuloBorde(cx, cy, r, idx)` (algoritmo entero de punto medio / Bresenham para círculo de tiza, canicas y tapitas).
  - `lineaPunteada(x0, y0, x1, y1, pasoOn, pasoOff, idx)` (Bresenham entero para la mira de `24 px` de `CANICAZO`).
  - `sprite(matriz, x, y, c1, c2, c3, flipX)` donde cada celda de `matriz` vale `0` (transparente), `1`, `2` o `3` — garantizando por tipo de datos el máximo de **3 colores + transparencia** por sprite (`PRD §4.3`).
- Al final de cada cuadro, `volcar(ctx)` traduce los `76.800` índices a `Uint32` y ejecuta una única llamada `ctx.putImageData(imageData, 0, 0)`. `fillText` y `strokeText` no existen en todo el proyecto.

### 3.3 Fuente Bitmap Propia (`src/motor/fuente.ts`)
- Tabla de glifos `5×7` en mapas de bits de 7 filas × 5 bits cubriendo `A–Z`, `0–9`, espacio y signos `: - . , ! ? + / ( ) % > < =`.
- Normalizador previo `normalizarTextoCanvas(s)`: convierte a mayúsculas y reemplaza `Á→A, É→E, Í→I, Ó→O, Ú→U, Ü→U, Ñ→N` (ej. `"RÉCORD"` → `"RECORD"`), cumpliendo `PRD §4.4` por construcción.

### 3.4 Gestor de Entrada y Retención de 1 Tick (`src/motor/entrada.ts`)
- Mantiene dos ranuras lógicas (`jugador 1`, `jugador 2`) con los 7 botones `arriba, abajo, izquierda, derecha, A, B, START`.
- **Retención mínima de 1 tick (`ACEPTACION §2`):** cada botón registra `{ fisico: boolean, retenidoUnTick: boolean, flancoSubida: boolean, previoEfectivo: boolean }`.
  - Al pulsar (`presionado = true`, sea por teclado, botón táctil o `__maquinitas.entrada`): `fisico = true; retenidoUnTick = true; flancoSubida = true`.
  - Al soltar (`presionado = false`) antes del siguiente tick: `fisico = false`, pero `retenidoUnTick` sigue `true`.
  - Durante el tick de simulación: `activo = fisico || retenidoUnTick`, `recienPulsado = flancoSubida`, `recienSoltado = !activo && previoEfectivo`.
  - Al cerrar el tick: `previoEfectivo = activo; retenidoUnTick = false; flancoSubida = false`.
  - Así, un pulso instantáneo `entrada(1,'A',true); entrada(1,'A',false); paso(1000/60)` permanece activo exactamente en el tick 1 y libera en el tick 2 (vital tanto para golpes como para tiro rápido en `CANICAZO`).
- **Separación por modo (`PRD §6, AC-12`):** el traductor de `keydown`/`keyup` guarda las teclas físicas crudas en un `Set<string>` (`code`/`key.toLowerCase()`). En cada tick deriva las entradas de J1 y J2 según el modo activo:
  - En `'1J'`, `'RETO'` y menús: `WASD+FG` **o** `Flechas+ZX` alimentan a J1.
  - En `'2J'` simultáneo (`CALLE BRAVO`): `WASD+FG` (y cruceta/botones táctiles) alimentan **solo** a J1; `Flechas+KL` alimentan **solo** a J2.
  - En `'2J'` por turnos (`ACRO-POP`, `CANICAZO`): si `turno === 1`, lee `WASD+FG` + táctil hacia J1 e ignora `Flechas+KL`; si `turno === 2`, lee `Flechas+KL` + táctil hacia J2 e ignora `WASD+FG`.
- **Foco y visibilidad (`AC-18`):** `window.blur` y `document.visibilitychange` (`document.hidden`) limpian el `Set` de teclas, punteros y estados retenidos, y ordenan `pausarPorFoco()` a la aplicación.

### 3.5 Sintetizador WebAudio de 4 Voces Estrictas (`src/motor/audio.ts`)
- Canales fijos: `0` (`square` melodía), `1` (`square` contramelodía/SFX), `2` (`triangle` bajo/SFX grave), `3` (`AudioBufferSourceNode` en loop con 1 s de ruido blanco generado por PRNG fijo).
- **Garantía `0 ≤ voces ≤ 4` inmune a asincronía de `onended` (`AC-05, AC-16`):**
  - Se mantiene `nodosActivos = new Set<AudioScheduledSourceNode>()`; `estado().voces` devuelve `nodosActivos.size`.
  - Si `mute === true`, todos los métodos retornan en su primera línea sin crear `AudioContext` ni llamar jamás a `.start()`.
  - Mientras un canal ya posee su nodo fuente activo en `nodosActivos`, las nuevas notas de música o efectos en ese canal **reutilizan ese mismo nodo** modulando `osc.frequency.setValueAtTime` y `gain.gain.setValueAtTime` / `linearRampToValueAtTime`, sin instanciar ni arrancar un nodo extra. Solo se crea y llama `.start()` cuando el canal no tiene nodo activo **y** `nodosActivos.size < 4`.
  - Al silenciar (`mute = true`) o volver al menú, se detienen los nodos activos (`stop()` + `disconnect()`).
- **Composiciones originales (≥ 8 compases = 128 semicorcheas por cartucho):**
  - *Arranque*: arpegio ascendente cálido de 4 notas (`C5-E5-G5-C6`).
  - *CALLE BRAVO*: groove rítmico callejero en Re menor dórico (8 compases, bajo caminante en triángulo + riff sincopado en pulso + percusión de caja en ruido).
  - *ACRO-POP*: vals/polka nocturna festiva original en Fa mayor (8 compases saltarines a contratiempo).
  - *CANICAZO*: ritmo soleado de vereda en Sol mayor pentatónico (8 compases relajados con chasquidos percusivos).
  - *Efectos dedicados*: golpe ligero, patada pesada, daño, churro, salto, rebote en lona, pop de globo, golpe a globo pesado, combo color, nube, escape público, choque cristalino de canicas (escalado por velocidad de impacto), rebote borde, `"TE QUEDASTE"`, ronda limpia y nuevo récord.

---

## 4. Diseño Exacto de los Tres Cartuchos y del Reto

> **Regla común para `fixture(...)`:** si el evaluador invoca cualquier `fixture(...)` mientras el cartucho está aún en la cuenta inicial `'preparados'`, el método `fixture` finaliza primero `'preparados'` pasando a la fase operativa inicial del cartucho (`'jugando'`, `'esperando'` o `'apuntando'`) antes de aplicar el escenario, para que las pruebas con fixtures operen al instante sin esperar 1,4 s.

### 4.1 `CALLE BRAVO` (`src/juegos/calle-bravo.ts`)
- **Estado interno y público:** `tramo = 1`, `bajasTramo = 0`, `bajasTotales = 0`, `proximaBajaJefe = 10`, `jefesEnCola = 0`, `t = 0` (`ticksJugados / 60`), `hitstop = 0`.
  - Jugadores: J1 en `x = 90, y = 204, ySuelo = 204, mirando = +1` (*Tito*, `16×28`, paleta `[7, 13, 4]`); en `2J`, J2 en `x = 64, y = 204, ySuelo = 204, mirando = +1` (*Vera*, `16×28`, paleta `[7, 11, 12]`).
- **Combate y física por tick (`dt = 1/60`):**
  - Si `hitstop > 0`: `hitstop -= 1` y se congelan posiciones, temporizadores de golpe e IA (el tick en que un golpe conecta deja `hitstop = 4`, observable inmediatamente en `estado().hitstop`).
  - Salto (`▲` en suelo): `vy = -250`; en aire `vy += 800 * dt; y += vy * dt`; al llegar `y >= ySuelo`, `y = ySuelo, vy = 0`.
  - Ataques: `puno` (`17` ticks totales, golpea exactamente en tick `5` de la animación, alcance frontal `20 px`, daño `1`, empuje `10 px`); `patada` (`25` ticks totales, golpea en tick `10`, alcance frontal `28 px`, daño `2`, empuje `22 px`, sacudida `±2 px`).
  - Condición exacta de alcance hacia un enemigo: `dxFirmado = (enemigo.x - jugador.x) * jugador.mirando`; conecta si `dxFirmado >= -4 && dxFirmado <= alcance && Math.abs(jugador.y - enemigo.y) < 26`.
  - Invulnerabilidad: `invulnerableTicks = 78` (`1,30 s`); `estado()` expone `invulnerable: invulnerableTicks > 0` (`boolean`). En `2J`, al caer a `0` corazones tiene `caidoTicks = 60` (`1 s` de parpadeo en suelo) y luego deja de actualizarse/dibujarse como objetivo; fin cuando todos los jugadores tienen `corazones === 0`.
- **Aparición, jefe y tramos:**
  - Si `jefesEnCola > 0`: aparece en el siguiente tick un `jefe` (`pv = 14 + 2 * Math.floor(bajasTotales / 20)`, `46 px/s`, `+1000` pts, `16×32`).
  - Aparición regular cada `max(0.7, 2.3 - 0.02 * t)` s si `enemigos.length < 2 + Math.min(3, Math.floor(t / 25)) + (numJugadores - 1)`. Elegibles por PRNG: `maton` siempre; `rapido` si `t >= 10`; `bruto` si `t >= 25`. Entran en `x = 12` o `x = 308` (`y = 204`).
  - Al morir un enemigo por golpe de `jugador`: suma puntos a ese jugador, `bajasTotales += 1`, `bajasTramo += 1`; si `bajasTotales >= proximaBajaJefe`, `jefesEnCola += 1; proximaBajaJefe += 12`; si era `bruto` o `jefe`, crea churro `{ x: enemigo.x, y: 204, vida: 8 }`. Si `bajasTramo >= 8`, entra en `'desplazando'` (`60` ticks desplazando `320 px` con letrero `"SIGUE >"`), tras lo cual `tramo += 1; bajasTramo -= 8; fase = 'jugando'`.
- **Fixtures (`ACEPTACION §3`):**
  - `'enemigo', tipo, dx, dy`: añade enemigo de `tipo` en `x = j1.x + dx`, `y = j1.ySuelo + dy`, `quietoTicks = 60` (`1 s` sin moverse ni atacar).
  - `'bajas', n`: suma `bajasTotales += n` sin sumar puntos ni disparar `'desplazando'`; encola los jefes cuyos umbrales (`10, 22, ...`) se hayan alcanzado (`while (bajasTotales >= proximaBajaJefe) { jefesEnCola++; proximaBajaJefe += 12; }`).
  - `'churro', dx`: añade `{ x: j1.x + dx, y: j1.ySuelo, vida: 8 }` (recogible incluso con `invulnerable === true` si `corazones < 5` y `corazones > 0`).
  - `'herir', n`: invoca `recibirDanoJugador(n, 1)` (respeta `invulnerable`, resta 1 corazón y activa `78` ticks de `invulnerable`).

### 4.2 `ACRO-POP` (`src/juegos/acro-pop.ts`)
- **Física y colisiones por tick (`dt = 1/60`):**
  - `lona.ancho = oleada <= 3 ? 48 : oleada <= 6 ? 40 : 32`, `lona.x` acotada a `[14 + ancho/2, 306 - ancho/2]`. Si hay objetivo táctil/puntero activo, `lona.x` avanza hacia él hasta `600 * dt` px; con teclas `◀▶`, `±280 * dt` px.
  - En `'jugando'`, acróbata (*Pirueta*, `16×24`): `prevY = y; vy += 520 * dt; x += vx * dt; y += vy * dt`. Rebote en paredes `x=14`/`306`, techo `y=30` (`vy = Math.abs(vy) * 0.6`).
  - Rebote en lona (`vy > 0 && prevY <= 216 && y >= 216 && Math.abs(x - lona.x) <= lona.ancho / 2 + 3`): aplica fórmulas exactas de `PRD §5.2`, reinicia `racha = 0` y `colorSeguido = { color: '', cuenta: 0 }`.
  - **Globos pesados (`2` impactos):** cada globo guarda `contactoActivo: boolean`. Al solaparse con el acróbata (`|dx| <= 11 && |dy| <= 14`): solo registra impacto si `!contactoActivo` (`contactoActivo = true; impactos -= 1`); cuando deja de solaparse, `contactoActivo = false`. Si `impactos <= 0`, revienta, suma `racha = Math.min(8, racha + 1)`, suma `(pesado ? 30 : 10) * racha` y evalúa combo de 3 iguales seguidos (`+50`, reiniciando `cuenta = 0`).
  - **Escape y público:** globo con `quietoTicks > 0` descuenta `quietoTicks` sin subir ni oscilar; si `quietoTicks === 0`, sube `velSubida * dt` y oscila `baseX + 6 * Math.sin(faseOsc)`. Cuando su borde inferior cruza `y = 30` (`y + 6 <= 30`, es decir `y <= 24`), escapa y resta `1` a `publico` (si llega a `0`, `publico = 10` y ejecuta `perderVida()`).
  - **Fixtures (`ACEPTACION §4`):** `'lanzarCentro'` (`lona.x=160`, acróbata en `(160,216)`, `vx=0, vy=-420`, `'jugando'`); `'globo', x, y, color, pesado` (globo en `(x,y)` con `quietoTicks=60` y acróbata en `(x, y + 14)` con `vx=0, vy=-260` en `'jugando'` — golpea al subir a `~0,05 s` y, si es pesado, cae de vuelta sobre `(x,y)` a `~0,95 s` logrando el 2.º impacto dentro del segundo quieto); `'escape'` (globo en `x=160, y=25`, a `1 px` del umbral `y=24`); `'cuota', n` (`reventados = Math.max(0, cuota - n)`); `'oleada', n`; `'puntaje', p` (fija puntaje activo y verifica umbrales `5000`/`15000`).

### 4.3 `CANICAZO` (`src/juegos/canicazo.ts`)
- **Subpasos y colisiones (`4` por tick, `dtSub = 1/240`):**
  1. Avance lineal `x += vx * dtSub; y += vy * dtSub`.
  2. Roce `120 px/s²` reduciendo módulo de velocidad hacia `0`.
  3. Rebote contra paredes `[8 + r, 312 - r] × [24 + r, 232 - r]` con restitución `0,7`.
  4. Pares móviles `(tirita, canica)` y `(canica_i, canica_j)`: separación posicional proporcional a `1/m` y choque elástico `e = 1,0` (`m_tirita = 1.5`, `m_canica = 1.0`). Contra `tapitas` (`r = 6`, masa infinita): separación exterior + reflexión elástica de la componente normal `v -= 2 * (v · n) * n`.
  5. Actualización continua de `c.fuera = Math.hypot(c.x - 160, c.y - 120) > 80`.
- Al cerrar el tick en `'rodando'`, si todas las rapideces de `tirita` y `canicas` son `< 2 px/s`, anula velocidades y liquida puntos en orden de `id` ascendente, penalización `"TE QUEDASTE"` (`-50`, piso `0`), bonificación de ronda limpia (`+50 × tiros`) y cambio de turno/fin según `PRD §§5.3, 5.5`.

### 4.4 Codificador Base-31, Persistencia FIFO-200 y Orquestación del Reto (`src/nucleo/reto-codigos.ts`, `src/consola/app.ts`)
- **Aritmética segura de 53 bits:** en JS, `31^7 - 1 = 27.512.614.111 < Number.MAX_SAFE_INTEGER`, por lo que la conversión desde Base-31 se realiza con multiplicación entera `val = val * 31 + digito` (sin operadores bit a bit de 32 bits que desbordarían) y luego se valida rango `0 <= semilla <= 4_294_967_295` y `0 <= puntaje <= 10_000_000`.
- **Ciclo de reto (`3600` ticks):** al llamar `reto().jugar()` o pulsar `A` con un reto válido cargado, `pantalla` pasa a `'juego'` (`modo = 'RETO'`) omitiendo `'preparados'` para que `tickReto` cuente desde el tick 1 hasta `3600`. En cada tick no pausado: avanza 1 tick del cartucho; si el cartucho entra en `'fin'` en ese tick, `tickReto += 1`, congela `puntaje` y cierra el reto inmediatamente en `fase = 'resultado'` (`pantalla = 'reto'`); si no perdió y `tickReto` alcanza `3600`, congela `puntaje` y cierra en `fase = 'resultado'`.
- **Oficialidad FIFO-200 (`maquinitas.v1.retos`):** se busca `codigo` en el arreglo persistido. Si **no** existe: `oficial = true`, se añade `{ codigo, puntaje }` al final y, si `length > 200`, se ejecuta `shift()` descartando el más antiguo sin bandera residual. Si **ya** existe: `oficial = false` (`"PRACTICA"`), conservando intacto el registro oficial previo para futuras comparaciones.

---

## 5. Ciclo de Vida Limpio (`AC-21`) y Fachada `window.__maquinitas`

1. **Único bucle y únicos listeners globales:** `ConsolaApp` registra **una sola vez** al iniciar (`main.ts`) el bucle `requestAnimationFrame`, los listeners de `keydown`, `keyup`, `blur`, `visibilitychange`, `resize`, `ResizeObserver` y los handlers de los botones DOM.
2. **Entrar y salir de cartuchos (`30+` ciclos sin fugas):**
   - Los cartuchos (`CalleBravoJuego`, `AcroPopJuego`, `CanicazoJuego`) son objetos de datos puros sin listeners DOM propios ni `setInterval`/`requestAnimationFrame`.
   - `simulacionActiva: JuegoCartucho | null` vale no-nulo solo mientras `pantalla === 'juego'` (`estado().simulaciones === 1`). Al pasar a `'resultados'`, se guarda una instantánea inmutable de lectura para `juego()?.estado()` (`fase: 'fin'`) y `simulaciones` pasa a `0`; al llamar `menu()` o volver a `'selector'`, `juego()` devuelve `null`, el audio detiene las voces musicales y no queda ninguna referencia retenida.
3. **Sincronización DOM segura:** los paneles HTML (`reto`, `ayuda`, `aviso-almacenamiento`, `aviso-2j-teclado`, `anuncio`) actualizan sus textos **únicamente** cuando cambia su estado y siempre mediante `.textContent` o `.value` (jamás `.innerHTML`), previniendo tanto trabajo innecesario por frame como cualquier inyección XSS (`AC-14`).

---

## 6. Decisiones Arquitectónicas y Alternativas Descartadas

| Decisión adoptada | Razón técnica y requisito que blinda | Alternativa descartada y por qué fallaría |
|---|---|---|
| **Framebuffer por software `Uint8Array(320×240)` + `putImageData`** | Garantiza matemáticamente que cada píxel pertenezca a `BARRIO-16` (`AC-04`), incluso en círculos (`CANICAZO`) y líneas diagonales | Primitivas nativas Canvas 2D (`arc`, `lineTo`, `fillRect` flotante): el navegador aplica antialiasing subpíxel e introduce decenas de colores ilegales en `getImageData` |
| **Acumulador entero (`1 tick = 1.000.000` unidades)** | Cumple con exactitud matemática `paso(ms)` de una vez o en trozos arbitrarios (`ACEPTACION §2`) | Acumulador `float` `(ms * 60) / 1000`: acumula error IEEE-754 (`5 × 10 ms` trunca a `2` ticks en vez de `3`), rompiendo el determinismo |
| **Reutilización de nodos WebAudio por canal (`Set` ≤ 4)** | Mantiene `0 ≤ voces ≤ 4` en todo microsegundo (`AC-05`) sin carreras asíncronas de `onended` | Crear un `OscillatorNode` nuevo por cada nota de semicorchea: como `onended` es asíncrono, el pico transitorio supera 4 nodos activos |
| **`opt-crt` y `opt-movimiento` visibles en la botonera frontal** | Permite al evaluador y al usuario conmutarlos en cualquier instante sin abrir primero `ayuda` (`AC-02, AC-20`) | Ocultarlos dentro del modal `ayuda`: un test E2E que haga clic directo en `[data-testid="opt-crt"]` fallaría por elemento oculto |
| **Inicio sin reto precargado al abrir pantalla `RETO` desde menú** | Si el usuario pega un `MQR-...` antes de crear reto, el sistema adopta ese reto y responde `"JUEGA EL RETO PRIMERO"` (`ACEPTACION §9`) | Autogenerar un reto aleatorio al entrar en `RETO`: pegar el `MQR-...` de un amigo respondería erróneamente `"ESE RESULTADO ES DE OTRO RETO"` |
| **Arranque inmediato en `RETO` al pulsar `A` (`jugar()`)** | Hace coincidir `paso(60_000)` exactamente con `3600` ticks de partida (`AC-15`), ya que `"A PARA JUGAR"` actúa como cuenta previa | Insertar `84` ticks de `'preparados'` dentro del reto: desfasaría `paso(60_000)` a `3516` ticks jugados o restaría `1,4 s` al jugador |
| **Carcasa crema cálida exterior + `BARRIO-16` en CRT** | Cumple simultáneamente la estética retro de 8 bits del `PRD-07` dentro del canvas y las pautas de contraste `≥ 4,5:1` / fondo claro `#F4EFE3` de `TEMA.md` | Carcasa oscura neón con texto de `10 px`: incumpliría contraste AA y tamaño mínimo de `12 px` en `390 px` de ancho |



