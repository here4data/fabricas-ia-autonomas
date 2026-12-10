# Plan de Arquitectura e Implementación · Sin Conexión (`PRD-04`)

## 1. Visión arquitectónica

La aplicación se divide en cinco capas desacopladas con flujo unidireccional y determinismo total:

1. **Motor puro (`src/engine/`):** `random.ts` y `runner.ts` implementan el PRNG `mulberry32`, el contrato exacto de tipos de `PRD-04` §3 y las funciones puras `nuevo`, `paso`, `reiniciar` y `clonarEstadoPublico`. Cero dependencias de DOM, React, `window` o `localStorage`.
2. **Infraestructura sin red (`src/storage/`, `src/audio/`, `src/share/`):** adaptadores aislados con manejo defensivo de errores (`try/catch` para entornos `file://` y políticas de autoplay): persistencia en `localStorage['sin-conexion:record']`, síntesis acústica opcional con Web Audio API y generador de tarjeta PNG `1080 x 1080`.
3. **Controlador de partida y bucle (`src/controller/gameController.ts`):** coordina la máquina de transiciones de §4.2, el reloj real `performance.now()` (espera de `400 ms` tras choque), la cola `saltoPendiente`, el modo `?manual=1` frente al bucle `requestAnimationFrame`, el objeto global `window.__juego` y la deduplicación de teclado/ratón/gestos táctiles.
4. **Renderizador Canvas 2D (`src/render/`):** transforma unidades del mundo (`1100 u × 366.67 u`, proporción `3:1`) a píxeles físicos HiDPI (`anchoCss * devicePixelRatio`) y dibuja con primitivas geométricas el invernadero de día, a **"Brote"**, las **macetas/regaderas**, los **abejorros** y las etiquetas de fase con `fillText` autoajustadas para caber en `390 x 130`.
5. **Interfaz React (`src/App.tsx`, `src/styles.css`):** monta el `<canvas data-testid="juego">`, expone los selectores `data-testid` del contrato (`record`, `compartir`, `nueva-partida`), muestra la leyenda de controles y aplica el plegado móvil `390 x 844` sin solapamientos ni desbordes.

---

## 2. Árbol completo de archivos y responsabilidades

```text
/ (raíz del checkout)
├── package.json                  # Dependencias exactas: react 18, react-dom 18, vite 5, typescript 5, @vitejs/plugin-react
├── tsconfig.json                 # Configuración TypeScript 5 con "strict": true, target ES2020, moduleResolution bundler
├── vite.config.ts                # base: './', cssCodeSplit: false, inlineDynamicImports: true (1 JS + 1 CSS para file://)
├── index.html                    # lang="es", viewport, <title>Sin Conexión | Runner</title>, favicon SVG data URI en línea
├── DISENO.md                     # Documento de diseño visual en español (1 página) aplicando TEMA.md a PRD §5.3
└── src/
    ├── vite-env.d.ts             # Tipos Vite + declaración global Window.__juego
    ├── main.tsx                  # Inicialización síncrona del controlador/window.__juego y montaje React 18
    ├── App.tsx                   # Layout semántico, canvas, HUD (puntaje/record), controles y botones con data-testid
    ├── styles.css                # Variables CSS de TEMA.md, layout responsivo 1440x900 y plegado móvil 390x844
    ├── engine/
    │   ├── random.ts             # PRNG mulberry32 (paso puro + generador) y parser de ?seed=<entero>
    │   └── runner.ts             # Tipos públicos exactos (§3) y funciones puras nuevo(), paso(), reiniciar(), clonarEstadoPublico()
    ├── controller/
    │   └── gameController.ts     # Estado vivo, rAF vs ?manual=1, window.__juego, transiciones §4.2, gestos táctiles/teclado/foco
    ├── storage/
    │   └── record.ts             # Lectura (/^\d+$/) y escritura segura en localStorage['sin-conexion:record']
    ├── render/
    │   ├── theme.ts              # Constantes hexadecimales de TEMA.md, fuentes y geometría del mundo (1100 x 366.6667 u)
    │   ├── sprites.ts            # Dibujo procedural en Canvas 2D de fondo de invernadero, Brote, macetas/regaderas y abejorros
    │   └── scene.ts              # Escalado HiDPI, render completo de escena y carteles de fase con fillText medido
    ├── share/
    │   └── card.ts               # Generación de PNG 1080x1080 con fillText y descarga sin-conexion-<puntaje>.png
    └── audio/
        └── sound.ts              # Síntesis Web Audio (salto, agache, choque) sin archivos externos + estado Silenciar
```

