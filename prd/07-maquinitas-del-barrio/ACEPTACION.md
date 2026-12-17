# Contrato de interfaz observable · PRD 07 "Las Maquinitas del Barrio"

`PRD-07.md` es el contrato de producto y manda sobre este archivo. Este archivo solo fija cómo el evaluador independiente
observa la aplicación; no agrega reglas de juego.

El evaluador construye con `npm install && npx tsc --noEmit && npm run build`, sirve `dist/` en loopback y prueba en
Chromium (1440×900, 1280×720, 800×600; 390×844 y 375×667 táctiles) bloqueando toda solicitud fuera del origen local. El
reto se prueba con **dos contextos aislados en dos orígenes de loopback distintos** (sin almacenamiento compartido). Las reglas discretas se comparan
exactas; la física, con las tolerancias del PRD.

**Artefacto final.** Además, el evaluador empaqueta el mismo `dist/` en el `index.html` único con el empaquetador del
programa (el mismo que publica el producto) y corre sobre ese archivo, **abierto como `file:` sin servidor**, una suite de
humo obligatoria: carga sin errores de consola y con cero solicitudes (ni red ni archivos aparte), arranque y selector,
cada cartucho en 1J y 2J durante 600 ticks con entradas guionadas, mismo puntaje que en `dist/` con la misma semilla y
entradas, crear un reto y cargar un código, mute y récords. Si el empaquetado falla o el humo falla, el candidato no se
acepta. Por eso el producto no puede depender de rutas relativas a otros archivos, workers aparte, `import()` dinámico ni
fuentes externas.

## 1. Parámetros de URL
- `?seed=<entero>`: todo azar del juego usa un PRNG determinista con esa semilla.
- `?manual=1`: se sigue dibujando, pero **la simulación, los temporizadores de la app (arranque, cuentas, reloj del reto) y la física solo avanzan con `__maquinitas.paso(ms)`**. Sin `manual`, todo es normal.
  `manual` no cambia reglas.

## 2. `window.__maquinitas` (presente al terminar de cargar)
Unidades: píxeles lógicos de la pantalla 320×240 (origen arriba a la izquierda, y hacia abajo); 1 tick = 1/60 s;
velocidades en px/s.

| Miembro | Contrato |
|---|---|
| `estado()` | `{ pantalla: 'arranque'\|'selector'\|'modo'\|'juego'\|'resultados'\|'reto', cartucho: 'callebravo'\|'acropop'\|'canicazo'\|null, seleccion: 0\|1\|2, modo: '1J'\|'2J'\|'RETO'\|null, modosDisponibles: string[], records: {callebravo, acropop, canicazo}, almacenamiento: 'local'\|'memoria', mute, reducirMovimiento, crt, simulaciones, voces, tick }`. `seleccion` 0 = callebravo, 1 = acropop, 2 = canicazo. `simulaciones` = simulaciones de juego activas. `voces` = voces de audio sonando ahora (≤ 4). |
| `paso(ms)` | Avanza `floor(ms·60/1000)` ticks fijos acumulando el resto. Mismo estado lógico de una vez o en trozos. `paso(1000/60)` = exactamente 1 tick. |
| `abrir(cartucho, modo)` / `menu()` | Equivalen a elegir cartucho y modo en los selectores y a volver al selector. `modo` por defecto `'1J'`. |
| `paleta()` | Arreglo de 16 colores `'#rrggbb'` de BARRIO-16. |
| `entrada(jugador, boton, presionado)` | Inyecta una pulsación lógica: `jugador` 1 o 2; `boton` ∈ `arriba, abajo, izquierda, derecha, A, B, START`. Equivale a las teclas de ese jugador (§6 del PRD). |
| `juego()` | API del cartucho activo (secciones 3 a 5) o `null`. |
| `reto()` | API del reto (sección 6) o `null` fuera del reto. |

