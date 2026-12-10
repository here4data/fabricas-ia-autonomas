# Especificación Técnica y Trazabilidad · Sin Conexión (`PRD-04`)

## 1. Propósito, alcance y jerarquía normativa

**Sin Conexión** es un juego web de carrera infinita (*endless runner*) de un solo botón (salto / agacharse), determinista, 100 % autónomo sin red en tiempo de ejecución y empaquetable en un único archivo HTML ejecutable desde `file://`.

### Jerarquía documental obligatoria
1. **`PRD-04.md` (contrato de producto):** manda sobre cualquier otro documento en mecánicas, contratos de tipos, física, aparición de obstáculos, PRNG, textos exactos, proporciones, persistencia y empaquetado.
2. **`ACEPTACION.md` (contrato de interfaz observable):** fija los selectores `data-testid`, los atributos reactivos del `<canvas>`, los atajos observables y las tolerancias numéricas del evaluador automatizado (`1e-6` en punto flotante; exactitud entera en `puntaje`, `record`, `ancho`, `alto`, `base` y `semilla`).
3. **`TEMA.md` ("Invernadero de día"):** prevalece sobre la libertad visual de `PRD-04.md` §5.3 en todo lo que el PRD deja abierto (concepto, personaje "Brote", obstáculos botánicos, paleta hexadecimal exacta, tipografías del sistema, bordes/sombras y accesibilidad WCAG ≥ 4,5:1). Donde el PRD fija tamaños, cajas de colisión, proporciones o textos literales, manda el PRD.

---

## 2. Stack y restricciones de entrega

| Requisito | Especificación exacta | Fuente |
|---|---|---|
| Bundler y framework | **Vite 5 + React 18 + TypeScript 5** con `"strict": true` | PRD §1 |
| Renderizado gráfico | `<canvas>` 2D nativo + CSS nativo/SVG en código. Prohibido usar motores de juego o librerías de física/dibujo | PRD §1 |
| Red en ejecución | **Cero solicitudes externas** (sin CDN, sin fuentes web externas, sin imágenes remotas ni `fetch` en runtime) | PRD §1, §10.6; ACEPTACION |
| Empaquetado HTML único (`file://`) | `dist/` debe producir **un solo bundle JS** y **un solo archivo CSS**, sin `import()` dinámico ni chunks divididos, con rutas relativas (`base: './'`) y sin activos externos (ni siquiera `/vite.svg`), listo para que el orquestador lo incruste en un único `.html` funcional desde `file://` | PRD §1, §10.7 |
| Audio | Opcional, generado exclusivamente con **Web Audio API** en código (sin archivos `.mp3`/`.wav`/`.ogg`) y controlado con botón `Silenciar` | PRD §1, §5.1 |
| Datos precargados | Ninguno | PRD §8 |

---

## 3. Contratos de datos públicos (`src/engine/runner.ts`)

El módulo `src/engine/runner.ts` no puede importar DOM ni React y debe exportar exactamente los siguientes tipos e interfaces (PRD §3):

```ts
export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo {
  tipo: TipoObstaculo;
  x: number;
  ancho: number;
  alto: number;
  base: number;
}
export interface Estado {
  fase: Fase;
  semilla: number;
  t: number;            // ms jugados (no cuenta pausa ni inicio)
  distancia: number;
  puntaje: number;
  record: number;
  velocidad: number;
  y: number;            // altura de los pies sobre el suelo (0 = en el suelo)
  vy: number;
  agachado: boolean;
  obstaculos: Obstaculo[]; // ordenados por x ascendente, solo los que cumplen x + ancho >= 0
}
export interface Entrada {
  saltar?: boolean;
  agachar?: boolean;
}
```

**Sistema de coordenadas del mundo ("u"):**
- Suelo en `y = 0`; `y` crece hacia arriba; `x` crece hacia la derecha.
- El jugador permanece fijo horizontalmente en `x ∈ [80, 124]` (ancho `44 u`).
- El horizonte de aparición está en `x = 1100 u`.

---

## 4. Requisitos funcionales detallados

