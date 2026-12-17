# Notas de la suite de aceptación · PRD 07 «Las Maquinitas del Barrio»

Suite independiente (Python `unittest` + Playwright/Chromium). Juzga solo lo que fijan `PRD-07.md` y `ACEPTACION.md`.
Se escribió sin ver `evaluador/referencia/`. Todavía no se corrió contra la referencia: antes de sellar hay que correrla,
revisar cada falla contra el PRD (pauta 6) y confirmar que el build vacío y cada mutante de `../MUTANTES-PLAN.md` fallan.

## Cómo se corre

Igual que la de 06, desde la raíz del producto (el orquestador copia esta carpeta a `tests/`):

```
APP_DIST=<checkout>/dist python -m unittest discover -v -s tests/unit -p "test_*.py"
APP_DIST=<checkout>/dist python -m unittest discover -v -s tests/e2e  -p "test_*.py"
```

Cada prueba se asigna a un criterio por el `acNN` de su nombre. AC01 lo cubren las etapas de build.

| Archivo | Criterios | Qué cubre |
|---|---|---|
| `unit/test_contrato.py` | AC02, AC03, AC04, AC10 | stack, un bundle, sin `import()`, HTML empaquetado ≤ 200 KB, sin MICROFERIA, sin audio, sin red, lista negra |
| `e2e/test_consola.py` | AC03 | carcasa, título, escala entera en 5 tamaños, crt, arranque, selectores, ESC/menú, resultados |
| `e2e/test_look.py` | AC04 | paleta, píxeles ⊂ paleta(), sin fillText/strokeText, audio square/triangle/ruido y ≤ 4 voces, mute |
| `e2e/test_callebravo.py` | AC05 | alcance, Δy, hitstop, empuje, invulnerabilidad, física, enemigos, puntos, jefe, churro, tramos, tope, 60 s, 2J |
| `e2e/test_acropop.py` | AC06 | apogeo, rebote por oleada, lona, globos, racha, combo, pesado, público, cuota, vidas extra, 60 s, 2J por turnos |
| `e2e/test_canicazo.py` | AC07 | rondas, tiros, roce, fin del tiro, puntos, TE QUEDASTE, tapita, limpiar, fin, apuntar/cargar, 2J |
| `e2e/test_controles.py` | AC08 | teclas de J1/J2 separadas y simultáneas, 1J con flechas, turnos, táctil sin teclado, botones táctiles, arrastre |
| `e2e/test_reto.py` | AC09 | dos orígenes, código y enlace, comparación cruzada, códigos hostiles, 3600 ticks, derrota, pausa, PRACTICA, 200 |
| `e2e/test_robustez.py` | AC10 | récords, storage bloqueado/corrupto, START, foco, opt-movimiento, destellos, foco visible, 30 ciclos, tiempo real |
| `e2e/test_humo.py` | AC03..AC10 | humo sobre el `index.html` empaquetado abierto como `file:` |

Ayudantes: `e2e/apoyo.py` (plantilla del programa con dos cambios: `segundo_origen`/`contexto_aislado` y
`contexto_archivo`), `e2e/base07.py` (JS sobre `__maquinitas`, bots guionados y el algoritmo de códigos de §5.4) y
`e2e/empaquetado.py` (empaquetador del HTML único).

## Validación hecha sin la referencia

- `python3.12 -m py_compile` de todos los `.py`.
- Todo el JS embebido (constantes `*_JS`, `*_INIT`, las llamadas `fn("...")` y `self.js("...")`) se extrajo con `ast`
  y pasó `node --check` (192 fragmentos).
- El algoritmo de códigos reproduce los ejemplos de §5.4: `MQ-BAEKYDAC-GC` y `MQR-BAEKYDACAAESP-VM`.
- `unit/test_contrato.py`: pasa con un proyecto falso mínimo bien formado y falla entera en una carpeta vacía.
- La lista negra se pasó por los 151 `dist/` que hay hoy en `pilotos/*/rutas/*/producto` y `pilotos/*/evaluador/referencia`
  (incluidos bundles con React): cero coincidencias. Un primer intento marcó `r.type` como «R-Type»; se corrigió.
- La geometría del tiro que saca una canica por choque (`test_ac07_sacar_por_choque_y_te_quedaste`) se simuló en Python
  con integradores explícito y semi-implícito, 4 subpasos y bordes en 24 o 28: la canica sale para p entre 0,57 y 0,82; la
  prueba usa 0,65.

