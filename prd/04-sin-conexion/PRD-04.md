# PRD 04 FINAL: "Sin Conexión" — runner infinito para cuando se cae internet (v1.0 - Production Locked)

## 1. Resumen ejecutivo y arquitectura
- **Qué es:** un juego de carrera infinita de un solo botón, pensado para jugarse sin conexión: un personaje corre
  solo, el jugador salta o se agacha para esquivar obstáculos, la velocidad sube y el puntaje se comparte como imagen.
- **Lo que se mide en esta fase:** la mecánica está fijada al detalle (§4) y es igual para todas las fábricas; **el
  aspecto es libre** (§5.3). Así se puede comparar qué propone cada fábrica, y cada modelo, cuando tiene libertad.
- **Stack fijo:** Vite 5 + React 18 + TypeScript 5 (`strict: true`). El juego se dibuja en un `<canvas>` 2D nativo.
  Sin motores de juego ni librerías de física o de dibujo. CSS libre (Tailwind permitido).
- **Sin red en ejecución. Entrega como HTML único:** el build debe poder empaquetarse en un solo archivo HTML que
  funcione abierto desde `file://`: un solo bundle JS y un CSS, sin chunks por import dinámico, sin fuentes ni
  imágenes externas (los recursos propios van embebidos o dibujados con código). El orquestador hace ese empaquetado
  sobre `dist/` y lo verifica; no hace falta ningún plugin de empaquetado. Audio opcional, solo generado con Web Audio
  (sin archivos).

## 2. Estructura mínima
```
src/main.tsx · src/App.tsx
src/engine/runner.ts      # motor puro de §4 (sin DOM ni React)
src/engine/random.ts      # PRNG mulberry32 de §4.6
src/render/               # dibujo del canvas (libre)
src/share/card.ts         # tarjeta PNG de §6
DISENO.md                 # decisiones visuales de §5.3
```

## 3. Contratos de datos (`src/engine/runner.ts`)
```ts
export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo { tipo: TipoObstaculo; x: number; ancho: number; alto: number; base: number }
export interface Estado {
  fase: Fase; semilla: number; t: number;            // ms jugados (no cuenta pausa ni inicio)
  distancia: number; puntaje: number; record: number; velocidad: number;
  y: number; vy: number; agachado: boolean;          // y = altura de los pies sobre el suelo (0 = en el suelo)
  obstaculos: Obstaculo[];                           // ordenados por x, solo los que no salieron por la izquierda
}
export interface Entrada { saltar?: boolean; agachar?: boolean }
```
Unidades del mundo ("u"): el suelo es `y = 0`; el eje x avanza a la derecha. El jugador está fijo en `x = 80` y el
mundo se mueve hacia él. La escala de dibujo es libre; estas unidades son la verdad del juego.

## 4. Motor determinista (funciones puras)
### 4.1 Paso: `paso(e: Estado, ms: number, entrada: Entrada): Estado`
Avanza el estado `ms` milisegundos. El bucle de la app llama a `paso` con el delta real de cada
`requestAnimationFrame`, partido en subpasos de **como máximo 16 ms** (un delta de 40 ms son pasos de 16, 16 y 8).
Dentro de cada subpaso de duración `dt` (en segundos), y solo si `fase === 'jugando'`, en este orden:
1. **Entrada.** `agachado = !!entrada.agachar && y === 0`. Si `entrada.saltar` y `y === 0` y no `agachado`:
   `vy = 900`. (Saltar en el aire no hace nada.) `entrada.saltar` se aplica solo en el **primer** subpaso de la
   llamada; `entrada.agachar`, en todos. En el bucle real, una pulsación de salto se guarda y se entrega en el
   siguiente `paso`; agacharse vale mientras la tecla o el dedo sigan abajo.
2. **Vertical.** Si `y > 0 || vy > 0`: `vy -= 2700 * dt`; `y += vy * dt`; si `y <= 0`: `y = 0`, `vy = 0`.
3. **Velocidad.** `t += dt * 1000`; `velocidad = Math.min(900, 300 + 12 * (t / 1000))` (u/s).
4. **Avance** (con la `velocidad` recién calculada). `distancia += velocidad * dt`; cada obstáculo y `proximaX`
   (§4.5) hacen `x -= velocidad * dt`; se descartan los obstáculos con `x + ancho < 0`.
   `puntaje = Math.floor(distancia / 25)`.