### RF-01 · Semilla y PRNG determinista (`src/engine/random.ts`)
- **Lectura de semilla (`?seed=<entero>`):** se lee `new URLSearchParams(window.location.search).get('seed')` y se evalúa con `parseInt(valor, 10)`. Si produce un entero `>= 0` (`!Number.isNaN(n) && n >= 0`, incluido `0`), se usa ese entero; en caso contrario, `Date.now() % 2147483647` (PRD §4.6).
- **Algoritmo `mulberry32`:** estado interno `a = semilla >>> 0`. En cada extracción:
  ```ts
  a = (a + 0x6D2B79F5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  ```
- **Prohibición:** `Math.random` no puede usarse en ninguna ruta que afecte al `Estado` del juego.

### RF-02 · Estado inicial `nuevo(semilla: number, record: number): Estado`
- Devuelve un `Estado` con:
  `fase = 'inicio'`, `semilla`, `t = 0`, `distancia = 0`, `puntaje = 0`, `record`, `velocidad = 300`, `y = 0`, `vy = 0`, `agachado = false`, `obstaculos = []`.
- Estado interno del motor asociado: `proximaX = 700` y estado del PRNG inicializado en `semilla >>> 0` (sin consumir números aleatorios antes del primer subpaso en `jugando`).

### RF-03 · Avance determinista `paso(e: Estado, ms: number, entrada: Entrada): Estado`
- Función pura (no muta `e` ni sus obstáculos).
- Si `e.fase !== 'jugando'` o `!(ms > 0)`: devuelve el estado sin cambios.
- Si `e.fase === 'jugando'`, divide `ms` en subpasos secuenciales de **como máximo `16 ms`** (ej. `40 ms` → `16`, `16`, `8`).
- En cada subpaso `subMs` con `dt = subMs / 1000`, ejecuta **estrictamente en este orden**:
  1. **Entrada:**
     - `agachado = !!entrada.agachar && y === 0` (`entrada.agachar` aplica en todos los subpasos).
     - `saltarSubpaso = esPrimerSubpaso ? !!entrada.saltar : false` (`entrada.saltar` aplica **solo en el primer subpaso** de la llamada).
     - Si `saltarSubpaso && y === 0 && !agachado`: `vy = 900`. (En el aire o agachado no hace nada).
  2. **Vertical:**
     - Si `y > 0 || vy > 0`:
       - `vy -= 2700 * dt`
       - `y += vy * dt`
       - Si `y <= 0`: `y = 0; vy = 0`.
  3. **Velocidad:**
     - `t += dt * 1000`
     - `velocidad = Math.min(900, 300 + 12 * (t / 1000))`
  4. **Avance:**
     - `dx = velocidad * dt`
     - `distancia += dx`
     - `proximaX -= dx`
     - Para cada obstáculo: `x -= dx`; se descartan aquellos con `x + ancho < 0` (se conservan si `x + ancho >= 0`).
     - `puntaje = Math.floor(distancia / 25)`
  5. **Aparición (§4.5):**
     - Mientras `proximaX <= 1100`:
       - Extraer del PRNG exactamente tres valores en este orden: `r0` (tipo), `r1` (separación), `r2` (tamaño).
       - Tipo: si `puntaje >= 100 && r0 < 0.3` → `'aire'`; en caso contrario → `'suelo'`.
       - Si `'suelo'`: `k = Math.floor(r2 * 3)` (`0`, `1` o `2`), `base = 0`, `ancho = 26 + k * 17` (`26`, `43` o `60`), `alto = 40 + k * 8` (`40`, `48` o `56`).
       - Si `'aire'`: `ancho = 46`, `alto = 24`, `base = 38`.
       - Insertar obstáculo con `x = proximaX`.
       - Actualizar `proximaX += velocidad * (0.9 + 0.7 * r1)`.
  6. **Colisión (§4.4):**
     - Caja del jugador: `[80, 124]` en X y `[y, y + h]` en Y, donde `h = agachado ? 30 : 60`.
     - Caja de cada obstáculo `o`: `[o.x, o.x + o.ancho]` en X y `[o.base, o.base + o.alto]` en Y.
     - Choque por solapamiento **estricto** en ambos ejes:
       `80 < o.x + o.ancho && 124 > o.x && y < o.base + o.alto && (y + h) > o.base` (tocarse exactamente en el borde no es choque).
     - Si hay choque: `fase = 'fin'`, `record = Math.max(record, puntaje)` y **se detiene inmediatamente el bucle de subpasos restantes**.

