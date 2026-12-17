# Especificación Técnica y Trazabilidad · Las Maquinitas del Barrio (`PRD-07`)

**Producto:** Las Maquinitas del Barrio (v2.0)  
**Fuentes normativas:** `PRD-07.md` (prioridad máxima), `ACEPTACION.md` (contrato observable del evaluador), `TEMA.md` (marco cromático cálido exterior y accesibilidad donde el PRD deja libertad).  

---

## 1. Propósito, Alcance y Restricciones Duras

### 1.1 Qué se construye
Una consola ficticia de videojuegos de 8 bits llamada **Las Maquinitas del Barrio**, autocontenida en un único paquete offline (`index.html` final ≤ 200 KB tras empaquetado), con carcasa física interactiva (cruceta, botones A, B, START, SONIDO, MENÚ, AYUDA, interruptores CRT y MOVIMIENTO), pantalla lógica de `320×240` escalada en múltiplos enteros, audio sintetizado de 4 voces y tres cartuchos originales completos:

1. **`CALLE BRAVO` (`'callebravo'`)**: pelea lateral por tramos (beat'em up de barrio) — modos `1J`, `2J` cooperativo simultáneo, `RETO`.
2. **`ACRO-POP` (`'acropop'`)**: acróbata sobre lona elástica que revienta globos ascendentes en feria nocturna — modos `1J`, `2J` por turnos, `RETO`.
3. **`CANICAZO` (`'canicazo'`)**: canicas cenitales en círculo de tiza sobre vereda — modos `1J`, `2J` por turnos, `RETO`.

### 1.2 Restricciones innegociables de ingeniería y empaquetado
- **Stack exacto (`PRD §0.1`):** TypeScript 5 estricto + Vite 5 (`typescript` y `vite` como **únicas** `devDependencies`; **cero** `dependencies` de runtime).
- **Gate obligatorio:** `npm install && npx tsc --noEmit && npm run build`.
- **Bundle único compatible con `http(s):` y `file:` (`ACEPTACION intro`):**
  - Prohibido `import()` dinámico, Web Workers externos, fuentes externas, imágenes/sonidos externos, rutas absolutas rotas o peticiones de red (`fetch`, `XMLHttpRequest`, `WebSocket`, `SendBeacon`).
  - Todo el arte visual y todo el audio se sintetizan por código.
  - El paquete empaquetado en un único `index.html` abierto con protocolo `file://` debe producir exactamente el mismo comportamiento y puntajes deterministas que `dist/` servido por loopback HTTP.
- **Originalidad estricta (`PRD §1, AC-01, AC-22`):**
  - Cero menciones (ni en UI, ni en strings, ni en identificadores, ni en comentarios, ni en `docs/`) a nombres comerciales de videojuegos, personajes, consolas o empresas existentes.
  - Prohibido el texto `"MICROFERIA"` en cualquier parte visible o del código.
  - Ningún cartucho reproduce cruces de carretera/río con troncos/tortugas ni filas fijas de globos con puntaje por fila.
- **Evidencias documentales requeridas (`PRD §0.1.4`):** `docs/DECISIONS.md`, `docs/QA_REPORT.md`, `docs/ORIGINALIDAD.md` y `docs/FACTORY_RUN.md`.

---

## 2. Matriz Maestra de Trazabilidad (`PRD` ↔ `AC` ↔ `ACEPTACION.md`)

| ID PRD | Requisito funcional / no funcional | Criterios AC | Superficie en `ACEPTACION.md` |
|---|---|---|---|
| **F-01** | Carcasa con `"LAS MAQUINITAS DEL BARRIO"`, `<title>`, ranura cartucho, pantalla `320×240` a escala entera `k ≥ 1` (`k ≥ 2` en `1440×900`), capa CRT externa apagable | AC-01, AC-02 | §7 (`consola`, `marco-pantalla`, `pantalla`, `crt`, `opt-crt`), §9 (escala entera) |
| **F-02** | Arranque (1,5 s saltable), selector de 3 cartuchos, inserción (0,4–0,8 s), selector de modo (`1J`, `2J`, `RETO`), cuenta `"PREPARADOS"` (1,4 s), resultados, ayuda | AC-03 | §2 (`estado().pantalla`, `seleccion`, `modo`, `modosDisponibles`, `abrir`, `menu`), §7 (`btn-menu`, `btn-ayuda`, `ayuda`, `anuncio`) |
| **F-03** | Look & feel 8 bits medible: paleta fija `BARRIO-16` en todo píxel del canvas, sprites ≤ 3 colores + transp. (`16×24` a `16×32`), fuente bitmap propia sin `fillText`/`strokeText`, WebAudio 4 voces | AC-04, AC-05 | §2 (`paleta()`, `estado().voces`), §9 (`getImageData`, nodos fuente ≤ 4) |
| **F-04** | Cartucho `CALLE BRAVO`: física, ataques, alcance/Δy, hitstop 4 ticks, invulnerabilidad 1,3 s, 4 tipos enemigos, tramos de 8 bajas + scroll 320 px/1 s, churros, 1J/2J | AC-06, AC-07 | §3 (`juego().estado()`, `fixture('enemigo'\|'bajas'\|'churro'\|'herir')`) |
| **F-05** | Cartucho `ACRO-POP`: física lona/acróbata, apogeo 150–190 px, globos ascendentes, pesados, nubes, público (10), cuota oleada + bono, racha ×8, combo color +50, vidas extra (5k/15k), 1J/2J turnos | AC-08, AC-09 | §4 (`juego().estado()`, `fixture('lanzarCentro'\|'globo'\|'escape'\|'cuota'\|'oleada'\|'puntaje')`) |
| **F-06** | Cartucho `CANICAZO`: círculo `(160,120,r=80)`, tirita `(r=5,m=1.5)`, canicas `(r=4,m=1)`, dorada, tapitas `(r=6)`, 4 subpasos/tick, roce 120, reposo `<2 px/s`, multiplicadores por `id`, `"TE QUEDASTE"` −50, 1J/2J turnos | AC-10, AC-11 | §5 (`juego().estado()`, `fixture('tirar'\|'canicas'\|'ronda')`) |
| **F-07** | Controles separados 1J vs 2J simultáneo vs 2J turnos; bloqueo de 2J simultáneo en táctil sin teclado | AC-12 | §2 (`entrada`, `modosDisponibles`), §7 (`aviso-2j-teclado`), §9 (`keydown`, `pointer: coarse`) |
| **F-08** | Reto asíncrono de 60 s (`3600` ticks) por código `MQ-` / enlace `?reto=`, resultado `MQR-` en base 31 con verificador mod 961, oficialidad primer intento (tope FIFO 200), comparación rival | AC-13, AC-14, AC-15 | §6 (`reto().estado()`, `crear`, `cargar`, `jugar`), §7 (`btn-crear-reto`, `reto-codigo`, `btn-copiar-enlace`, `input-codigo`, `btn-cargar-codigo`, `reto-estado`), §9 |
| **F-09** | Audio sintetizado con botón `SONIDO` (`M`), mute estricto (cero `start()` en nodos) y persistencia | AC-05, AC-16 | §2 (`estado().mute`, `estado().voces`), §7 (`btn-sonido`), §8, §9 |
| **F-10** | Récords locales por cartucho en `localStorage` con respaldo transparente en memoria y aviso visual | AC-17 | §2 (`records`, `almacenamiento`), §7 (`aviso-almacenamiento`), §8 |
| **F-11** | Pausa con `START` (`Enter`/`btn-start`) y auto-pausa al perder foco u ocultarse pestaña liberando teclas sostenidas y congelando reloj del reto | AC-18 | §3–§5 (`fase: 'pausa'`), §6 (`tickReto`), §7 (`btn-start`), §9 (foco) |
| **F-12** | Controles táctiles en carcasa y arrastre directo sobre pantalla en `ACRO-POP` | AC-19 | §7 (`btn-arriba`..`btn-b`, `pantalla`) |
| **F-13** | Accesibilidad: `opt-movimiento` anula temblor, cero destellos globales > 3/s, foco teclado visible, región `aria-live="polite"` en resultados | AC-20 | §2 (`reducirMovimiento`), §7 (`opt-movimiento`, `anuncio`) |
| **F-14** | Paso fijo 60 Hz (`?manual=1` + `paso(ms)`), PRNG determinista (`?seed=`), 30 ciclos sin fugas (`simulaciones ≤ 1`), cero red, cero errores de consola, originalidad | AC-21, AC-22 | §1 (`?seed`, `?manual=1`), §2 (`paso`, `simulaciones`, `tick`) |
| **F-15** | Exclusiones explícitas: sin gamepad API, sin 4J, sin duelo en red en vivo | — | No incluir |

---

## 3. Especificación de Consola, Look & Feel, Controles y Persistencia

### 3.1 Carcasa, resoluciones y escalado entero (`F-01, AC-01, AC-02, ACEPTACION §§7, 9`)
- `<title>` del documento HTML contiene `"Las Maquinitas del Barrio"`.
- `[data-testid="consola"]` exhibe el texto visible `"LAS MAQUINITAS DEL BARRIO"`, ranura con indicación del cartucho actual, `[data-testid="marco-pantalla"]`, cruceta (`btn-arriba`, `btn-abajo`, `btn-izquierda`, `btn-derecha`), botones de acción (`btn-a`, `btn-b`) y botonera funcional (`btn-start`, `btn-sonido`, `btn-menu`, `btn-ayuda`, `opt-crt`, `opt-movimiento`).
- **Geometría obligatoria en las 5 vistas del evaluador** (`1440×900`, `1280×720`, `800×600` escritorio horizontal; `390×844` y `375×667` móvil vertical):
  - El tamaño de `[data-testid="marco-pantalla"]` proviene **exclusivamente** de la rejilla CSS de la carcasa, nunca del tamaño del `<canvas>`.
  - `[data-testid="pantalla"]` tiene atributos `width="320" height="240"` y estilo CSS `width: (320·k)px; height: (240·k)px; image-rendering: pixelated;`, donde `k = max(1, min(floor(anchoMarco / 320), floor(altoMarco / 240)))`. En `1440×900` se garantiza `k ≥ 2`.
  - Ningún botón ni control queda fuera del viewport ni se solapa con otro elemento interactivo o con `marco-pantalla`.
- **Capa CRT (`[data-testid="crt"]`):** elemento hermano de `pantalla` dentro de `marco-pantalla` (`pointer-events: none`), nunca dibuja sobre el `<canvas>`. `[data-testid="opt-crt"]` alterna `crt` (`true`/`false`), ocultando (`hidden = true`) la capa cuando está apagada.

### 3.2 Paleta `BARRIO-16`, sprites y tipografía bitmap (`F-03, AC-04`)
- `__maquinitas.paleta()` devuelve un arreglo inmutable de 16 cadenas `'#rrggbb'`.
- **Invariante de píxel:** el 100 % de los píxeles leídos con `ctx.getImageData(0, 0, 320, 240)` en cualquier pantalla (`arranque`, `selector`, `modo`, `juego`, `resultados`, `reto`) pertenece exactamente a los 16 colores de `paleta()`. Prohibido `fillText`, `strokeText`, suavizado o semitransparencias en el canvas 2D.
- **Sprites:** personajes entre `16×24` y `16×32` px lógicos; máximo **3 colores + transparencia** por sprite; mínimo 2 cuadros de caminata y 1 de golpe/acción.
- **Texto en canvas:** fuente bitmap propia de `5×7` (y variante compacta `3×5` para dígitos auxiliares si se requiere) trazada en píxeles enteros; español en mayúsculas sin tildes en el canvas (las tildes sí se usan en el HTML exterior).

### 3.3 Audio WebAudio de 4 voces y mute (`F-03, F-09, AC-05, AC-16`)
- Únicos generadores permitidos: hasta 2 `OscillatorNode` tipo `'square'`, 1 `OscillatorNode` tipo `'triangle'` y 1 `AudioBufferSourceNode` con búfer procedural de ruido blanco. Cero archivos de audio.
- `estado().voces` refleja en todo instante el número de nodos fuente iniciados y aún no terminados, con invariante estricto `0 ≤ voces ≤ 4`.
- Con `mute === true`: no se invoca `.start()` sobre ningún nodo fuente (`voces === 0`). `SONIDO` (`btn-sonido` o tecla `M`) conmuta `mute`, detiene voces activas si pasa a `true` y persiste `"1"`/`"0"` en `localStorage['maquinitas.v1.mute']`.
- Cada cartucho posee música original en bucle de **al menos 8 compases** (sin melodías preexistentes) más efectos sonoros para cada acción e impacto; el arranque tiene tono propio de encendido.

### 3.4 Flujo de pantallas y sensación de juego (`F-02, §4.6, §4.7, AC-03`)
- `arranque` (1,5 s = `90` ticks; cualquier botón lo salta; si la URL trae `?reto=...` salta directo a `reto` y carga ese parámetro) → `selector` (3 cartuchos; `◀▶` mueve `seleccion ∈ {0,1,2}`; `A` anima inserción de `0,5 s` = `30` ticks `[0,4..0,8 s]` y pasa a `modo`) → `modo` (`▲▼` entre `1J`, `2J`, `RETO`; `B` vuelve a `selector`; `A` en `1J`/`2J` inicia `juego` con fase `'preparados'` de `1,4 s` = `84` ticks; `A` en `RETO` abre pantalla `reto`).
- Fin de partida (`1J`/`2J`) → pantalla `resultados` (puntaje(s), récord del cartucho, `"NUEVO RECORD"` si se superó, y en `2J` `"GANA J1"` / `"GANA J2"` / `"EMPATE"`, volcando el mismo resumen en `[data-testid="anuncio"]` con `aria-live="polite"`); `A` repite partida en el mismo cartucho/modo; `B` vuelve a `selector`.
- `ESC` o `[data-testid="btn-menu"]` vuelven a `selector` desde cualquier pantalla, destruyendo la simulación activa (`simulaciones = 0`).
- **Sensación de juego (`§4.7`):** respuesta en el tick inmediatamente siguiente a la entrada; *hitstop* de `4` ticks en golpes conectados; invulnerabilidad de `1,3 s` (`78` ticks) con parpadeo de sprite tras recibir daño; sacudida de cámara de `±2 px` en golpes fuertes salvo `reducirMovimiento === true`.

### 3.5 Controles, pausa, foco, táctil y persistencia (`F-07, F-10..F-13, AC-12, AC-17..AC-20`)
- **Mapeo de teclado:**
  - `1J` (y `RETO` / menús): J1 usa `WASD + F(A) + G(B)` **y también** `Flechas + Z(A) + X(B)`.
  - `2J` simultáneo (`CALLE BRAVO`): J1 responde **solo** a `WASD + F + G` (más botones táctiles de carcasa); J2 responde **solo** a `← ↑ → ↓ + K(A) + L(B)`. Ambos pueden pulsar teclas simultáneamente sin bloqueo mutuo.
  - `2J` por turnos (`ACRO-POP`, `CANICAZO`): actúa únicamente el jugador dueño del `turno` actual con sus teclas propias (más los botones táctiles de la carcasa); las teclas del otro jugador se ignoran.
  - Globales: `Enter` = `START`, `Escape` = `Menú`, `M` = `Sonido` (ignoradas como atajos globales solo cuando el foco está escribiendo dentro de `input-codigo`, salvo `Escape`).
- **Disponibilidad 2J simultáneo:** `esTactil = matchMedia('(pointer: coarse)').matches`; `hayTeclado` pasa a `true` al primer evento `keydown`. Si `esTactil && !hayTeclado`, en `CALLE BRAVO` `modosDisponibles = ['1J', 'RETO']` y en `modo` se muestra `[data-testid="aviso-2j-teclado"]` con `"2J SIMULTANEO: USA TECLADO"`.
- **Pausa y pérdida de foco:** `START` alterna `'pausa'` ↔ fase activa previa. Al dispararse `window.blur` o `document.visibilitychange` (`document.hidden === true`), se liberan todas las entradas sostenidas y, si hay partida activa, pasa a `'pausa'` (congelando `tickReto` si es un reto).
- **Persistencia (`§7, ACEPTACION §8`):** claves exclusivas `maquinitas.v1.retos`, `maquinitas.v1.best.callebravo`, `maquinitas.v1.best.acropop`, `maquinitas.v1.best.canicazo` y `maquinitas.v1.mute`. Todo acceso envuelto en `try/catch`; valores corruptos se descartan silenciosamente; si `localStorage` falla, `almacenamiento = 'memoria'` y se muestra `[data-testid="aviso-almacenamiento"]`.

---

## 4. Reglas Exactas de los Tres Cartuchos

### 4.1 `CALLE BRAVO` (`cartucho === 'callebravo'`, `PRD §5.1, §5.5, AC-06, AC-07`)
- **Escenario y tramos:** 3 tramos cíclicos originales (*Mercadito*, *Canchita*, *Azoteas*), suelo base en `y = 204`. Cada `8` bajas en el tramo actual (`bajasTramo === 8`) aparece `"SIGUE >"` y entra en `fase = 'desplazando'` desplazando `320 px` en `1,0 s` (`60` ticks), tras lo cual `tramo += 1`, `bajasTramo = 0` y vuelve a `'jugando'`.
- **Jugador:** `5` corazones iniciales, velocidad horizontal `95 px/s`, salto con `▲` (`vy = -250 px/s`, gravedad `g = 800 px/s²`).
  - `A` = puñetazo: duración `0,28 s` (`17` ticks), conecta a `0,08 s` (`tick 5`), alcance frontal `20 px`, daño `1`.
  - `B` = patada: duración `0,42 s` (`25` ticks), conecta a `0,16 s` (`tick 10`), alcance frontal `28 px`, daño `2`, empuje mayor y sacudida `±2 px`.
  - Condición vertical de impacto: `|y_atacante - y_objetivo| < 26` (equivalente a `|Δy suelo| < 26` en suelo).
  - Conectar congela la simulación `hitstop = 4` ticks. Recibir daño resta `1` corazón y otorga `1,3 s` (`78` ticks) de `invulnerable = true` con parpadeo.
- **Enemigos y aparición:** entran por izquierda/derecha hacia el jugador vivo más cercano, frenan a distancia de golpe, avisan con destello (`avisando = true`) entre `0,28 s` y `0,60 s` (`17..36` ticks) y atacan.
  - `maton`: `2 PV`, `38 px/s`, `+100` pts (desde `t = 0 s`).
  - `rapido`: `1 PV`, `72 px/s`, `+150` pts (elegible desde `t ≥ 10 s`).
  - `bruto`: `5 PV`, `26 px/s`, `+300` pts, suelta *churro* (elegible desde `t ≥ 25 s`).
  - `jefe`: `14 + 2·floor(bajasTotales / 20) PV`, `46 px/s`, `+1000` pts, suelta *churro*; aparece a las `10` bajas totales y luego cada `12` (`10, 22, 34, ...`).
  - Tope simultáneo: `2 + min(3, floor(t / 25)) + (jugadoresVivosOIniciales - 1)` (donde `jugadores` = 1 en 1J/RETO, 2 en 2J). Intervalo de aparición: `max(0.7, 2.3 - 0.02·t)` s.
  - *Churro*: cura `+1` corazón (máx `5`) a jugador vivo, dura `8 s`.
- **2J cooperativo simultáneo:** puntajes individuales (suma quien da el golpe letal), sin fuego amigo. Al llegar un jugador a `0` corazones cae, parpadea `1 s` (`60` ticks) y queda fuera de combate (los enemigos buscan al sobreviviente; no recoge churros). Termina cuando todos llegan a `0`.

### 4.2 `ACRO-POP` (`cartucho === 'acropop'`, `PRD §5.2, §5.5, AC-08, AC-09`)
- **Física del acróbata y lona:** gravedad `g = 520 px/s²`. Lona en `y = 216`, ancho `48` (oleadas 1–3), `40` (4–6) o `32` (7+); se mueve a `280 px/s` con teclado o hasta `600 px/s` siguiendo arrastre táctil/puntero.
  - En `'esperando'`, `A` lanza con `vy = -420 px/s` (apogeo `~169,6 px` sobre la lona, dentro del rango `[150, 190] px` de `AC-08`).
  - Rebote (solo si `vy > 0` y cruza `y = 216` dentro de la lona): `vy = -(420 + 5·min(oleada - 1, 4))`; `off = clamp((x - lona.x)/(ancho/2), -1, 1)`; `vx = clamp(0.35·vx + 170·off, -220, 220)`; si `|off| < 0.08` y `|vx| < 5`, `vx = ±20` (vía PRNG). Tocar la lona reinicia `racha = 0` y `colorSeguido`.
  - Techo `y = 30` (`vy = |vy|·0.6`); paredes `x = 14` y `x = 306` (`vx` se refleja). El acróbata atraviesa los globos al reventarlos.
- **Globos, nubes y público:**
  - Globos `10×12` nacen en `y = 244`, `x_base ∈ [24, 296]` (PRNG), suben a `min(45, 18 + 3·(oleada - 1)) px/s` con oscilación horizontal `±6 px` de periodo `2 s`, color PRNG ∈ `{'rojo', 'azul', 'amarillo'}`, intervalo `max(0.6, 1.6 - 0.1·(oleada - 1)) s`.
  - Desde `oleada ≥ 3`, 1 de cada 6 globos creados es `pesado` (`2` impactos distintos para reventar).
  - Desde `oleada ≥ 5`, cruza periódicamente una nube `24×10` a `40 px/s` en `y ∈ [60, 140]` (PRNG); tocarla fija `vy = +120 px/s`.
  - Barra `publico` inicia cada oleada en `10`. Globo cuyo borde inferior supera `y = 30` se escapa y resta `1`. Si `publico === 0`, el jugador activo pierde `1` vida y `publico` vuelve a `10`.
- **Oleadas, puntaje, vidas y 2J:**
  - Cuota por oleada: `12 + 4·(oleada - 1)`. Al cumplirla, desaparecen los globos restantes, el jugador activo recibe `+100 × susVidas`, breve transición `'oleada'` y arranca `oleada + 1` con `publico = 10` y acróbata sobre lona (`'esperando'`).
  - Puntos: `(pesado ? 30 : 10) × racha` (`racha` sube +1 por globo reventado, tope `8`). Tres globos seguidos del mismo color sin tocar la lona otorgan `+50` (`combo de color`).
  - `3` vidas iniciales por jugador; `+1` vida extra al alcanzar `5000` y `15000` puntos propios (tope `5`). Caer bajo la lona cuesta `1` vida y vuelve a `'esperando'`. En `2J`, perder vida cede el turno al otro jugador si aún tiene vidas (sin detener los globos de la oleada en curso); termina solo con ambos en `0`.

### 4.3 `CANICAZO` (`cartucho === 'canicazo'`, `PRD §5.3, §5.5, AC-10, AC-11`)
- **Campo y cuerpos:** círculo de tiza `circulo = { x: 160, y: 120, r: 80 }`. Bordes del campo `x ∈ [8, 312]`, `y ∈ [24, 232]` con restitución `0,7`. Canicas regulares y dorada `r = 4`, masa `1,0`; `tirita` del jugador `r = 5`, masa `1,5`; `tapitas` fijas `r = 6`, inamovibles (masa infinita).
- **Apuntado y carga:** en `'apuntando'`, `tirita` sobre `y = 222`, `x ∈ [20, 300]` (`◀▶` a `80 px/s`); `▲▼` rotan `angulo ∈ [-160°, -20°]` a `90°/s` (mira punteada de `24 px`). Mantener `A` pasa a `'cargando'` y oscila `fuerza` en vaivén lineal `0 → 1 → 0` a razón de `1,0 / s`; soltar `A` dispara a `v = 60 + 300·fuerza px/s`, consume `1` tiro del jugador activo y entra en `'rodando'`.
- **Física y liquidación del tiro:** `4` subpasos por tick (`dt_sub = 1/240 s`); roce de `120 px/s²`; choques elásticos (`e = 1,0`) entre círculos según masas y contra tapitas fijas. Las canicas fuera del círculo siguen colisionando hasta que **todas** las rapideces (`tirita` y `canicas`) sean `< 2 px/s`.
  - Al detenerse: las canicas con `hypot(x - 160, y - 120) > 80` se ordenan por `id` ascendente (`k = 0, 1, ...`), suman `(dorada ? 300 : 100) × (k + 1)` al jugador activo y se retiran.
  - Si la `tirita` queda en reposo dentro del círculo (`hypot(x - 160, y - 120) ≤ 80`): aviso `"TE QUEDASTE"` y `puntaje = max(0, puntaje - 50)`.
- **Rondas y 2J:** ronda `n` coloca `min(14, 6 + 2·(n - 1))` canicas dentro del círculo con separación centro a centro `≥ 10 px` (PRNG). `tiros = ceil(0.75·canicas) + 2` (ronda 1: `6` canicas, `7` tiros). Desde `n ≥ 3`, 1 canica es `dorada` (`300` pts base); desde `n ≥ 4`, `min(3, 1 + floor((n - 4)/2))` tapitas fijas.
  - Limpiar el círculo otorga `+50 × tirosSobrantes` (en 2J a cada jugador según sus tiros sobrantes propios) y avanza a `n + 1` (en 2J empieza la ronda siguiente quien no ejecutó el último tiro).
  - En 2J se alterna por tiro saltando a quien ya tenga `0` tiros; termina cuando quedan canicas en el círculo y ningún jugador tiene tiros.

---

## 5. Reto Asíncrono por Código y Enlace (`F-08, PRD §5.4, ACEPTACION §§6, 9, AC-13..AC-15`)

- **Codificación Base-31:** alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (`0..30`), MSB primero con relleno `'A'` a la izquierda. Cartuchos: `'B'` (`callebravo`), `'A'` (`acropop`), `'C'` (`canicazo`).
- **Verificador:** para carga útil `c₀…c_{m-1}`, `chk = (Σ_{i=0}^{m-1} (i + 1)·valor(cᵢ)) mod 961`, codificado en `2` símbolos base 31.
  - **Código de reto (`12` símbolos útiles):** `MQ-` + `cartucho(1)` + `semilla(7)` + `-` + `chk(2)` (ej. `MQ-BAEKYDAC-GC` para `callebravo`, semilla `123456789`). Rango semilla: `0 .. 4_294_967_295`.
  - **Código de resultado (`18` símbolos útiles):** `MQR-` + `cartucho(1)` + `semilla(7)` + `puntaje(5)` + `-` + `chk(2)` (ej. `MQR-BAEKYDACAAESP-VM` para puntaje `4321`). Rango puntaje: `0 .. 10_000_000`.
- **Lectura segura y estricta:** rechazar cualquier carácter fuera de `[A-Za-z0-9\s-]`; normalizar a mayúsculas eliminando espacios y guiones; validar prefijo (`MQR` antes que `MQ`), longitud exacta, pertenencia al alfabeto, cartucho válido, verificador exacto y rangos numéricos. Cualquier fallo fija `aviso = 'CODIGO INVALIDO'` sin lanzar excepciones. **Jamás** insertar la entrada con `innerHTML`.
- **Vías de compartición:**
  - Bajo `http:` o `https:`: `enlace = location.origin + location.pathname + '?reto=' + codigo`, `btn-copiar-enlace` visible con copia al portapapeles y respaldo seguro si `navigator.clipboard` falla.
  - Bajo `file:`: `enlace = null`, `btn-copiar-enlace` oculto (`hidden = true`) y `aviso = 'COMPARTE EL CODIGO'`.
- **Partida de reto y oficialidad:** siempre `1J` con la `semilla` del reto; arranca directo en juego activo al pulsar `A` / `reto().jugar()`. Termina **exactamente** en `tickReto === 3600` si sobrevive o en el tick exacto de derrota total (`tickReto` y `puntaje` quedan congelados en ese tick; la pausa no suma `tickReto`).
  - Primer intento completado de un `codigo` no presente en `maquinitas.v1.retos`: `oficial = true` y se guarda `{ codigo, puntaje }` en cola FIFO de máximo `200` entradas (al insertar la 201ª sale la más antigua y pierde oficialidad sin aviso especial). Intentos ulteriores de un reto presente en la lista: `oficial = false` (`"PRACTICA"`), sin alterar el puntaje oficial guardado.
- **Comparación (`cargar` con `MQR-...`):** si no había reto en pantalla, adopta el reto `(cartucho, semilla)` del resultado. Si difiere del reto en pantalla → `aviso = 'ESE RESULTADO ES DE OTRO RETO'`. Si coincide pero no existe resultado oficial propio → `aviso = 'JUEGA EL RETO PRIMERO'`. Si existe oficial propio → `comparacion = 'gane' | 'perdi' | 'empate'`, `puntajeRival = puntajeAmigo` y texto visible `"GANASTE"` / `"PERDISTE"` / `"EMPATE"` con ambos puntajes.

---

## 6. Resumen del Contrato Observable (`ACEPTACION.md`)

1. **Parámetros URL (`§1`):** `?seed=<int>` fija la semilla determinista de partida; `?manual=1` inhibe el avance automático por `requestAnimationFrame` para que toda simulación, temporizadores de arranque/cuentas y `tickReto` avancen **únicamente** mediante `__maquinitas.paso(ms)`, manteniendo el render activo.
2. **Objeto global `window.__maquinitas` (`§2`):** disponible antes de terminar la carga inicial con `estado()`, `paso(ms)`, `abrir(cartucho, modo = '1J')`, `menu()`, `paleta()`, `entrada(jugador, boton, presionado)` (con retención mínima de `1` tick ante pulsaciones fugaces), `juego()` y `reto()`.
3. **APIs por cartucho (`§§3–5`) y de reto (`§6`):** exponen `estado()` con las claves exactas del contrato y `fixture(nombre, ...args)` para pruebas deterministas aisladas.
4. **Selectores DOM `data-testid` (`§7`):** `consola`, `marco-pantalla`, `pantalla`, `crt`, `btn-arriba`, `btn-abajo`, `btn-izquierda`, `btn-derecha`, `btn-a`, `btn-b`, `btn-start`, `btn-sonido`, `btn-menu`, `opt-crt`, `opt-movimiento`, `ayuda`, `btn-ayuda`, `btn-crear-reto`, `reto-codigo`, `btn-copiar-enlace`, `input-codigo`, `btn-cargar-codigo`, `reto-estado`, `anuncio`, `aviso-almacenamiento`, `aviso-2j-teclado`.