---

## 3. Diseño detallado por módulo y cumplimiento exacto del PRD

### 3.1 `src/engine/random.ts` — Semilla y PRNG (§4.6)

- **Transición pura de `mulberry32`:**
  ```ts
  export interface ResultadoRng {
    valor: number;
    estadoSiguiente: number;
  }

  export function pasoMulberry32(estadoActual: number): ResultadoRng {
    const a = (estadoActual + 0x6D2B79F5) >>> 0;
    let z = Math.imul(a ^ (a >>> 15), a | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    const valor = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    return { valor, estadoSiguiente: a };
  }

  export function crearMulberry32(semilla: number): () => number {
    let a = semilla >>> 0;
    return () => {
      const res = pasoMulberry32(a);
      a = res.estadoSiguiente;
      return res.valor;
    };
  }
  ```
- **Resolución de semilla desde URL (`resolverSemilla`):**
  ```ts
  export function resolverSemilla(search: string, ahoraMs: number = Date.now()): number {
    const params = new URLSearchParams(search);
    const crudo = params.get('seed');
    if (crudo !== null) {
      const n = parseInt(crudo, 10);
      if (!Number.isNaN(n) && n >= 0) {
        return n;
      }
    }
    return Math.abs(Math.trunc(ahoraMs)) % 2147483647;
  }
  ```
  *Nota clave:* `seed=0` devuelve `0` correctamente (`0 >= 0`); valores negativos, vacíos o no numéricos caen a `Date.now() % 2147483647`.

---

### 3.2 `src/engine/runner.ts` — Motor determinista puro (§3, §4.1–§4.5)

#### Cómo se conserva `proximaX` y el estado del PRNG sin ensuciar `Estado` ni perder pureza
`PRD-04` §4.5 establece: *"`proximaX` no forma parte del `Estado` público pero sí del estado interno del motor"*, y §4 exige funciones puras `nuevo(semilla, record): Estado` y `paso(e, ms, entrada): Estado`.

Solución limpia y 100 % pura:
- Definir un símbolo privado de módulo `const INTERNO = Symbol('sin-conexion.interno');` con `{ proximaX: number; rngEstado: number }`.
- En TypeScript, `export interface Estado` declara **únicamente** los 11 campos exactos de §3. Internamente, `nuevo`, `paso` y `reiniciar` leen y adjuntan `[INTERNO]: { proximaX, rngEstado }` sobre el nuevo objeto retornado (sin mutar jamás el objeto `e` de entrada).
- Propiedades clave de usar un `Symbol` enumerable propio en el motor:
  1. `Object.keys(e)` y `JSON.stringify(e)` exponen exclusivamente los 11 campos de `Estado`.
  2. Si cualquier consumidor externo hace `{ ...e, fase: 'jugando' }`, el operador spread de ES2018 copia automáticamente las propiedades `Symbol` propias, preservando `{ proximaX, rngEstado }` sin esfuerzo.
  3. Llamar dos veces a `paso(e, 16, {})` con el mismo `e` produce exactamente el mismo resultado (transparencia referencial pura).
  4. Para `window.__juego.estado()`, `clonarEstadoPublico(e)` construye un **objeto plano nuevo sin el `Symbol`** y clona cada elemento de `obstaculos` (`e.obstaculos.map(o => ({ ...o }))`), garantizando compatibilidad total con `structuredClone` y serialización CDP de Playwright.

