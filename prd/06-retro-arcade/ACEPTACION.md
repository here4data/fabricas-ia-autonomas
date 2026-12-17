# Contrato de interfaz observable · PRD 06 "Retro Arcade"

`PRD-06.md` es el contrato de producto y manda sobre este archivo. Este archivo solo fija cómo el evaluador independiente
observa la aplicación; no agrega reglas de juego.

El evaluador construye con `npm install && npx tsc --noEmit && npm run build`, sirve `dist/` en loopback y prueba en
Chromium (1440×900 escritorio; 390×844 y 375×667 táctil; 800×600 y 1280×720) bloqueando toda solicitud fuera del origen
local. Las reglas discretas se comparan exactas; la física se comprueba por sus resultados con las tolerancias del PRD.

## 1. Parámetros de URL
- `?seed=<entero>`: todo azar de la app usa un PRNG determinista con esa semilla (mulberry32 recomendado).
- `?manual=1`: el bucle de animación sigue dibujando, pero **la simulación solo avanza con `__arcade.paso(ms)`** (ni el
  reloj ni la física avanzan solos). Sin `manual`, la app funciona normal. `manual` no cambia ninguna regla.

## 2. `window.__arcade` (siempre presente al terminar de cargar)
Unidades: coordenadas lógicas del espacio 800×600 (origen arriba a la izquierda, y hacia abajo); velocidades en
px lógicos por tick; 1 tick = 1/60 s.

| Miembro | Contrato |
|---|---|
| `estado()` | `{ pantalla: 'menu'\|'circo'\|'pinball'\|'tiro', seleccion: 0\|1\|2, records: {circo, pinball, tiro}, almacenamiento: 'local'\|'memoria', mute, reducirDestellos, reducirMovimiento, simulaciones, tick }`. `seleccion` 0 = circo, 1 = pinball, 2 = tiro. `simulaciones` = cantidad de simulaciones de juego activas (0 en menú, 1 dentro de un juego). `tick` = ticks lógicos simulados desde la carga. |
| `paso(ms)` | Avanza `floor(ms·60/1000)` ticks fijos (acumulando el resto entre llamadas). Debe dar el mismo estado lógico se avance de una vez o en trozos. |
| `abrir(j)` / `menu()` | Equivalen a elegir el juego `j` (`'circo'`, `'pinball'`, `'tiro'`) en el menú y a pulsar «Menú». |
| `menuItems()` | `[{ juego, x, y, w, h }]`: rectángulos lógicos de las tres opciones del menú (para hacer clic o tap). |
| `juego()` | API del juego activo (secciones 3 a 5) o `null` en el menú. |

## 3. Circo (`juego()` en `pantalla === 'circo'`)
- `estado()` → `{ fase: 'intro'|'jugando'|'pausa'|'transicion'|'fin', puntaje, vidas, nivel, pivoteX, orientacion: 'izq'|'der', acrobatas: [{x, y, vx, vy, enVuelo}], filas: [{puntos, direccion, globos: [{x, vivo}]}] }`.
  `filas` de arriba abajo: puntos 10, 5 y 2; `direccion` −1 o 1 (las filas contiguas, opuestas). Exactamente un acróbata
  con `enVuelo: true` durante `jugando`.
- `impulso(d, v)`: función pura del lanzamiento. `d` en [0, 1] = distancia normalizada del impacto al pivote (1 = extremo);
  `v` > 0 = rapidez vertical de llegada. Devuelve `{ vy, angulo }`: rapidez vertical de salida (positiva = hacia arriba) y
  ángulo de salida en grados. Debe usarla la simulación real.
- `fixture(nombre, ...args)` (solo prepara posiciones; la regla la resuelve la simulación en los ticks siguientes):
  `'recepcion'` (el acróbata en vuelo queda sobre el extremo libre, descendiendo), `'caida'` (queda descendiendo fuera de
  la tabla, a punto de tocar el piso), `'globo', fila, i` (queda sobre el globo `i` de esa fila, subiendo) y
  `'dejarUno', fila` (deja vivo solo el primer globo de esa fila).
- Controles: puntero/arrastre, `A`/`D` y `←`/`→` mueven; clic o `Espacio` cambian la orientación.

## 4. Pinball (`pantalla === 'pinball'`)
- `estado()` → `{ fase: 'lanzamiento'|'jugando'|'tilt'|'pausa'|'fin', puntaje, bolas, multiplicador: 1|2, carriles: [bool, bool, bool], tilt, bola: {x, y, vx, vy, r}, flippers: {izq, der}, carga, bumpers: [{x, y, r}], tick }`.
  `bolas` = bolas restantes incluida la actual (3 al empezar). `flippers` en radianes. `carga` en [0, 1].