### RF-04 · Máquina de fases y entradas de usuario (§4.2)
- **`inicio` → `jugando`:** con acción `saltar` (`Espacio`, `ArrowUp`, `W`/`w`, clic o toque en canvas `juego`). Consume la pulsación: **no** salta ni deja salto guardado para el siguiente `paso`.
- **`jugando` → `pausa`:** tecla `P`/`p` o `Escape`; además (solo fuera de modo manual) evento `blur` de `window` o `visibilitychange` cuando `document.visibilityState === 'hidden'`.
- **`pausa` → `jugando`:** tecla `P`/`p`, `Escape`, `Espacio`, `ArrowUp`, `W`/`w`, clic o toque en canvas `juego`. Consume la pulsación: **no** deja salto guardado.
- **`fin` → `jugando` (nueva partida):**
  - Por `Espacio`, `ArrowUp`, `W`/`w`, clic o toque en canvas `juego`: **solo si han transcurrido `>= 400 ms` de reloj real (`performance.now()`) desde el instante del choque**; antes de 400 ms se ignoran.
  - Por botón `Nueva partida` (`data-testid="nueva-partida"`): reinicia **siempre de inmediato**, sin espera de 400 ms.
  - Estado tras reiniciar: idéntico a `nuevo(semilla, record)` pero con `fase = 'jugando'`, `t = 0`, `distancia = 0`, `puntaje = 0`, `velocidad = 300`, `y = 0`, `vy = 0`, `agachado = false`, `obstaculos = []`, `proximaX = 700` y PRNG reiniciado con la misma `semilla`. Consume la pulsación (sin salto pendiente).
- **Salto en `jugando`:** pulsar `Espacio`, `ArrowUp`, `W`/`w`, clic o toque corto guarda `saltoPendiente = true` para entregarse en el siguiente `paso` y limpiarse tras él. Ignorar eventos `keydown` con `event.repeat === true`.
- **Agacharse en `jugando`:** mantener `ArrowDown` o `S`/`s`, o en pantalla táctil deslizar hacia abajo **más de `20 px`** (`dy > 20`) en el canvas y mantener el dedo apoyado.
- **Deduplicación táctil/clic:** en táctil, tocar sin desplazarse más de `20 px` ejecuta el salto (o transición de fase) una única vez al levantar el dedo (`touchend`), bloqueando el `click` sintético posterior para que una misma pulsación jamás cuente dos veces.

### RF-05 · Modo manual e interfaz `window.__juego` (§4.7 y `ACEPTACION.md`)
- Con `?manual=1`:
  - El bucle `requestAnimationFrame` **no** avanza el motor (`paso` no se invoca automáticamente).
  - La fase y el estado solo cambian mediante `window.__juego.tecla(...)`, `window.__juego.paso(...)` o controles explícitos invocados por el test (`nueva-partida`); perder el foco (`blur` / `visibilitychange`) **no** pausa.
  - `window.__juego` expone:
    - `estado(): Estado` → devuelve en cada llamada una **copia nueva plana** (incluyendo copias nuevas de cada `Obstaculo`), sin referencias compartidas ni símbolos no clonables.
    - `paso(ms: number, entrada?: Entrada): void` → aplica `runner.paso` (incluyendo cualquier `saltoPendiente` dejado por `tecla('saltar')` combinado con `entrada`), persiste `record` si entra en `'fin'`, sincroniza `data-fase` y `data-puntaje` del canvas y redibuja.
    - `tecla(nombre: string): void` → soporta `'saltar'` y `'pausa'` aplicando exactamente las reglas de transición y encolado de §4.2.
- Sin `?manual=1`:
  - `window.__juego` existe igualmente desde el arranque con `estado()` funcional (solo lectura, copia nueva) y `paso`/`tecla` como funciones inocuas (no-op).
- **Caso de control obligatorio:** con `?manual=1&seed=7`, tras `window.__juego.tecla('saltar')` y `window.__juego.paso(16)`:
  - `estado().distancia === 4.803072` (tol. `1e-6`)
  - `estado().obstaculos[0].x === 695.196928` (tol. `1e-6`).