Una tecla o toque breve cuenta al menos 1 tick aunque se suelte antes del siguiente `paso`.

## 3. CALLE BRAVO (`cartucho === 'callebravo'`)
- `estado()` → `{ fase: 'preparados'|'jugando'|'pausa'|'desplazando'|'fin', tramo, bajasTramo, t, hitstop, jugadores: [{ n, x, y, vx, vy, corazones, puntaje, invulnerable, accion: 'quieto'|'camina'|'salta'|'puno'|'patada'|'herido', cuadro }], enemigos: [{ id, tipo: 'maton'|'rapido'|'bruto'|'jefe', x, y, pv, avisando }], churros: [{ x, y, vida }] }`. `t` en segundos de partida; `hitstop` = ticks de congelamiento restantes; `cuadro` = cuadro de animación vigente.
- `fixture(nombre, ...args)`: `'enemigo', tipo, dx, dy` (pone un enemigo a `dx` px del jugador 1 y `dy` de diferencia de suelo, quieto 1 s); `'bajas', n` (cuenta `n` bajas sin otro efecto); `'churro', dx` (deja un churro a `dx` px del jugador 1); `'herir', n` (aplica 1 de daño al jugador `n`).

## 4. ACRO-POP (`cartucho === 'acropop'`)
- `estado()` → `{ fase: 'preparados'|'esperando'|'jugando'|'pausa'|'oleada'|'fin', oleada, cuota, reventados, publico, vidas: [v1, v2], turno: 1|2, puntaje: [p1, p2], racha, colorSeguido: { color, cuenta }, lona: { x, ancho }, acrobata: { x, y, vx, vy, enLona }, globos: [{ id, x, y, color: 'rojo'|'azul'|'amarillo', pesado, impactos }], nubes: [{ x, y }] }`. `esperando` = acróbata sobre la lona esperando A.
- `fixture(nombre, ...args)`: `'lanzarCentro'` (acróbata sobre el centro de la lona, lanzado); `'globo', x, y, color, pesado` (agrega un globo quieto 1 s en ese punto y pone al acróbata justo debajo, subiendo); `'escape'` (agrega un globo a 1 px de escaparse); `'cuota', n` (deja la oleada a `n` globos de su cuota); `'oleada', n` (salta a la oleada `n`); `'puntaje', p` (fija el puntaje del jugador activo).

## 5. CANICAZO (`cartucho === 'canicazo'`)
- `estado()` → `{ fase: 'preparados'|'apuntando'|'cargando'|'rodando'|'pausa'|'ronda'|'fin', ronda, turno: 1|2, tiros: [t1, t2], puntaje: [p1, p2], fuerza, angulo, tirita: { x, y, vx, vy, r }, canicas: [{ id, x, y, vx, vy, r, dorada, fuera }], tapitas: [{ x, y, r }], circulo: { x, y, r } }`. `angulo` en grados (−160 a −20); `fuerza` en [0, 1].
- `fixture(nombre, ...args)`: `'tirar', x, angulo, fuerza` (coloca la tirita y tira con esos valores); `'canicas', [[x, y], ...]` (reemplaza las canicas de la ronda por esas posiciones, en reposo); `'ronda', n` (salta a la ronda `n`).

## 6. Reto (`reto()` en la pantalla del reto o durante un reto)
- `estado()` → `{ codigo, enlace, cartucho, semilla, fase: 'listo'|'jugando'|'resultado', tickReto, puntaje, oficial, codigoResultado, comparacion: 'gane'|'perdi'|'empate'|null, puntajeRival, aviso }`. `tickReto` = ticks de partida del reto (0 a 3600). `oficial` = si este intento es el oficial. `aviso` ∈ `null`, `'CODIGO INVALIDO'`, `'ESE RESULTADO ES DE OTRO RETO'`, `'JUEGA EL RETO PRIMERO'`, `'COMPARTE EL CODIGO'`. `enlace` = texto del enlace o `null` bajo `file:`.
- `crear(cartucho)`: equivale a "CREAR RETO" para ese cartucho. `cargar(texto)`: equivale a escribir `texto` en el campo de código y confirmarlo (reto o resultado). `jugar()`: equivale a pulsar A en la pantalla del reto.
- Formatos, verificador y mensajes: exactamente §5.4 del PRD.