- `zonaLibre()` → `{x, y}`: punto donde una bola en reposo cae al menos 20 ticks sin tocar nada.
- `carrilesPos()` → `[{x, y}]`: centro de cada carril A, B y C (una bola que lo atraviesa hacia arriba lo enciende).
- `drenajePos()` → `{x, y}`: punto bajo los flippers desde el que una bola que cae drena.
- `colocarBola(x, y, vx, vy)`: pone la bola en juego con esa posición y velocidad (fase `jugando`).
- Controles: `Z`/`←` flipper izquierdo, `M`/`→` derecho, `↓`/`Espacio` émbolo (mantener y soltar), `T` tilt, `U` mute.

## 5. Galería Alada (`pantalla === 'tiro'`)
- `estado()` → `{ fase, nivel, umbral, patosNivel, aciertos, balas, tiempoRestante, puntaje, destello, patos: [{id, x, y, vivo, estado}] }`.
  `fase` ∈ `INTRO_COMPANION`, `SPAWN`, `FLYING`, `HIT_FALL`, `FLY_AWAY`, `COMPANION_RETRIEVE`, `COMPANION_SHRUG`,
  `NEXT_WAVE`, `LEVEL_RESULT`, `NEXT_LEVEL`, `GAME_OVER`. `patosNivel` = patos lanzados en el nivel (≤ 10). `estado` de
  cada pato: `'volando'|'cayendo'|'huyendo'|'fuera'`. `destello` = verdadero mientras dura el destello de disparo.
- `disparar(x, y)`: equivale a un clic en ese punto lógico (consume bala solo en `FLYING`).
- El puntero real se mapea a coordenadas lógicas con el escalado vigente: un clic en el centro de un pato visible lo acierta.

## 6. DOM con `data-testid`
- `pantalla`: el `<canvas>` del juego (proporción 4:3, con letterbox si hace falta).
- Botones globales siempre visibles: `btn-menu`, `btn-mute`, `btn-pausa`, `btn-reiniciar`, `btn-ayuda`.
- Opciones (en el menú o en ayuda): `opt-destellos` y `opt-movimiento` (casillas o botones conmutables).
- Panel táctil (visible en pantallas táctiles, dentro del juego): circo `tactil-izq`, `tactil-der`, `tactil-girar`;
  pinball `tactil-flipper-izq`, `tactil-flipper-der`, `tactil-embolo`, `tactil-tilt`; tiro: tocar el canvas dispara.
- `aviso-almacenamiento`: visible cuando `almacenamiento === 'memoria'` (récord temporal).
- `ayuda`: panel de ayuda contextual del juego activo.

## 7. Persistencia
Claves `retroArcade.v1.circus`, `retroArcade.v1.pinball` y `retroArcade.v1.duck`; enteros ≥ 0. Un valor corrupto se
ignora (récord 0). Si `localStorage` lanza al leer o escribir, la app sigue con récords en memoria.

## 8. Qué observa el evaluador (resumen)
Navegación por teclado, clic y tap; ESC desde cada estado; récords aislados y persistentes; storage bloqueado; audio
ausente y mute (cuenta de osciladores iniciados); 30 ciclos de entrar y salir sin listeners ni bucles duplicados; pausa al
perder el foco; reglas del circo, del pinball y de la galería con fixtures y partidas normales; independencia de la
frecuencia de render; plegado en 390×844 y 375×667 sin controles fuera ni superpuestos; cero solicitudes externas y cero
errores de consola.

## 9. Precisiones (fijadas antes de sellar; no agregan reglas, eliminan ambigüedad)
- **Tiempo:** `paso(1000/60)` avanza exactamente 1 tick. Una tecla o un toque breve cuenta al menos 1 tick aunque se suelte
  antes del siguiente `paso`.
- **Estados iniciales:** tras `abrir('circo')` la fase es `intro` o `jugando`; tras `abrir('tiro')`, `INTRO_COMPANION`.
  En el circo, los globos reventados quedan en su fila con `vivo: false` (los índices no se corren).
- **Fixtures del circo:** `'caida'` cuesta exactamente una vida al resolverse; `'recepcion'` deja una recepción válida
  (no cuesta vidas).
- **Pinball:** en `fin`, `bolas === 0`. `colocarBola` funciona en `lanzamiento` y en `jugando` (durante `tilt` mantiene la
  penalización).
- **Galería:** `{x, y}` de cada pato es su centro; `disparar` se resuelve en el tick siguiente. El destello normal ilumina
  más de la mitad del canvas durante sus 2 ticks; con `opt-destellos` activo, el feedback es local y el campo `destello`
  sigue indicando los 2 ticks.
- **Canvas:** el elemento `<canvas data-testid="pantalla">` mide 4:3 en pantalla (el letterbox va fuera del canvas).
- **Botones:** un segundo clic en `btn-pausa` reanuda; `btn-ayuda` abre y cierra el panel `ayuda`. `opt-destellos` y
  `opt-movimiento` están accesibles desde el menú o desde la ayuda.
- **Audio:** con mute no se llama `start()` en ningún nodo de audio (no basta con bajar el volumen).
- **Foco:** al ocultarse la página (`visibilitychange` a `hidden`) o perder el foco (`blur`), circo y pinball pasan a fase
  `pausa`, la galería congela su simulación, y las teclas sostenidas se sueltan.