### RF-06 · Interfaz de usuario, textos literales y `data-testid` (§5.1, §5.2, `ACEPTACION.md`)
- `document.title` exacto: `Sin Conexión | Runner`.
- `<canvas data-testid="juego">`:
  - Atributos actualizados en cada frame dibujado y tras cada operación manual: `data-fase={estado.fase}` y `data-puntaje={String(estado.puntaje)}`.
  - Ancho responsivo hasta `1100 px` máximo y proporción exacta `3:1` (`alto = ancho / 3`).
  - Resolución física nítida: `canvas.width = Math.round(anchoCss * devicePixelRatio)` y `canvas.height = Math.round(altoCss * devicePixelRatio)`.
  - `touch-action: none` para impedir scroll al tocar o deslizar en móvil.
- Elementos siempre visibles:
  - Puntaje actual y récord vigente en HTML debajo del lienzo; el récord va en un elemento con `data-testid="record"` cuyo texto contiene el entero del récord vigente.
- Textos de fase exactos (mostrados en etiqueta del canvas mediante `fillText` cabiendo íntegros dentro del canvas y reflejados en banda de estado HTML sin solapamiento):
  - En `inicio`: `Pulsa espacio o toca para correr`
  - En `pausa`: `Pausa`
  - En `fin`: `Sin conexión` junto al puntaje alcanzado.
- Debajo del canvas, en HTML y flujo normal sin superposiciones:
  - Leyenda de controles exacta: `Espacio / ↑ saltar · ↓ agacharse · P pausa`
  - Botón `Nueva partida` con `data-testid="nueva-partida"`: visible **únicamente** cuando `fase === 'fin'`.
  - Botón `Compartir puntaje` con `data-testid="compartir"`: habilitado cuando `fase === 'fin'`, deshabilitado en las demás fases.
  - Botón `Silenciar` (con audio Web Audio procedural activo por defecto tras gesto de usuario).
- **Plegado móvil (`390 x 844`):**
  - El `<canvas>` ocupa todo el ancho del viewport (`390 x 130` px CSS exactos, sin márgenes ni bordes laterales que resten o excedan los `390 px`).
  - Debajo, en filas: (1) puntaje y récord en HTML; (2) leyenda de controles; (3) botones a todo el ancho, **uno por fila**.
  - Ningún control ni texto sale del viewport (`scrollWidth <= 390`, todo dentro de `390 x 844`) ni se superpone con otro elemento; ningún texto de interfaz baja de `12 px`; todo texto dibujado en el canvas cabe completo dentro de `390 x 130`.

### RF-07 · Tarjeta PNG para compartir (`src/share/card.ts`, §6)
- Al pulsar `Compartir puntaje` (`data-testid="compartir"`, habilitado en `fin`), se genera en memoria un `<canvas>` 2D con `width = 1080` y `height = 1080` exactos.
- Dibuja mediante llamadas a `ctx.fillText`:
  1. `Sin Conexión`
  2. `Puntaje <puntaje>`
  3. `Récord <record>`
  4. `Semilla <semilla>`
  5. Frase original de la fábrica coherente con `TEMA.md`: `Mientras vuelve la red, el invernadero sigue creciendo.`
- Ilustración temática de "Brote" e invernadero con la paleta de `TEMA.md`; todos los textos medidos con `measureText` para caber completos dentro de `1080 x 1080`.
- Inicia descarga inmediata del archivo `sin-conexion-<puntaje>.png` compatible con `http://` y `file://`.

### RF-08 · Persistencia de récord (`localStorage`, §7)
- Clave exacta: `localStorage['sin-conexion:record']`.
- Al iniciar la aplicación: lee el valor; es válido **solo si cumple `/^\d+$/`** (entero `>= 0` en base 10 sin signos ni espacios); en cualquier otro caso (ausente, corrupto, negativo, decimal o error de acceso en `file://`), el récord inicial es `0`.
- Al terminar cada partida (transición a `fase === 'fin'`): escribe `String(record)` (entero `>= 0` en texto) en `localStorage['sin-conexion:record']`.