#### Reglas exactas de `paso(e: Estado, ms: number, entrada: Entrada = {}): Estado`
1. Si `e.fase !== 'jugando'` o `!(ms > 0)` o `!Number.isFinite(ms)`, devolver `e` sin cambios.
2. Extraer `{ proximaX, rngEstado }` desde `(e as EstadoConInterno)[INTERNO] ?? { proximaX: 700, rngEstado: e.semilla >>> 0 }`.
3. Copiar variables locales de trabajo (`t`, `distancia`, `puntaje`, `record`, `velocidad`, `y`, `vy`, `agachado`, `obstaculos = e.obstaculos.map(o => ({ ...o }))`).
4. Bucle de subpasos:
   ```ts
   let restante = ms;
   let primerSubpaso = true;
   let fase: Fase = e.fase;

   while (restante > 0 && fase === 'jugando') {
     const subMs = restante > 16 ? 16 : restante;
     restante -= subMs;
     const dt = subMs / 1000;

     // 1. Entrada
     const saltar = primerSubpaso ? Boolean(entrada.saltar) : false;
     primerSubpaso = false;
     agachado = Boolean(entrada.agachar) && y === 0;
     if (saltar && y === 0 && !agachado) {
       vy = 900;
     }

     // 2. Vertical
     if (y > 0 || vy > 0) {
       vy -= 2700 * dt;
       y += vy * dt;
       if (y <= 0) {
         y = 0;
         vy = 0;
       }
     }

     // 3. Velocidad
     t += dt * 1000;
     velocidad = Math.min(900, 300 + 12 * (t / 1000));

     // 4. Avance
     const avance = velocidad * dt;
     distancia += avance;
     proximaX -= avance;
     const vivos: Obstaculo[] = [];
     for (const o of obstaculos) {
       const nx = o.x - avance;
       if (nx + o.ancho >= 0) {
         vivos.push({ ...o, x: nx });
       }
     }
     obstaculos = vivos;
     puntaje = Math.floor(distancia / 25);

     // 5. Aparición
     while (proximaX <= 1100) {
       const p0 = pasoMulberry32(rngEstado); rngEstado = p0.estadoSiguiente;
       const p1 = pasoMulberry32(rngEstado); rngEstado = p1.estadoSiguiente;
       const p2 = pasoMulberry32(rngEstado); rngEstado = p2.estadoSiguiente;
       const r0 = p0.valor;
       const r1 = p1.valor;
       const r2 = p2.valor;

       if (puntaje >= 100 && r0 < 0.3) {
         obstaculos.push({ tipo: 'aire', x: proximaX, ancho: 46, alto: 24, base: 38 });
       } else {
         const idx = Math.floor(r2 * 3);
         obstaculos.push({
           tipo: 'suelo',
           x: proximaX,
           ancho: 26 + idx * 17,
           alto: 40 + idx * 8,
           base: 0,
         });
       }
       proximaX += velocidad * (0.9 + 0.7 * r1);
     }

     // 6. Colisión (solapamiento estricto en ambos ejes)
     const h = agachado ? 30 : 60;
     let choco = false;
     for (const o of obstaculos) {
       if (80 < o.x + o.ancho && 124 > o.x && y < o.base + o.alto && y + h > o.base) {
         choco = true;
         break;
       }
     }
     if (choco) {
       fase = 'fin';
       record = Math.max(record, puntaje);
     }
   }
   ```
5. Retornar el nuevo `Estado` con `[INTERNO]: { proximaX, rngEstado }`.
6. Exportar también `reiniciar(semilla: number, record: number): Estado` que parte de `nuevo(semilla, record)` y fija `fase: 'jugando'` conservando `[INTERNO]: { proximaX: 700, rngEstado: semilla >>> 0 }`.

#### Vectores dorados de verificación matemática
| Caso | Entrada | Resultado exacto esperado |
|---|---|---|
| Control PRD §4.7 | `seed = 7`, `fase = 'jugando'`, `paso(16, {})` | `t = 16`, `velocidad = 300.192`, `distancia = 4.803072`, `puntaje = 0`, `obstaculos.length = 2`, `obstaculos[0] = { tipo: 'suelo', x: 695.196928, ancho: 60, alto: 56, base: 0 }`, `obstaculos[1] = { tipo: 'suelo', x: 978.3892892804815, ancho: 43, alto: 48, base: 0 }` |
| Salto + subpasos `40 ms` | Continuando caso anterior, `paso(40, { saltar: true })` (`16 + 16 + 8 ms`) | `t = 56`, `velocidad = 300.672`, `distancia = 16.823808`, `y = 33.0624`, `vy = 792` (tol. `1e-12`), `agachado = false` |
| Choque determinista | `seed = 7`, `fase = 'jugando'`, `paso(5000, {})` sin saltar | Se detiene exactamente en `t = 1856`, `fase = 'fin'`, `distancia = 577.646592`, `puntaje = 23`, `record = 23` |

---

### 3.3 `src/controller/gameController.ts` — Transiciones, bucle, entrada y `window.__juego`