## Empaquetado del HTML único

`fabricas/html_unico.py` no se puede importar desde la suite: importa `fcntl` (no existe en el Python de Windows que corre
las etapas `unit` y `e2e`) y `comun`. `e2e/empaquetado.py` busca `fabricas/html_unico.py` subiendo desde la suite, desde
`APP_DIST` y en `FABRICAS_DIR`, y carga con `ast` solo sus piezas puras (`ETIQUETA`, `_local`, `_data_uri`,
`_embeber_recursos`, `_shim_fetch`, `construir`): es el mismo código que publica el producto. Si no lo encuentra, usa una
copia literal tomada el 9 dic 2026. `empaquetado.ORIGEN` dice cuál se usó (aparece en los mensajes de AC02 y del humo).
El archivo se escribe en el Temp del sistema (pauta 8) y se borra al terminar la clase.

## Supuestos (cada uno es una lectura del contrato donde no fija el detalle)

### Generales
1. **Tolerancias.** Posiciones ±2 px y tiempos ±1 tick (PRD §9.4), más el tick de respuesta ("responde en el tick
   siguiente", §4.7) y uno de muestreo cuando la medida se toma una vez por tick (pauta 4). Excepciones con fuente: apogeo
   del salto ±4 px y distancia del roce ±4 px (la integración de un tick a 60 Hz cambia el resultado en ~v·Δt/2).
2. **Reglas discretas exactas:** puntos, vidas, conteos, tiros, turnos, códigos y avisos.
3. **Lectura tras actuar.** Después de cada acción (fixture, `entrada`, tecla, `cargar`) se avanza al menos un tick antes
   de leer (pauta 1).
4. **Pantalla de modo.** El orden es 1J, 2J, RETO. Si `estado().modo` refleja la opción resaltada se usa para navegar;
   si no, se supone 1J resaltado al entrar.
5. **Menús con teclas de J1.** En selectores se usan A/D, W/S, F (A) y G (B), que valen siempre para J1.
6. **ACRO-POP** arranca cada partida y cada vida en `esperando`; la suite pulsa A para pasar a `jugando` cuando hace falta.
7. **Posiciones.** `x`/`y` de jugadores, enemigos, acróbata, globos y canicas son el centro (o el punto de referencia
   del objeto). `lona.x` se interpreta como centro; si tras `lanzarCentro` el acróbata está a `ancho/2` de `lona.x`, se toma
   como borde izquierdo (la prueba lo detecta sola).
8. **Fixtures en el reto.** `juego()` existe durante un reto y sus fixtures funcionan (se usan para terminar rápido o para
   sumar puntos en un intento oficial).
9. **`?reto=`** se combina con `&manual=1` (el evaluador agrega `manual` al enlace adaptado al origen de B).

### CALLE BRAVO
10. `fixture('enemigo', tipo, dx, dy)`: `dx > 0` es a la derecha de J1; el alcance se mide sobre la diferencia de `x`. El
    tipo `jefe` también se puede crear con la fixture (solo se usa en la prueba de temblor).
11. `fixture('herir', n)` puede respetar o no la invulnerabilidad: la suite hiere cada 5 ticks hasta llegar a 0.
12. Tramo: con 8 bajas aparece la fase `desplazando`, que dura 1 s (60 ±1 ticks). Por si el tramo pide avanzar, la prueba
    camina a la derecha mientras espera. La fixture `bajas` cuenta para el tramo y para el jefe; la baja que completa el
    conteo se da con un golpe real.
13. Jefe: puede tardar en entrar si el tope está lleno; mientras se espera, el bot pelea y recibe churros a sus pies si le
    quedan menos de 3 corazones (para que la partida no termine durante la espera). Se exige que no haya jefe antes de la
    baja 10 y que el primero tenga 14 PV.
14. Tope de enemigos: se cuentan solo los que no son jefe (el jefe puede o no ocupar lugar). El primer intervalo de
    aparición (t < 1 s) no se mide.
15. En 2J, un jugador en 0 puede quedar en `jugadores` con 0 corazones o desaparecer de la lista.

### ACRO-POP
16. Racha: el primer globo tras tocar la lona vale ×1; se observan solo los puntos sumados por globo (10, 20, …, 80, 80).
17. Combo: el tercer globo seguido del mismo color suma su valor + 50. No se prueba qué pasa con el cuarto.
18. `cuota` es la cuota total de la oleada (12, 16, …) y `reventados` lo ya reventado.
19. Globo pesado: tras el primer impacto el acróbata vuelve a cruzarlo y lo revienta (espera hasta 200 ticks).
20. Vida extra en 2J: la suite fija con `fixture('puntaje')` el puntaje del jugador activo y revienta un globo.

### CANICAZO
21. La fixture `canicas` acepta posiciones fuera del círculo; al terminar el tiro esas canicas se retiran y puntúan (la
    regla habla de dónde quedó el centro, no de quién la sacó).
22. Dorada desde la ronda 3: se acepta que esté dentro de las 6 + 2·(n − 1) canicas o aparte; los tiros pueden calcularse
    con cualquiera de los dos conteos.
23. Tapitas: ronda 4 exactamente 1; rondas siguientes entre 1 y 3; nunca más de 3.
24. "Si al que le toca no le quedan tiros, tira el otro" no es alcanzable con las reglas (ambos empiezan con los mismos tiros
    y se alterna por tiro): no se prueba.

### Reto
25. `reto().estado().codigo` y `codigoResultado` se muestran en forma canónica (`MQ-XXXXXXXX-YY`, `MQR-XXXXXXXXXXXXX-YY`).
26. `maquinitas.v1.retos` guarda `{codigo, puntaje}`; `codigo` se compara normalizado (sin guiones ni espacios, en
    mayúsculas). El orden del arreglo es de llegada: la prueba de 200 detecta si se agrega al final o al principio y espera
    la expulsión del extremo opuesto. Los 199 previos se siembran con `localStorage` antes de cargar la app.
27. `abrir(cartucho, 'RETO')` lleva a la pantalla del reto, donde `reto()` existe y `crear`/`cargar` funcionan.
28. Derrota anticipada: el reto termina en el tick de la derrota; se tolera hasta 1 s más por la caída y el parpadeo de
    §5.5 (61 ticks), nunca más allá ni hasta 3600.
29. `oficial` se lee tras `jugar()` y un par de ticks. Abandonar un intento con `menu()` no se usa para concluir nada.
30. Dos orígenes: el mismo host `127.0.0.1` en dos puertos distintos (orígenes distintos según la política de mismo
    origen). Se evita `localhost` porque en Windows puede resolver a `::1` y el servidor escucha en IPv4.
31. El portapapeles funciona con el permiso concedido al contexto; la prueba lee `navigator.clipboard.readText()`.

### Look & feel, accesibilidad y robustez
32. Paleta: todo píxel del canvas debe ser opaco (alfa 255) y de `paleta()` (§4.3 "todo píxel"). Se lee copiando el canvas
    1:1 a un canvas auxiliar (funciona también si el juego no usa contexto 2D con `preserveDrawingBuffer`).
33. Escala: el contenedor es el padre del canvas; se exige que `k + 1` no quepa en él.
34. Audio: se mide en tiempo real (sin `manual`) para no comprimir 10 s de juego en milisegundos. "Voces sonando a la vez"
    = solape de intervalos [inicio, fin) con `start(when)`, `stop(when)`, duración del búfer y `ended`; además se muestrea
    `estado().voces`. Se exige que el recorrido use al menos una vez `square`, `triangle` y un búfer (el modelo de 4 voces).
35. Temblor: se detecta como desplazamiento global de la imagen entre cuadros (±4 px) o cambio de la caja CSS o de los
    `transform` del canvas y sus ancestros. Con `opt-movimiento` no debe haber ninguno. La corrida sin la opción solo se
    informa (el PRD no dice qué golpe es "fuerte").
36. Destello a pantalla completa: un cuadro en el que más de la mitad de los píxeles se aclara más de 40 de luminancia.
37. Foco visible: los 8 botones de la carcasa se alcanzan con Tab y, enfocados, cambian contorno, sombra o borde.
38. "Teclado detectado" se provoca con `keyboard.press('Shift')`.
39. 200 KB = 204 800 bytes del HTML empaquetado en UTF-8.

### No observable por el contrato (no se prueba)
- El texto de ganador ("GANA J1", "GANA J2", "EMPATE") y "NUEVO RECORD" se dibujan en el canvas: solo se verifica que se
  llega a `resultados` con los puntajes correctos.
- Sprites de 3 colores, cuadros de 16×24 a 16×32 y melodías originales: quedan para la revisión visual (§9.3).