5. **Aparición** (§4.5).
6. **Colisión** (§4.4). Si hay choque: `fase = 'fin'`, `record = Math.max(record, puntaje)` y el estado deja de
   avanzar.
Con `fase` distinta de `jugando`, `paso` devuelve el estado sin cambios.

### 4.2 Transiciones
- `inicio` → `jugando`: con saltar (Espacio, Flecha arriba, `W`, clic o toque). **Toda pulsación que provoca una
  transición de fase se consume**: no salta ni queda guardada para el siguiente `paso` (vale para `inicio`, `pausa`
  y `fin`).
- `jugando` → `pausa`: tecla `P` o `Escape`, o cuando la ventana pierde el foco o la pestaña se oculta.
- `pausa` → `jugando`: tecla `P`, `Escape`, Espacio, Flecha arriba, `W`, clic o toque.
- `fin` → `jugando` (nueva partida): Espacio, Flecha arriba, `W`, clic o toque, **después de 400 ms de reloj real**
  (`performance.now()`) desde el choque; antes, se ignoran. El botón `Nueva partida` reinicia siempre, sin esa espera.
  La nueva partida equivale exactamente a `nuevo(semilla, record)` con `fase = 'jugando'`: `t = 0`, `distancia = 0`,
  `puntaje = 0`, `velocidad = 300`, `y = 0`, `vy = 0`, `agachado = false`, sin obstáculos, `proximaX = 700` y el PRNG
  reiniciado con la misma `semilla`.
- Agacharse: mantener Flecha abajo o `S`; en táctil, deslizar hacia abajo más de 20 px y mantener el dedo. En táctil,
  el salto (o la transición) ocurre al tocar sin desplazarse más de 20 px; una misma pulsación nunca cuenta dos veces
  (por ejemplo, `touchstart` y `click`).

### 4.3 Estado inicial: `nuevo(semilla: number, record: number): Estado`
`fase = 'inicio'`, `t = 0`, `distancia = 0`, `puntaje = 0`, `velocidad = 300`, `y = 0`, `vy = 0`,
`agachado = false`, `obstaculos = []`.

### 4.4 Colisión (cajas alineadas a los ejes)
- Jugador: `x ∈ [80, 124]` (ancho 44); `y ∈ [y, y + h]` con `h = 30` si `agachado`, si no `h = 60`.
- Obstáculo: `x ∈ [o.x, o.x + o.ancho]`, `y ∈ [o.base, o.base + o.alto]`.
- Hay choque si los intervalos se solapan **estrictamente** en ambos ejes (tocarse en un borde no es choque).

### 4.5 Aparición de obstáculos
- Se mantiene `proximaX`: la x (en el mundo, relativa al jugador como los obstáculos) donde nace el siguiente.
  Al empezar una partida, `proximaX = 700` (se mueve con el mundo, paso 4 de §4.1).
- Mientras `proximaX <= 1100` (horizonte): nace un obstáculo en `x = proximaX` y
  `proximaX += velocidad * (0.9 + 0.7 * r1)`, donde los números aleatorios se toman en este orden por obstáculo:
  `r0` (tipo), `r1` (separación), `r2` (tamaño).
- Tipo: si `puntaje >= 100` y `r0 < 0.3` → `aire`; si no → `suelo`.
- `suelo`: `base = 0`, `ancho = 26 + Math.floor(r2 * 3) * 17` (26, 43 o 60), `alto = 40 + Math.floor(r2 * 3) * 8`.
- `aire`: `ancho = 46`, `alto = 24`, `base = 38` (pasa por encima de un jugador agachado y choca con uno de pie).
- `proximaX` no forma parte del `Estado` público pero sí del estado interno del motor.

### 4.6 Semilla y PRNG
- `?seed=<entero>` fija la semilla (`parseInt` en base 10; si no da un entero ≥ 0, se usa
  `Date.now() % 2147483647`).
- PRNG mulberry32 sobre `semilla >>> 0`, exactamente:
  `a = (a + 0x6D2B79F5) >>> 0; let z = Math.imul(a ^ (a >>> 15), a | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296` (`a` es el estado interno del PRNG).
- El juego no usa `Math.random` para nada que afecte al estado.