### RV-01 · Aplicación estricta de `TEMA.md` y documentación `DISENO.md` (§5.3, `TEMA.md`, `ACEPTACION.md`)
- Concepto: **Invernadero botánico a media mañana** (tema claro, cálido y amable).
- Paleta obligatoria: fondo `#F4EFE3`, superficie `#FFFDF7`, texto principal `#24352B`, texto secundario `#5E6F62`, acento primario `#2F7D4F`, acento secundario `#C8693B`, peligro `#B8432F`, marco vidrio `#9CC5B4` / `#5E8F7C`, cielo canvas `#DDEFE6`→`#F4EFE3`, plantas lejanas `#BFD8C2`, polen abejorro `#E9C46A`.
- Personaje **"Brote"** (maceta de barro con dos hojas verdes y ojos de punto; pliega las hojas al agacharse), obstáculos de suelo (**macetas apiladas** y **regaderas**) y obstáculos de aire (**abejorros**).
- Regla geométrica de §5.3: ningún dibujo de jugador u obstáculo sobresale más de **`4 u` por lado** respecto a su caja de colisión de §4.4.
- Contraste de todo texto ≥ `4,5:1` sobre su fondo; tamaño mínimo de fuente en UI ≥ `12 px`.
- Archivo `DISENO.md` en la raíz del repositorio: escrito en español (~1 página), documentando el concepto en una frase, personaje y obstáculos, paleta con ≥ 3 códigos hexadecimales `#RRGGBB` y cómo se aplicó `TEMA.md` respetando las reglas del PRD.

---

## 5. Matriz de trazabilidad (PRD ↔ ACEPTACION ↔ DoD)

| ID | Requisito resumido | Sección PRD | Contrato `ACEPTACION.md` | Criterio DoD (§10) |
|---|---|---|---|---|
| **RNF-01** | Stack Vite 5 + React 18 + TS 5 `strict: true`, build limpio | §1, §2 | `npm install && npx tsc --noEmit && npm run build` | §10.1 |
| **RF-01** | Semilla `?seed=` y PRNG `mulberry32` sin `Math.random` | §2, §4.6 | `?manual=1&seed=<n>` | §10.2 |
| **RF-02** |Contrato `Estado`, `Obstaculo`, `Entrada` y `nuevo(semilla, record)` | §3, §4.3 | `window.__juego.estado()` | §10.2 |
| **RF-03** | `paso(e, ms, entrada)` con subpasos ≤ 16 ms, física, avance, aparición y AABB estricta | §4.1, §4.4, §4.5 | Coincidencia numérica tol. `1e-6` y enteros exactos | §10.2 |
| **RF-04** | Transiciones de fase, consumo de pulsación, espera real de 400 ms en `fin`, teclado/clic/toque (> 20 px agacha, deduplicado) y pausa por foco | §4.2 | Sección "Teclado y toque (sin modo manual)" y `nueva-partida` | §10.3 |
| **RF-05** | Modo `?manual=1` y objeto global `window.__juego` con copia plana y sin pausa por `blur` | §4.7 | Modo manual + atributos `data-fase` y `data-puntaje` en `juego` | §10.2 |
| **RF-06** | Título, `<canvas>` 3:1 HiDPI, textos de fase, controles, HUD y plegado móvil `390 x 844` sin solapes ni scroll | §5.1, §5.2 | `data-testid`: `juego`, `record`, `compartir`, `nueva-partida`; viewport `1440x900` y `390x844` | §10.6 |
| **RF-07** | Tarjeta `1080 x 1080` con `fillText` y descarga `sin-conexion-<puntaje>.png` | §6 | `data-testid="compartir"` | §10.5 |
| **RF-08** | Persistencia `localStorage['sin-conexion:record']` validada con `/^\d+$/` | §7 | `data-testid="record"` tras recarga | §10.4 |
| **RV-01** | Tema "Invernadero de día" (`TEMA.md`), margen ≤ 4 u sobre cajas AABB, contraste ≥ 4,5:1 y `DISENO.md` | §5.3 + `TEMA.md` | `DISENO.md` en español con ≥ 3 hex `#RRGGBB` | §10.6 |
| **RNF-02** | Cero red en ejecución, un solo JS y un solo CSS, compatible con HTML único en `file://` | §1 | Bloqueo de red fuera del origen local | §10.6, §10.7 |