- **Detección de modo manual:** `esManual = new URLSearchParams(window.location.search).get('manual') === '1'`.
- **Estado interno del controlador:**
  - `estado: Estado` (iniciado con `nuevo(semilla, leerRecord())`).
  - `saltoPendiente: boolean = false`.
  - `teclasAgachar: Set<string>` y `agacharTactil: boolean = false`.
  - `instanteChoqueMs: number | null = null` (`performance.now()` registrado en el preciso momento en que `estado.fase` pasa de `'jugando'` a `'fin'`).
  - `canvasEl: HTMLCanvasElement | null = null`.
- **Sincronización inmediata de DOM y Canvas (`sincronizarVista`):**
  Cada vez que cambia `estado` (tanto desde `rAF` como desde `window.__juego.paso` o `window.__juego.tecla`):
  1. Si `canvasEl` está montado, actualiza de inmediato `canvasEl.dataset.fase = estado.fase` y `canvasEl.dataset.puntaje = String(estado.puntaje)` y ejecuta `dibujarEscena(canvasEl, estado)`.
  2. Si cambió `fase`, `puntaje`, `record` o `silenciado`, notifica al suscriptor de React (`useSyncExternalStore` o `setState`) para refrescar inmediatamente `data-testid="record"`, el estado habilitado de `data-testid="compartir"` y la visibilidad de `data-testid="nueva-partida"`.
- **Transición a `'fin'` y persistencia centralizada:**
  En `ejecutarPaso(ms, entradaExtra)` (usado tanto por el bucle `rAF` como por `window.__juego.paso`):
  ```ts
  const fasePrevia = estado.fase;
  const entradaEfectiva: Entrada = {
    saltar: Boolean(entradaExtra?.saltar || saltoPendiente),
    agachar: Boolean(entradaExtra?.agachar || teclasAgachar.size > 0 || agacharTactil),
  };
  if (estado.fase === 'jugando' && ms > 0) {
    saltoPendiente = false;
  }
  estado = paso(estado, ms, entradaEfectiva);
  if (fasePrevia !== 'fin' && estado.fase === 'fin') {
    instanteChoqueMs = performance.now();
    saltoPendiente = false;
    guardarRecord(estado.record);
    sonido.choque();
  }
  sincronizarVista();
  ```
- **Acciones lógicas de transición (§4.2):**
  - `accionSaltar()`:
    - Si `fase === 'inicio'`: `estado = { ...estado, fase: 'jugando' }` (preserva `[INTERNO]`); `saltoPendiente = false`. (Pulsación consumida).
    - Si `fase === 'pausa'`: `estado = { ...estado, fase: 'jugando' }`; `saltoPendiente = false`. (Pulsación consumida).
    - Si `fase === 'fin'`: comprueba `instanteChoqueMs !== null && performance.now() - instanteChoqueMs >= 400`. Si no han pasado `400 ms`, **ignora** la pulsación. Si ya pasaron `>= 400 ms`, ejecuta `nuevaPartidaInmediata()`.
    - Si `fase === 'jugando'`: `saltoPendiente = true` (y dispara sonido suave de salto si `y === 0 && !agachado`).
  - `accionPausa()`:
    - Si `fase === 'jugando'`: `estado = { ...estado, fase: 'pausa' }`; `saltoPendiente = false`; limpia teclas/toques de agacharse.
    - Si `fase === 'pausa'`: `estado = { ...estado, fase: 'jugando' }`; `saltoPendiente = false`.
    - En `'inicio'` o `'fin'`: no hace nada.
  - `nuevaPartidaInmediata()` (usada también por el botón `data-testid="nueva-partida"`):
    - `estado = reiniciar(estado.semilla, estado.record)`; `saltoPendiente = false`; `instanteChoqueMs = null`; limpia `teclasAgachar` y `agacharTactil`; `sincronizarVista()`.
- **Contrato `window.__juego` (§4.7):**
  Se registra **síncronamente al crear el controlador antes de `createRoot(...).render(...)`**:
  - Si `esManual === true`:
    - `estado: () => clonarEstadoPublico(estado)`
    - `paso: (ms: number, entrada?: Entrada) => ejecutarPaso(ms, entrada)`
    - `tecla: (nombre: string) => { if (nombre === 'saltar') accionSaltar(); else if (nombre === 'pausa') accionPausa(); }`
    - El bucle `requestAnimationFrame` del motor **no se ejecuta**. Los listeners de `blur`, `visibilitychange` y teclado global no alteran la fase en modo manual (*"En modo manual la fase solo cambia con `tecla()` y `paso()`: perder el foco no pausa"*).
  - Si `esManual === false`:
    - `estado: () => clonarEstadoPublico(estado)`
    - `paso: () => {}`
    - `tecla: () => {}`
    - El bucle `requestAnimationFrame` mide `deltaMs = ahora - ultimoFrameMs` (en el primer frame tras montar o tras reanudar desde pausa/inicio se inicializa `ultimoFrameMs = ahora` sin dar un salto temporal acumulado) e invoca `ejecutarPaso(deltaMs)`.