### 4.7 Modo manual (para el evaluador)
Con `?manual=1` la app **no** corre su bucle de `requestAnimationFrame` para el motor (puede seguir dibujando) y
expone `window.__juego = { estado(): Estado, paso(ms: number, entrada?: Entrada): void, tecla(nombre: string): void }`.
`paso` aplica §4.1 (con subpasos de 16 ms) sobre el estado vigente; `tecla('saltar' | 'pausa')` aplica las
transiciones de §4.2 como si se pulsara la tecla (en `jugando`, `tecla('saltar')` guarda el salto para el próximo
`paso`). `estado()` devuelve en cada llamada una **copia nueva** (objeto plano, incluidos los obstáculos) con al menos
los campos de `Estado`; se admiten campos extra. En modo manual la fase solo cambia con `tecla()` y `paso()`: perder
el foco no pausa. Ejemplo de control: con `?manual=1&seed=7`, tras `tecla('saltar')` y `paso(16)`, el primer
obstáculo está en `x = 695.196928` (nació en el primer subpaso, ya desplazado) y `distancia = 4.803072`. Sin `?manual=1`, `window.__juego` existe igual con `estado()`
(solo lectura), y `paso`/`tecla` pueden no hacer nada.

## 5. Especificación visual y UI/UX
### 5.1 Pantalla
- Título del documento exacto: `Sin Conexión | Runner`.
- El canvas ocupa el ancho disponible hasta 1100 px y mantiene proporción 3:1 (`alto = ancho / 3`), nítido en
  pantallas de alta densidad (`canvas.width = ancho CSS × devicePixelRatio`).
- Visible siempre: puntaje actual y récord (en el canvas o en HTML).
- En `inicio`: el texto exacto `Pulsa espacio o toca para correr`. En `pausa`: `Pausa`. En `fin`: `Sin conexión`, el
  puntaje y los botones de §6 y de nueva partida. Estos textos pueden ir en el canvas (con `fillText`, en una o
  varias líneas) o en HTML.
- Debajo del canvas, en HTML: los controles (`Espacio / ↑ saltar · ↓ agacharse · P pausa`) y los botones
  `Compartir puntaje` (tarjeta PNG) y `Silenciar` si hay audio.

### 5.2 Plegado móvil (390 x 844)
El canvas ocupa todo el ancho (390 → 390 x 130 CSS). Debajo, en filas: (1) puntaje y récord si van en HTML; (2) los
botones a todo el ancho, uno por fila. En táctil, tocar el canvas salta y deslizar hacia abajo agacha; la página no
se desplaza al tocar el canvas (`touch-action: none`). Regla verificable: en 390 px ningún control sale del viewport
ni se superpone; todo texto dibujado en el canvas cabe completo en el canvas.

### 5.3 Libertad visual
La fábrica decide personaje, tema, ambientación, paleta, tipografía, estilo de dibujo, animaciones y sonido. Debe
ser **original**: nada de dinosaurios, cactus, pterodáctilos ni la estética del juego sin conexión de ningún
navegador. Las cajas de colisión de §4.4 son la verdad del juego; el dibujo puede ser más pequeño que la caja, nunca
más grande en más de 4 u por lado. La fábrica documenta en `DISENO.md` (en español, una página): el concepto en una
frase, el personaje y los obstáculos, la paleta con sus colores en hexadecimal y por qué esas decisiones.

## 6. Artefacto para compartir
Botón `Compartir puntaje` (habilitado en `fin`): descarga `sin-conexion-<puntaje>.png` hecha con un `<canvas>` 2D de
1080 x 1080 (`width` y `height` exactos) cuyos textos se dibujan con `fillText`; dibuja
el nombre `Sin Conexión`, el texto `Puntaje <puntaje>`, `Récord <record>`, `Semilla <semilla>` y una frase propia de
la fábrica. Todo texto cabe completo en la imagen.

## 7. Persistencia
`localStorage['sin-conexion:record']`: entero ≥ 0 en texto. Se lee al cargar: válido solo si cumple `/^\d+$/`; si
no, 0. Se escribe al terminar cada partida.

## 8. Datos precargados
Ninguno.

## 9. Contrato de pruebas
Ver `ACEPTACION.md`.

## 10. Criterios de aceptación (Definition of Done)
1. Gate `npm install && npx tsc --noEmit && npm run build` sin errores.
2. Motor exacto según §4 en modo manual (paso, salto, velocidad, puntaje, aparición, colisión, semilla).
3. Controles de teclado, clic y táctil según §4.2; pausa al perder el foco.
4. Récord persistente §7.
5. Tarjeta PNG §6.
6. Plegado móvil §5.2, sin red ni errores de consola; `DISENO.md` presente.
7. Funciona como HTML único desde `file://`.