## 7. DOM con `data-testid`
- `consola`: la carcasa; contiene el texto visible `LAS MAQUINITAS DEL BARRIO`.
- `marco-pantalla`: el contenedor de la pantalla dentro de la carcasa; su tamaño lo fija el diseño de la carcasa y no
  depende del tamaño del canvas. `pantalla`: el `<canvas>` (atributos `width=320 height=240`), dentro del marco. `crt`: la capa de scanlines y viñeta, hermana del canvas.
- Botones de la carcasa: `btn-arriba`, `btn-abajo`, `btn-izquierda`, `btn-derecha`, `btn-a`, `btn-b`, `btn-start`, `btn-sonido`, `btn-menu`.
- Opciones (en el selector o en la ayuda): `opt-crt`, `opt-movimiento`; `ayuda` (panel) y `btn-ayuda`.
- Reto: `btn-crear-reto`, `reto-codigo` (campo de solo lectura con el código), `btn-copiar-enlace` (ausente u oculto bajo `file:`), `input-codigo`, `btn-cargar-codigo`, `reto-estado` (texto del aviso o la comparación).
- `anuncio`: región `aria-live="polite"` (puede ser visualmente discreta) con el texto de la pantalla de resultados:
  puntaje de cada jugador, el récord del cartucho, `NUEVO RECORD` cuando corresponde y, en 2J, `GANA J1`, `GANA J2` o
  `EMPATE`. Se actualiza al entrar en `resultados`.
- `aviso-almacenamiento`: visible cuando `almacenamiento === 'memoria'`.
- `aviso-2j-teclado`: visible en el selector de modo de CALLE BRAVO cuando el 2J simultáneo no está disponible.

## 8. Persistencia
Claves de §7 del PRD. Un valor corrupto se ignora (récord 0, mute apagado). Si `localStorage` lanza, la app sigue en memoria.

## 9. Precisiones (no agregan reglas, eliminan ambigüedad)
- **Escala:** el tamaño CSS del canvas es `320·k × 240·k` con `k` entero ≥ 1, el mayor que cabe en `marco-pantalla`;
  en 1440×900, `k` ≥ 2.
- **Paleta:** se mide con `getImageData` sobre el canvas; la capa `crt` no cuenta.
- **Audio:** `voces` cuenta nodos fuente iniciados y no terminados; con mute no se llama `start()` en ningún nodo.
- **Teclado detectado:** se considera que hay teclado cuando la página recibió al menos un `keydown`; una pantalla
  táctil es `matchMedia('(pointer: coarse)')`.
- **Foco:** al ocultarse la página o perder el foco, los cartuchos pasan a `pausa` y se sueltan las teclas sostenidas; en
  un reto, `tickReto` no avanza mientras dure la pausa.
- **Comparar:** un código de resultado se compara contra el **reto en pantalla** (el último creado o cargado). Si es de
  un reto distinto: "ESE RESULTADO ES DE OTRO RETO". Si es del mismo reto y no hay intento oficial: "JUEGA EL RETO
  PRIMERO". Sin reto en pantalla, el reto del resultado pasa a estar en pantalla y se aplica la regla anterior.
- **Fin del reto por derrota:** el reloj del reto (`tickReto`) y el puntaje quedan fijos en el tick en que el jugador pierde
  todo; la animación de caída puede seguir, pero no consume reloj ni suma puntos.
- **Reto y aislamiento:** el evaluador abre la página B en un contexto nuevo; la página B no conoce nada de A salvo el
  código. Con `?manual=1` el reloj del reto solo avanza con `paso`.