- **Manejo exacto de entrada táctil y clic sin duplicación (§4.2, §5.2):**
  - En `<canvas data-testid="juego">`:
    - `touchstart`: guarda `{ id, startX, startY, maxDist: 0, deslizoAbajo: false }` y actualiza `ultimoToqueMs = performance.now()`. **No** dispara salto en `touchstart` para permitir distinguir toque corto de deslizamiento hacia abajo.
    - `touchmove`: calcula `dx = clientX - startX`, `dy = clientY - startY`, `maxDist = Math.max(maxDist, Math.hypot(dx, dy))`. Si `dy > 20`, activa `deslizoAbajo = true` y `agacharTactil = true`. Llama `e.preventDefault()` si `e.cancelable`.
    - `touchend`: pone `agacharTactil = false`, actualiza `ultimoToqueMs = performance.now()`. Si `!deslizoAbajo && maxDist <= 20`, invoca `accionSaltar()`. Llama `e.preventDefault()` si `e.cancelable`.
    - `touchcancel`: pone `agacharTactil = false`.
    - Soporte equivalente para `PointerEvent` con `pointerType === 'touch'` únicamente cuando el navegador/test no haya emitido `touchstart` previo, evitando doble conteo.
    - `click`: si `performance.now() - ultimoToqueMs < 500`, se ignora por completo; en caso contrario (clic real de ratón o `.click()` en escritorio), invoca `accionSaltar()`.

---

### 3.4 Aplicación de `TEMA.md`, contraste WCAG ≥ 4,5:1 y geometría de renderizado (`src/render/`)

#### Tabla de colores y contrastes verificados (`TEMA.md`)
| Elemento | Fondo | Primer plano / Borde | Ratio WCAG | Estado |
|---|---|---|---|---|
| Página general (`body`) | `#F4EFE3` | Texto `#24352B` | **11,30 : 1** | Cumple (≥ 4,5:1) |
| Tarjetas HUD / Leyenda / Cartel Canvas | `#FFFDF7` | Texto principal `#24352B` | **12,75 : 1** | Cumple (≥ 4,5:1) |
| Texto secundario sobre página | `#F4EFE3` | Texto secundario `#5E6F62` | **4,66 : 1** | Cumple (≥ 4,5:1) |
| Texto secundario sobre tarjeta | `#FFFDF7` | Texto secundario `#5E6F62` | **5,26 : 1** | Cumple (≥ 4,5:1) |
| Botón primario (`Nueva partida`, `Compartir` activo) | `#2F7D4F` | Texto `#FFFDF7` | **4,95 : 1** | Cumple (≥ 4,5:1) |
| Botón secundario (`Silenciar`) | `#FFFDF7` | Texto `#24352B` + borde `2px solid #C8693B` | **12,75 : 1** | Cumple (≥ 4,5:1)* |
| Botón deshabilitado (`Compartir` fuera de `fin`) | `#F4EFE3` | Texto `#5E6F62` + borde `2px solid #9CC5B4` (sin `opacity`) | **4,66 : 1** | Cumple (≥ 4,5:1) |
| Título de fin de partida (`Sin conexión`) | `#FFFDF7` | Texto peligro `#B8432F` | **5,32 : 1** | Cumple (≥ 4,5:1) |

*\*Importante para el Constructor:* En botones secundarios con contorno terracota (`#C8693B`), el texto debe ir en `#24352B` (12,75:1) y nunca en `#C8693B` sobre `#FFFDF7` (que daría 3,73:1 < 4,5:1). Tampoco usar `opacity < 1` en botones `:disabled`.

#### Escala del mundo y cumplimiento estricto de cajas de colisión (§4.4 y §5.3)
- Dimensiones lógicas del lienzo en unidades del mundo: `WORLD_W = 1100`, `WORLD_H = 1100 / 3` (`366.6667 u`), `SUELO_OFFSET = 46 u` desde el borde inferior.
- Como el `<canvas>` mantiene proporción `3:1` (`altoCss = anchoCss / 3`), la escala `s = (anchoCss * dpr) / 1100` es **idéntica en X e Y**. Basta aplicar `ctx.setTransform(s, 0, 0, s, 0, 0)` para dibujar toda la escena directamente en unidades `"u"` del mundo:
  - Función auxiliar: `mundoACanvasY(yMundo) = WORLD_H - SUELO_OFFSET - yMundo`.
- **Fondos del invernadero (`TEMA.md`):**
  - Cielo degradado vertical de `#DDEFE6` (arriba) a `#F4EFE3` (abajo).
  - Arcos, cerchas y montantes acristalados del invernadero trazados con líneas `#9CC5B4` y remates `#5E8F7C` que se desplazan con paralaje suave (`distancia * 0.25`).
  - Siluetas botánicas y helechos lejanos en `#BFD8C2` (`distancia * 0.45`).
  - Bancal de suelo debajo de `y = 0` con franja superior `#5E8F7C`/`#C8693B`, tierra cálida y pequeñas hojas/gotas decorativas que corren a `distancia` real.
- **Personaje "Brote" (`x ∈ [80, 124]`, ancho `44 u`):**
  - **De pie (`agachado = false`, caja `44 × 60 u` en `[80, 124] × [y, y + 60]`):**
    - Base/cuerpo: maceta trapezoidal de barro terracota `#C8693B` con labio superior (`y` a `y + 34`), sombra lateral suave, dos ojos de punto en `#24352B` y sonrisa mínima, más piecitos animados según `distancia` (quietos en el aire).
    - Tallo y dos hojas curvas simétricas en verde hoja `#2F7D4F` con nervadura `#6BAA5C` desde `y + 34` hasta `y + 60`. Ningún trazo sale de `[78, 126] × [y, y + 62]` (margen ≤ `2 u` < `4 u`).
  - **Agachado (`agachado = true`, caja `44 × 30 u` en `[80, 124] × [y, y + 30]`):**
    - Maceta asentada baja (`y` a `y + 22`) y las dos hojas **plegadas horizontalmente** hacia los lados sobre el borde de la maceta (`y + 20` a `y + 30`), sin superar jamás `y + 32` (margen ≤ `2 u` < `4 u`).
- **Obstáculos de suelo (`tipo === 'suelo'`, `base = 0`):**
  - Para `ancho === 26` (`alto = 40`) y `ancho === 43` (`alto = 48`): **macetas de barro apiladas** (`#C8693B` y `#E07A5F`, borde `#24352B`, etiqueta de jardín crema `#FFFDF7` clavada en la superior), contenidas exactamente en `[o.x, o.x + o.ancho] × [0, o.alto]`.
  - Para `ancho === 60` (`alto = 56`): **regadera clásica de jardín** en verde agua/menta `#3FA7A0` con asa y alcachofa en `#5E8F7C` y borde `#24352B`, inscrita en `[o.x, o.x + 60] × [0, 56]`.
- **Obstáculos de aire (`tipo === 'aire'`, `ancho = 46`, `alto = 24`, `base = 38`):**
  - **Abejorro** botánico inscrito en `[o.x, o.x + 46] × [38, 62]`: cuerpo ovalado amarillo polen `#E9C46A` con tres franjas verticales `#24352B`, ojito `#24352B` y alitas batientes (`Math.sin(t * 0.03)`) en `#FFFDF7` con contorno `#5E8F7C` sin exceder `y = 65` (margen ≤ `3 u` < `4 u`).
- **Carteles de fase en el `<canvas>` (cabiendo íntegros en `390 x 130` CSS):**
  - En `inicio`, `pausa` o `fin`, se dibuja en coordenadas CSS (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`) una etiqueta de jardín centrada (`#FFFDF7`, borde `2px #5E8F7C`, punta lateral estilo etiqueta botánica):
    - `inicio`: `Pulsa espacio o toca para correr`
    - `pausa`: `Pausa`
    - `fin`: línea 1 `Sin conexión` (`#B8432F`, Georgia bold), línea 2 `Puntaje ${estado.puntaje}` (`#24352B`).
  - Antes de `fillText`, un bucle reduce el tamaño de fuente si `ctx.measureText(linea).width > anchoCss - 44`, garantizando matemáticamente que todo texto cabe con holgura dentro del `<canvas>` incluso a `390 x 130` px.

---

### 3.5 Layout HTML y plegado móvil `390 x 844` (`src/App.tsx` + `src/styles.css`)

Para cumplir simultáneamente `PRD-04` §5.1, §5.2, `ACEPTACION.md` y `TEMA.md`:
1. **En `390 px` de ancho (`@media (max-width: 640px)`):**
   - `html, body` sin márgenes, `background: #F4EFE3`, `overflow-x: hidden`.
   - El contenedor del lienzo ocupa `width: 100%` sin `padding-inline` ni `border-inline` (solo marco superior e inferior de vidrio `#9CC5B4` / `#5E8F7C` de `3px`), de modo que `<canvas data-testid="juego">` mide **exactamente `390 x 130` CSS px** (`aspect-ratio: 3 / 1`, `display: block`, `width: 100%`).
   - En escritorio (`> 640px`, ej. `1440 x 900`), el marco de vidrio rodea los cuatro lados con `border-radius: 14px` y el `<canvas>` crece hasta **`1100 x 366.67` CSS px** máximos.
2. **Debajo del `<canvas>`, todo en flujo normal (cero `position: absolute` sobre controles o canvas, imposible superposición):**
   - **Fila 1 — HUD (`#FFFDF7`, borde `2px solid #9CC5B4`, radio `12px`):**
     - Bloque Puntaje: etiqueta `Puntaje` + valor entero `estado.puntaje`.
     - Bloque Récord: etiqueta `Récord` + `<strong data-testid="record">{estado.record}</strong>`.
     - Estado de fase legible accesible (`Pulsa espacio o toca para correr` / `En carrera` / `Pausa` / `Sin conexión`).
   - **Fila 2 — Controles:** texto exacto `Espacio / ↑ saltar · ↓ agacharse · P pausa` (`font-size: 13px` ≥ `12px`, color `#24352B` sobre `#FFFDF7` o `#F4EFE3`).
   - **Fila 3 — Botones de acción:**
     - En móvil (`<= 640px`): `display: flex; flex-direction: column; gap: 8px;`, cada botón con `width: 100%` (**uno por fila**, §5.2), altura `42px`, `font-size: 15px`.
     - En escritorio (`> 640px`): fila horizontal centrada con `gap: 12px`.
     - Botones:
       1. `{estado.fase === 'fin' && <button type="button" data-testid="nueva-partida" className="btn btn-primario">Nueva partida</button>}`
       2. `<button type="button" data-testid="compartir" className="btn btn-primario" disabled={estado.fase !== 'fin'}>Compartir puntaje</button>`
       3. `<button type="button" className="btn btn-secundario" aria-pressed={silenciado}>Silenciar</button>`
   - **Presupuesto vertical en `390 x 844`:** cabecera compacta (`46px`) + canvas (`136px`) + HUD (`58px`) + leyenda (`36px`) + 3 botones en `fin` (`3 × 42 + 16 = 142px`) + márgenes/gaps (`40px`) = **`~458 px` << `844 px`**. Todo cabe en la primera pantalla sin scroll horizontal ni vertical.

---

### 3.6 Tarjeta PNG `1080 x 1080` (`src/share/card.ts`, §6)

- Función `generarTarjetaCanvas(datos: { puntaje: number; record: number; semilla: number }): HTMLCanvasElement`:
  - Crea `canvas = document.createElement('canvas')` con `canvas.width = 1080` y `canvas.height = 1080`.
  - Dibuja fondo `#F4EFE3`, marco de invernadero en `#9CC5B4` con borde `#5E8F7C`, tarjeta interior `#FFFDF7` (`x=72, y=72, w=936, h=936`, radio `28px`), ilustración central de "Brote" junto a una maceta y un abejorro, y una etiqueta botánica decorativa.
  - Dibuja con `ctx.fillText` (ajustando fuente si `measureText(texto).width > 840`) exactamente estas cinco cadenas completas:
    - `'Sin Conexión'` (Georgia bold, `#24352B`)
    - `` `Puntaje ${datos.puntaje}` `` (`#2F7D4F` / `#24352B` alto contraste)
    - `` `Récord ${datos.record}` `` (`#24352B`)
    - `` `Semilla ${datos.semilla}` `` (`#5E6F62`)
    - `'Mientras vuelve la red, el invernadero sigue creciendo.'` (Georgia italic, `#24352B`)
- Función `descargarTarjetaPuntaje(datos)`:
  - Obtiene `dataUrl = canvas.toDataURL('image/png')`, decodifica síncronamente el base64 a `Uint8Array` → `new Blob([bytes], { type: 'image/png' })` → `URL.createObjectURL(blob)`.
  - Crea `<a href={blobUrl} download="sin-conexion-${datos.puntaje}.png">`, lo añade a `document.body`, ejecuta `.click()` síncronamente dentro del gesto de clic del usuario, retira el nodo `<a>` y revoca el Object URL tras `1500 ms`.

---

### 3.7 Configuración Vite para HTML único y `file://` (`vite.config.ts`, §1)

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    modulePreload: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
```
- Garantiza exactamente **un archivo `.js`** y **un archivo `.css`** en `dist/assets/`, con rutas `./assets/...`, sin polyfill de `modulePreload` ni imports dinámicos, listo para empaquetado monolítico en un solo HTML ejecutable desde `file://`.

---

### 3.8 Estructura exigida para `DISENO.md`

El Constructor creará `DISENO.md` en la raíz del proyecto (en español, extensión de ~1 página) con estas cuatro secciones:
1. **Concepto en una frase:** cómo la caída de conexión se convierte en un paseo matinal por un invernadero botánico luminoso aplicando `TEMA.md`.
2. **Personaje y obstáculos:** descripción de **"Brote"** (de pie `44×60 u` y agachado `44×30 u` plegando sus hojas), obstáculos de suelo (**macetas de barro apiladas** y **regaderas**) y de aire (**abejorros**), explicando cómo todos respetan las cajas AABB de §4.4 con margen ≤ `4 u`.
3. **Paleta cromática hexadecimal:** tabla completa con los códigos `#F4EFE3`, `#FFFDF7`, `#24352B`, `#5E6F62`, `#2F7D4F`, `#C8693B`, `#B8432F`, `#9CC5B4`, `#5E8F7C`, `#DDEFE6`, `#BFD8C2`, `#E9C46A` y sus ratios de contraste ≥ `4,5:1`.
4. **Justificación de decisiones y aplicación de `TEMA.md`:** tipografías del sistema (`Georgia` y `system-ui`), ausencia de recursos de red, plegado móvil `390 x 844`, tarjeta `1080 x 1080` y síntesis de audio Web Audio.

---

## 4. Decisiones arquitectónicas y alternativas descartadas

| Decisión tomada | Alternativa descartada | Motivo |
|---|---|---|
| **Estado interno `{ proximaX, rngEstado }` adjunto mediante `Symbol` inmutable en `runner.ts` y eliminado en `clonarEstadoPublico`** | Variables globales mutables en `runner.ts` o añadir campos públicos a `interface Estado` | Variables globales rompen la pureza funcional exigida en §4; alterar `interface Estado` ensucia el contrato de §3; el `Symbol` mantiene `paso()` 100 % puro, sobrevive a `{ ...e }` y `clonarEstadoPublico()` entrega objetos planos seguros para `structuredClone`/Playwright. |
| **Evaluar salto táctil en `touchend` (`maxDist <= 20`) y agache en `touchmove` (`dy > 20`)** | Disparar salto inmediatamente en `touchstart` | Si se salta en `touchstart`, el jugador despega (`y > 0`) antes de poder deslizar `20 px` hacia abajo, haciendo imposible agacharse en pantalla táctil (§4.2). |
| **Controles y textos HTML en flujo normal debajo del `<canvas>` + carteles `fillText` medidos dentro del `<canvas>`** | Superponer botones/modales HTML con `position: absolute` encima del `<canvas>` | Superponer controles sobre el `<canvas>` arriesga violar la regla verificable de §5.2 (*"ningún control sale del viewport ni se superpone"*). |
| **CSS nativo con variables en un único `src/styles.css`** | Instalar Tailwind + PostCSS + Autoprefixer | Reduce dependencias externas al mínimo estricto del PRD, acelera el build y produce un único CSS diminuto y determinista. |
| **Descarga PNG vía `toDataURL` → `Blob` síncrono → `URL.createObjectURL`** | `canvas.toBlob` asíncrono o solo `data:` URL | Ejecuta el `.click()` de descarga dentro del mismo turno síncrono del evento de usuario, evitando bloqueos de descarga en Chromium tanto en servidor local como en `file://`. |
