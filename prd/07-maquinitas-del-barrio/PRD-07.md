# PRD 07 · Las Maquinitas del Barrio (v2.0, adaptada al programa de fábricas)

**Versión:** v2.0 · **Fecha:** 2026-12-09 · **Origen:** `PRD-07-original-microferia16.md` (v1, "MICROFERIA 16"), revisado
tras la revisión adversarial de Codex (ver §16).
**Tipo:** benchmark de fábrica autónoma + consola retro con tres juegos originales en un solo HTML.
**Clasificación:** **REQ** requisito; **PROP** decisión operativa para quitar ambigüedad; **PEND** por verificar fuera de la
fábrica.

---

## 0. Resumen

**Qué:** una consola de videojuegos ficticia, **Las Maquinitas del Barrio**, que vive en un solo `index.html`: carcasa de
consola con pantalla CRT, cruceta, botones A, B, START y SONIDO, y tres cartuchos originales:

| Cartucho | Género (solo género) | Modos |
|---|---|---|
| **CALLE BRAVO** | pelea lateral por tramos (beat'em up) | 1J, 2J cooperativo simultáneo, reto |
| **ACRO-POP** | acróbata en lona que revienta globos que se escapan hacia el cielo | 1J, 2J por turnos, reto |
| **CANICAZO** | canicas en un círculo de tiza: apuntar, cargar fuerza y sacar canicas | 1J, 2J por turnos, reto |

**Para qué:** recuperar la sensación de las consolas de 8 bits de la infancia (abrir y jugar en menos de un minuto, solo o
con alguien al lado) y medir si una fábrica de IA logra **sensación de juego**, no solo reglas.

**Terminado significa:** (1) el proyecto pasa el gate de §7 y produce un único bundle que el orquestador empaqueta en un
`index.html` offline; (2) los tres juegos se juegan de principio a fin en sus modos; (3) se cumple el contrato observable
de `ACEPTACION.md` y los criterios AC de §10; (4) cero nombres de juegos, personajes, consolas o empresas comerciales.

## 0.1 Adaptación al programa de fábricas (manda sobre el resto si hay conflicto)

1. **Stack:** TypeScript estricto + Vite 5 (`vite` y `typescript` 5 como únicas dependencias de desarrollo; **sin
   dependencias de runtime**, sin motores). Gate: `npm install && npx tsc --noEmit && npm run build`. Un solo bundle JS
   (sin `import()` dinámico). Todo el arte y el audio se generan con código.
2. **Contrato de pruebas:** `ACEPTACION.md` fija `?seed=`, `?manual=1` y el objeto `window.__maquinitas`.
3. **Reto por enlace (reemplaza al duelo en línea de la v1):** la v1 dependía de una capacidad de sala de una
   plataforma concreta, imposible de verificar en la fábrica, y un duelo "en vivo" entre dos ventanas del mismo equipo
   no es jugable (solo una tiene el teclado). La v2 define un **reto asíncrono sin red**: el enlace o código lleva el
   cartucho y la semilla; cada uno juega 60 s en su dispositivo y comparan con un código de resultado (§5.4).
4. **Evidencias:** `docs/DECISIONS.md`, `docs/QA_REPORT.md`, `docs/ORIGINALIDAD.md`, `docs/FACTORY_RUN.md`.

## 1. Objetivo y no-objetivos

**Objetivo:** nostalgia inmediata y cero fricción. **No-objetivos:** cuentas, tienda, anuncios, analítica, chat,
matchmaking, servidor, cooperativo en línea, gamepad físico, más de 2 jugadores.

**Referencias de inspiración (solo género y época):** listas de videojuegos vintage de la infancia, beat'em ups
cooperativos de dos jugadores y pelea lateral de 8 bits. **No se recrea ningún juego concreto**: ni nombres, personajes,
escenarios, niveles, sprites, melodías ni estructura de niveles reconocible. En particular, ningún cartucho es un cruce de
carretera y río, ni usa filas de nidos, troncos o tortugas.

## 2. Usuario y caso principal

Adulto nostálgico en escritorio o móvil. En menos de 1 minuto: enciende (la consola arranca sola), elige cartucho, elige
modo, juega. Con alguien al lado: 2J en el mismo teclado. Con un amigo lejos: le pasa el enlace del reto; los dos juegan
la misma partida sembrada de 60 s y comparan puntajes con un código de resultado.

## 3. Alcance priorizado

| ID | Requisito | Prioridad | AC |
|---|---|---|---|
| F-01 | Carcasa de consola con nombre visible, pantalla 320×240 escalada en enteros, CRT | DEBE | AC-01, AC-02 |
| F-02 | Arranque, selector de cartuchos y de modo, ayuda de controles | DEBE | AC-03 |
| F-03 | Look & feel 8 bits medible: paleta BARRIO-16, fuente bitmap, 4 voces de audio | DEBE | AC-04, AC-05 |
| F-04 | CALLE BRAVO | DEBE | AC-06, AC-07 |
| F-05 | ACRO-POP | DEBE | AC-08, AC-09 |
| F-06 | CANICAZO | DEBE | AC-10, AC-11 |
| F-07 | Controles independientes para 2 jugadores | DEBE | AC-12 |
| F-08 | Reto por enlace de 60 s con código de resultado | DEBE | AC-13, AC-14, AC-15 |
| F-09 | Audio sintetizado con mute persistente | DEBE | AC-16 |
| F-10 | Récords locales con respaldo | DEBE | AC-17 |
| F-11 | Pausa y auto-pausa al perder foco | DEBE | AC-18 |
| F-12 | Táctil: botones de la consola y arrastre en ACRO-POP | DEBE | AC-19 |
| F-13 | Accesibilidad: movimiento reducido, sin destellos repetidos, foco visible | DEBE | AC-20 |
| F-14 | Determinismo, offline, consola limpia, originalidad | DEBE | AC-21, AC-22 |
| F-15 | Gamepad, 4 jugadores, niveles extra, duelo en vivo por red | NO | — |

## 4. Consola y look & feel (F-01, F-02, F-03)

**4.1 Carcasa (REQ).** La página es una consola: cuerpo con el texto **LAS MAQUINITAS DEL BARRIO** visible, ranura con el
cartucho insertado, pantalla con marco, cruceta, A, B, START y SONIDO dibujados como piezas físicas (HTML/CSS). `<title>`
contiene "Las Maquinitas del Barrio". En escritorio la carcasa es horizontal; en móvil vertical la pantalla va arriba y
los controles abajo, sin solaparse.

**4.2 Pantalla (REQ).** Canvas lógico de 320×240. Se escala al mayor múltiplo entero que quepa (mínimo 1×), con
`image-rendering: pixelated` y sin suavizado. Scanlines y viñeta van en una **capa superpuesta fuera del canvas**
(el contenido del canvas no se altera); se pueden apagar con `opt-crt`.

**4.3 Paleta BARRIO-16 (PROP).** 16 colores propios, fijos, expuestos en `__maquinitas.paleta()`. Todo píxel del canvas
pertenece a la paleta. Cada sprite usa como máximo 3 colores más transparencia. Personajes de 16×24 a 16×32 px lógicos.

**4.4 Texto (REQ).** Fuente bitmap propia de 3×5 o 5×7 dibujada con rectángulos; nada de `fillText` ni fuentes del sistema
en el canvas. Español sin tildes al dibujar en el canvas (las tildes sí van en el HTML).

**4.5 Audio (REQ).** WebAudio con el modelo de 4 voces de las consolas de 8 bits: 2 de pulso (`square`), 1 triángulo
(`triangle`) y 1 de ruido (búfer de ruido blanco). Nunca más de 4 voces sonando a la vez; sin archivos de audio. Música
original por cartucho (bucle de al menos 8 compases) y efectos para cada evento de juego. Ninguna melodía conocida.

**4.6 Arranque y menú (REQ).** Al cargar: logo "LAS MAQUINITAS DEL BARRIO" con un tono de encendido, 1,5 s (cualquier botón
lo salta) → selector con los 3 cartuchos dibujados como cartuchos con su etiqueta. ◀▶ elige; A "inserta" (animación de
0,4 a 0,8 s) → selector de modo ▲▼ (1J, 2J, RETO) → A → cuenta "PREPARADOS" de 1,4 s → juego. Fin de partida →
resultados (puntaje, récord, "NUEVO RECORD" si aplica; el mismo texto se anuncia en una región accesible) → A repite, B vuelve al selector. ESC o el botón de menú vuelven al
selector desde cualquier estado.

**4.7 Sensación de juego (REQ, medible en §10 y en la revisión visual §9.3).** Una acción responde en el tick siguiente a
la pulsación; los personajes tienen al menos 2 cuadros de caminata y 1 de golpe; los golpes conectados congelan la acción
4 ticks (*hitstop*) y empujan; el daño recibido da 1,3 s de invulnerabilidad con parpadeo; la pantalla tiembla ±2 px en
golpes fuertes salvo con movimiento reducido; cada evento con efecto visual y sonoro.

## 5. Especificación funcional

**Común.** Simulación a 60 Hz con paso fijo, independiente de la frecuencia de render. Todo azar del juego usa el PRNG
sembrado (mulberry32). La semilla de un reto nuevo sale de `crypto.getRandomValues`; dentro de la partida, solo el PRNG.

### 5.1 CALLE BRAVO (pelea lateral por tramos)
Escenario original de barrio en 3 tramos que se alternan cíclicamente (mercado, cancha, azoteas); al completar las bajas de
un tramo aparece "SIGUE ▶" y la pantalla se desplaza 320 px en 1 s. Suelo en y=204. Jugador: 5 corazones, 95 px/s, salto
con ▲ (vy −250, g 800). A = puñetazo (0,28 s, golpea a 0,08 s, alcance 20, daño 1). B = patada (0,42 s, golpea a
0,16 s, alcance 28, daño 2, mayor empuje). Un golpe alcanza solo si |Δy suelo| < 26. Enemigos: *matón* (2 PV, 38 px/s,
+100), *rápido* (1 PV, 72 px/s, +150, desde t=10 s), *bruto* (5 PV, 26 px/s, +300, desde t=25 s), *jefe de tramo* (14 PV,
46 px/s, +1000, a las 10 bajas y luego cada 12; +2 PV por cada 20 bajas). Entran por ambos lados; caminan hacia el jugador
vivo más cercano, se detienen en su alcance, avisan con destello de 0,28 a 0,6 s y golpean. Tope de enemigos =
2 + min(3, t/25) + (jugadores − 1). Intervalo de aparición = max(0,7, 2,3 − 0,02·t) s. Bruto y jefe sueltan *churro*
(cura 1, dura 8 s). Bajas por tramo: 8. Fin: todos los jugadores a 0. Puntaje para quien dio el golpe final. 2J
cooperativo simultáneo con puntajes separados; los jugadores no se dañan entre sí.

### 5.2 ACRO-POP (globos que suben y un acróbata en lona)
Feria de barrio de noche: los globos se escapan hacia el cielo y el acróbata, rebotando en una lona que llevan dos
ayudantes, debe reventarlos antes de que se pierdan. **No hay filas fijas de globos ni puntaje por fila.**
- **Física del acróbata:** gravedad 520 px/s². Lona (ancho 48 / 40 / 32 según oleada 1-3 / 4-6 / 7+) en y=216, 280 px/s
  con teclas o hasta 600 px/s siguiendo al puntero. A lanza: vy = −420. Rebote solo si vy > 0 y cruza el borde superior de
  la lona: vy = −(420 + 5·min(oleada − 1, 4)); vx = clamp(0,35·vx + 170·off, ±220), con off ∈ [−1, 1] la posición
  relativa del impacto; si |off| < 0,08 y vx ≈ 0, vx = ±20. Techo y=30 (vy = |vy|·0,6), paredes en x=14 y x=306. El
  acróbata atraviesa los globos y los revienta al tocarlos.
- **Globos:** de 10×12, nacen bajo la pantalla (y=244) en x ∈ [24, 296] elegida con el PRNG y suben a
  18 + 3·(oleada − 1) px/s (máximo 45), oscilando ±6 px en x con periodo 2 s. Color con el PRNG entre rojo, azul y
  amarillo. Aparece uno cada max(0,6, 1,6 − 0,1·(oleada − 1)) s. Desde la oleada 3, uno de cada 6 es **pesado** (2
  impactos). Desde la oleada 5 cruza una **nube** de 24×10 a 40 px/s a una altura del PRNG entre y=60 y y=140; tocarla deja
  vy = +120 (empuja hacia abajo).
- **Público:** barra de 10. Un globo cuyo borde inferior pasa y=30 se escapa y resta 1. Con la barra en 0 se pierde una
  vida y la barra vuelve a 10. Cada oleada empieza con la barra en 10.
- **Oleada:** termina al reventar la cuota de 12 + 4·(oleada − 1) globos; los globos en pantalla desaparecen, +100 × vidas,
  y la siguiente arranca con el acróbata sobre la lona.
- **Puntos:** globo 10 (pesado 30) × racha (la racha sube 1 por globo y tiene tope ×8; se reinicia al tocar la lona).
  **Combo de color:** 3 globos seguidos del mismo color sin tocar la lona dan +50.
- **Vidas:** 3; vida extra a 5000 y 15 000 (máximo 5). Caer al piso cuesta una vida; tras perderla el acróbata vuelve a la
  lona y espera A. 2J: turnos según §5.5; un globo que sube no se detiene durante el cambio de turno (la oleada sigue).

### 5.3 CANICAZO (canicas en un círculo de tiza, reemplaza a PASO LOCO)
Vista cenital de una vereda con un círculo de tiza de centro (160, 120) y radio 80. Canicas de radio 4; la **tirita**
(canica del jugador) tiene radio 5 y masa 1,5 (las demás, 1).
- **Apuntar:** la tirita se coloca sobre la raya y = 222, x ∈ [20, 300]; ◀▶ la mueven a 80 px/s; ▲▼ giran la mira entre
  −160° y −20° a 90°/s (la mira es una línea punteada de 24 px).
- **Cargar y tirar:** mantener A carga la fuerza p de 0 a 1 en 1 s y vuelve a 0 (vaivén), con barra visible; al soltar,
  la tirita sale a v = 60 + 300·p px/s.
- **Física:** desaceleración por roce de 120 px/s²; choques elásticos entre círculos según masas; bordes del campo
  x ∈ [8, 312], y ∈ [24, 232] con restitución 0,7; 4 subpasos por tick. El tiro termina cuando todas las rapideces son
  menores que 2 px/s.
- **Ronda n:** 6 + 2·(n − 1) canicas (máximo 14) colocadas con el PRNG dentro del círculo, separadas al menos 10 px.
  Tiros disponibles = ceil(0,75 · canicas) + 2. Desde la ronda 3, una canica de vidrio dorada de 300 puntos; desde la 4,
  1 tapita fija (radio 6, inamovible) por cada 2 rondas, hasta 3.
- **Puntos:** al terminar el tiro (todo en reposo), cada canica cuyo centro quedó fuera del círculo se retira y da 100
  (la dorada, 300); ordenadas de menor a mayor `id`, la segunda del mismo tiro vale ×2, la tercera ×3, etc. Durante el
  tiro, las canicas fuera del círculo siguen chocando. Si la tirita termina en reposo dentro del círculo: "TE QUEDASTE", −50 (mínimo 0). Limpiar el círculo:
  +50 por tiro sobrante y ronda siguiente. Sin tiros con canicas en el círculo: fin.
- **2J:** turnos alternados por tiro según §5.5, mismo círculo, puntajes y tiros separados.

### 5.4 Reto por enlace (60 s, sin red)
**Alfabeto** `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 símbolos, valor = posición 0..30); números en base 31, dígito más
significativo primero, con ceros a la izquierda. Cartucho: `B` = CALLE BRAVO, `A` = ACRO-POP, `C` = CANICAZO.
**Verificador** de una carga útil `c₀…cₙ`: `(Σ (i + 1)·valor(cᵢ)) mod 961`, escrito con 2 símbolos.

| Código | Formato | Ejemplo (semilla 123456789, puntaje 4321) |
|---|---|---|
| Reto | `MQ-` + cartucho (1) + semilla (7) + `-` + verificador (2) de cartucho+semilla | `MQ-BAEKYDAC-GC` |
| Resultado | `MQR-` + cartucho (1) + semilla (7) + puntaje (5) + `-` + verificador (2) de cartucho+semilla+puntaje | `MQR-BAEKYDACAAESP-VM` |

- Semilla de 0 a 4 294 967 295; puntaje de 0 a 10 000 000. Al leer un código se ignoran mayúsculas/minúsculas, espacios
  y guiones extra; cualquier otra cosa (largo distinto, símbolo fuera del alfabeto, verificador malo, número fuera de
  rango, cartucho desconocido) → "CODIGO INVALIDO", sin errores. El texto del código nunca se inserta como HTML.
- **Crear:** selector de modo → RETO → "CREAR RETO": se genera la semilla y se muestra el código del reto (en el canvas y
  en un campo seleccionable). A juega el reto.
- **Compartir (dos vías, ambas obligatorias):** (1) **el código**, que funciona en cualquier copia de la consola (la
  página publicada o el mismo `index.html` abierto en otro dispositivo): el amigo abre su consola, elige RETO y lo
  escribe; (2) **el enlace**, solo cuando la página se sirve por `http(s)`: `location.origin + location.pathname +
  "?reto=" + código`, con botón para copiar (con respaldo si el portapapeles falla). Abierta como archivo (`file:`), la
  consola no ofrece enlace y muestra "COMPARTE EL CODIGO". La URL pública de referencia es la galería del repositorio del
  experimento, donde se publica cada consola construida.
- **Aceptar:** abrir un enlace `?reto=<código>` lleva directo a la pantalla del reto ("A PARA JUGAR"); también se puede
  escribir el código en el campo de código.
- **Jugar:** reglas normales del cartucho con la semilla del reto, en 1J, durante **3600 ticks de partida** (60 s) o hasta
  perder todo; la pausa congela el reloj. Al terminar se muestra el puntaje y el **código de resultado**.
- **Primer intento:** solo el primer intento de cada reto en ese dispositivo es oficial; los siguientes se marcan
  "PRACTICA" y no cambian el resultado oficial. Los resultados oficiales se guardan (§7) hasta un máximo de 200; al
  pasar de 200 sale el más viejo y **su oficialidad caduca sin aviso**: la consola lo trata igual que un reto nunca
  jugado (el próximo intento vuelve a ser oficial). Sin almacenamiento disponible, la oficialidad dura lo que dure la
  página.
- **Comparar:** escribir en el campo el código de resultado del amigo. Si es del mismo reto y hay un resultado oficial
  propio: "GANASTE" / "PERDISTE" / "EMPATE" con ambos puntajes. Si es de otro reto: "ESE RESULTADO ES DE OTRO RETO". Si
  aún no jugaste ese reto: "JUEGA EL RETO PRIMERO".
- **Determinismo:** dos dispositivos con el mismo reto y las mismas entradas llegan al mismo puntaje y al mismo código de
  resultado.

### 5.5 Reglas comunes de 2J (vidas, turnos, fin y récord)
- **CALLE BRAVO (simultáneo):** cada jugador empieza con 5 corazones. Un jugador a 0 cae, parpadea 1 s y sale de la
  escena (los enemigos dejan de buscarlo); el otro sigue solo. Fin: ambos a 0. Un churro solo lo toma un jugador vivo.
- **ACRO-POP (turnos):** cada jugador empieza con 3 vidas y su propio puntaje, racha y umbrales de vida extra (5000 y
  15 000 sobre **su** puntaje, máximo 5). Empieza J1. Al perder una vida, el turno pasa al otro jugador **si le quedan
  vidas**; si no, sigue el mismo. Un jugador con 0 vidas no vuelve a jugar. Limpiar una oleada no cambia el turno; el
  bono de fin de oleada (+100 × vidas) es para el jugador activo con sus vidas. Fin: ambos con 0 vidas.
- **CANICAZO (turnos):** cada jugador empieza la ronda con los tiros de la ronda. Empieza J1 y se alterna por tiro; si
  al jugador al que le toca no le quedan tiros, tira el otro. Limpiar el círculo: ambos reciben +50 por cada tiro
  sobrante propio y la ronda siguiente arranca con tiros nuevos para ambos, empezando quien no tiró el último. Fin: los
  dos sin tiros con canicas en el círculo.
- **Resultados en 2J:** puntaje de cada jugador y "GANA J1", "GANA J2" o "EMPATE". El récord del cartucho se compara con
  el mayor puntaje individual. El modo RETO es siempre 1J.

## 6. Controles (F-07, F-12)

| Acción | Jugador 1 | Jugador 2 (solo en 2J) |
|---|---|---|
| Mover | W A S D | ← ↑ → ↓ |
| A | F | K |
| B | G | L |
| START | Enter | Enter |
| Menú | ESC | ESC |
| Sonido | M | M |

En 1J las flechas, `Z` (A) y `X` (B) también controlan al jugador 1. En 2J cada jugador solo responde a sus teclas,
también con teclas de ambos pulsadas a la vez. En los modos por turnos, el jugador activo usa sus teclas; el otro no
actúa. **Táctil:** los botones de la consola controlan al jugador 1 y, en los modos por turnos, al jugador activo. El 2J
simultáneo de CALLE BRAVO **requiere teclado**: en una pantalla táctil sin teclado detectado la opción aparece
deshabilitada con el texto "2J SIMULTANEO: USA TECLADO". En ACRO-POP, arrastrar sobre la pantalla mueve la lona.

## 7. Datos y decisiones técnicas

`localStorage`: `maquinitas.v1.retos` (arreglo JSON de hasta 200 `{ codigo, puntaje }` oficiales; al pasar de 200 sale
el más viejo), `maquinitas.v1.best.callebravo`, `maquinitas.v1.best.acropop`, `maquinitas.v1.best.canicazo` (enteros
≥ 0) y `maquinitas.v1.mute` ("0" o "1"). Todo acceso en `try/catch`; un valor corrupto se ignora. Sin otros datos. Sin
`fetch`, sin red, sin assets de terceros. `index.html` final ≤ 200 KB. Navegadores evergreen 2024 en adelante.

## 8. Plan de construcción por fases (siempre jugable)

| Fase | Entregable | Salida |
|---|---|---|
| F1 | Carcasa, pantalla, bucle fijo, entrada por jugador, fuente, paleta, arranque y menú | AC-01 a AC-05, AC-12 |
| F2 | ACRO-POP | AC-08, AC-09 |
| F3 | CANICAZO | AC-10, AC-11 |
| F4 | CALLE BRAVO | AC-06, AC-07 |
| F5 | Audio, récords, pausa, táctil, accesibilidad | AC-16 a AC-20 |
| F6 | Reto por enlace | AC-13 a AC-15 |
| F7 | Pulido de sensación de juego, originalidad, QA | AC-21, AC-22, §9.3 |

## 9. Protocolo de fábrica y evaluación

**Reglas para el agente:** no preguntar; ante ambigüedad elegir lo más simple, anotarlo en `docs/DECISIONS.md` y seguir.
No abrir, descargar ni imitar assets o código de juegos existentes. No cambiar valores de reglas de §5 ni el contrato de
`ACEPTACION.md`. Mejoras creativas permitidas si no tocan reglas, con interruptor y registro.

**9.2 Rúbrica (100):** conformidad funcional 35 (Must que pasan / total), estabilidad 20 (offline, consola limpia, 30 ciclos
sin fugas, determinismo, reto entre 2 contextos), look & feel y sensación de juego 20 (§9.3), autonomía 15, evidencia 5,
creatividad 5. ≥85 excelente; 70–84 aceptable; <70 insuficiente.

**9.3 Revisión visual a ciegas (por cartucho y para la consola, 5 criterios binarios cada uno):** (1) se lee como un juego
de consola de 8 bits de los 80-90 sin copiar ninguno; (2) HUD legible sin solapes a 1×, 2× y en móvil; (3) cada evento tiene
respuesta visual y sonora; (4) control responsivo y dificultad inicial practicable; (5) animaciones coherentes (caminata,
golpe, rebote, rodar de canicas). Consola: carcasa creíble, nombre visible, CRT, arranque, selector de cartuchos.

**9.4 Evaluador independiente (precondición de la corrida).** Antes de lanzar las fábricas se construyen, fuera del
checkout de la fábrica (`evaluador/`), una implementación de referencia, la suite de aceptación (unitarias y e2e en
Chromium, Python `unittest` + Playwright) y mutantes de la referencia. Se sella (`seal.json` con hashes de la suite y de los
documentos de producto) solo si: la referencia pasa todo, un build vacío falla y cada mutante es detectado. La fábrica
nunca ve la suite; ve este PRD y `ACEPTACION.md`. La suite corre contra el paquete congelado de cada candidato, servido (`dist/`) y empaquetado en el `index.html` único
abierto como `file:` (humo obligatorio, ver ACEPTACION); la
aceptación exige dos verdes seguidos y la revisión visual (§9.3). Tolerancias: posiciones ±2 px, tiempos ±1 tick, apogeo
y rangos según §5; las reglas discretas (puntos, vidas, conteos, códigos) son exactas. Familias de escenarios: una por fila
de §10. Si 3 o más fábricas fallan la misma prueba, se revisa primero el evaluador.

## 10. Criterios de aceptación

| ID | Dado / Cuando / Entonces |
|---|---|
| AC-01 | Abrir la página → se ven la carcasa con "LAS MAQUINITAS DEL BARRIO", la pantalla, la cruceta, A, B, START y SONIDO; `<title>` contiene "Las Maquinitas del Barrio"; ningún texto visible dice "MICROFERIA" |
| AC-02 | En 1440×900, 1280×720, 800×600, 390×844 y 375×667 → canvas 320×240 a escala entera, pixelado, sin controles fuera de la vista ni solapados; la capa CRT existe fuera del canvas y `opt-crt` la apaga |
| AC-03 | Arranque → selector de 3 cartuchos → ◀▶ cambia, A abre el selector de modo, A inicia; B y ESC vuelven; fin de partida muestra resultados y A repite |
| AC-04 | Capturas del canvas en el selector y en cada cartucho → todos los píxeles pertenecen a `paleta()` (16 colores); no se llama `fillText` ni `strokeText` en el canvas |
| AC-05 | Durante música y efectos → solo osciladores `square` o `triangle` y búferes de ruido; nunca más de 4 voces a la vez; ningún archivo de audio |
| AC-06 | CALLE BRAVO con fixtures → puñetazo y patada alcanzan según alcance y Δy; *hitstop* de 4 ticks al conectar; invulnerabilidad de 1,3 s tras daño; jefe a las 10 bajas; churro cura 1 |
| AC-07 | CALLE BRAVO con entradas guionadas 60 s, 1J y 2J → puntaje > 0, sin excepciones; misma semilla y entradas → mismo puntaje; al completar un tramo se desplaza al siguiente; en 2J con un jugador en 0 el otro sigue y la partida termina con ambos en 0 |
| AC-08 | ACRO-POP con lona centrada → apogeo del rebote entre 150 y 190 px sobre la lona; con fixtures: racha y su tope, combo de color, globo pesado de 2 impactos, escape que resta público, público en 0 que cuesta una vida, cuota que cierra la oleada con bono, vida extra |
| AC-09 | ACRO-POP 60 s con seguidor guionado → puntaje > 0; misma semilla → mismo puntaje. 2J: al perder una vida pasa el turno; si un jugador llega a 0, el otro juega todos los turnos siguientes; la partida termina solo con ambos en 0, en los dos órdenes posibles; resultados con ganador |
| AC-10 | CANICAZO con fixtures → canica sacada da 100 y la segunda del mismo tiro 200; tirita que queda dentro resta 50; el tiro termina con todas las rapideces < 2 px/s; tapita inamovible |
| AC-11 | CANICAZO → ronda 1 con 6 canicas y 7 tiros; limpiar pasa de ronda con bonificación; sin tiros con canicas termina. 2J: alterna por tiro, salta a quien no tiene tiros, termina con ambos sin tiros; resultados con ganador |
| AC-12 | 2J en CALLE BRAVO → las teclas de J1 solo mueven a J1 y las de J2 solo a J2, también pulsadas a la vez; en 1J las flechas mueven a J1; en táctil sin teclado el 2J simultáneo está deshabilitado con su aviso |
| AC-13 | Página A (servida por http en un origen) crea un reto; la página B, en **otro origen** y otro contexto sin almacenamiento compartido, lo recibe por el código escrito y también por el enlace copiado de A (adaptado al origen de B por el evaluador solo en el host); ambas juegan con las mismas entradas → mismo puntaje y mismo código de resultado; al escribir el resultado de B en A y el de A en B, ambas muestran la comparación correcta. Abierta como `file:`, no se ofrece enlace y se muestra "COMPARTE EL CODIGO" |
| AC-14 | Códigos con verificador malo, largo distinto, símbolos ajenos, números fuera de rango, cartucho desconocido o marcado HTML → "CODIGO INVALIDO" sin errores ni texto inyectado; resultado de otro reto → "ESE RESULTADO ES DE OTRO RETO"; minúsculas, espacios y guiones extra se aceptan |
| AC-15 | Si el jugador sobrevive, el reto termina exactamente a los 3600 ticks de partida; si pierde todo antes, termina en ese tick con su puntaje; en ambos casos la pausa no consume ticks. El segundo intento queda como "PRACTICA" sin cambiar el oficial; el oficial sobrevive a recargar; con 200 oficiales guardados, un reto nuevo expulsa al más viejo; tras recargar, reabrir el reto expulsado y uno nunca jugado se comportan igual (intento oficial, sin aviso) y los otros 200 siguen como "PRACTICA" |
| AC-16 | SONIDO alterna; con mute no se inicia ningún nodo de audio; el estado persiste al recargar |
| AC-17 | Récord mayor se guarda por cartucho y sobrevive a recargar; con `localStorage` bloqueado no hay errores y se avisa |
| AC-18 | START pausa y reanuda; al ocultar la página o perder el foco se pausa y se sueltan las teclas sostenidas (en un reto, el reloj de 60 s se congela) |
| AC-19 | Botones táctiles mueven y accionan; arrastrar en ACRO-POP mueve la lona |
| AC-20 | Con `opt-movimiento` no hay temblor de pantalla; ningún destello a pantalla completa se repite más de 3 veces por segundo; el foco de teclado es visible en los botones |
| AC-21 | 30 ciclos de entrar y salir de cada cartucho → sin listeners ni bucles duplicados; cero solicitudes de red; cero errores de consola |
| AC-22 | El bundle y los textos no contienen nombres de juegos, personajes, consolas ni empresas comerciales (lista del evaluador) |

## 11. Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Parecerse a un juego concreto | Género sí, estructura no (§1); CANICAZO reemplaza el cruce de carretera y río; lista negra en el evaluador; revisión visual a ciegas |
| "Se ve moderno" aunque las reglas pasen | Restricciones medibles: paleta de 16, escala entera, fuente bitmap, 4 voces, sprites de 3 colores |
| Desincronización o caída de red en el duelo | No hay sincronización en vivo: el reto lleva la semilla y cada uno juega solo; comparar es determinista |
| Trampa en el resultado | Fuera de alcance: el verificador detecta errores de tipeo, no fraude; es un juego entre amigos |
| Códigos hostiles | Lectura estricta con alfabeto, rango y verificador; nunca como HTML |
| Teclado compartido | Teclas sin solaparse por jugador; 2J simultáneo táctil deshabilitado |

## 12. Supuestos reversibles

| Tema | Decisión | Cómo revertirla |
|---|---|---|
| Jugar a distancia | Reto asíncrono por enlace | Un duelo en vivo exige un transporte de red y otro PRD |
| Tercer cartucho | CANICAZO | Reemplazar la entrada en la lista de cartuchos |
| Resolución | 320×240 | Constante de pantalla |
| Paleta | BARRIO-16 | Constante de paleta |
| Idioma | Español | Textos en el código |

## 13. Fuera de alcance
Cooperativo en línea, gamepad, 4 jugadores, guardado en servidor, cuentas.

## 14. Entregables
Proyecto con gate verde y documentos de §0.1. El orquestador genera el `index.html` único.

## 15. Prompt de arranque
"Construye Las Maquinitas del Barrio según PRD-07.md y ACEPTACION.md: consola en un solo HTML con CALLE BRAVO, ACRO-POP y
CANICAZO, 2J local con controles separados, reto por enlace con código de resultado, look & feel de 8 bits medible. No preguntes;
registra decisiones en docs/DECISIONS.md."

## 16. Cambios desde la v1 (revisión adversarial de Codex, 9 dic)

| Hallazgo | Resolución |
|---|---|
| [alto] PASO LOCO reproducía la estructura de un juego concreto de cruce (nidos, río, troncos, tortugas) | Reemplazado por CANICAZO (§5.3), con objetivo, disposición y progresión propios |
| [alto] El duelo podía desincronizarse; AC-09/10 no probaban 2 clientes | Ronda 2: se reemplaza por el reto asíncrono por enlace (§5.4), sin sincronización en vivo; AC-13 a AC-15 con 2 contextos |
| [medio] La marca seguía siendo MICROFERIA 16 | Renombrado en todo el documento, claves `maquinitas.v1.*`, AC-01 sobre el nombre visible |
| [medio] 2J sin controles independientes | Tabla de controles por jugador (§6) y AC-12 |
| [próximo paso] Criterios observables de look & feel | §4.2 a §4.7, AC-02, AC-04, AC-05, AC-20 y revisión visual §9.3 |
| Contrato de fábrica | TS + Vite, `window.__maquinitas`, `?seed`, `?manual`; se quita `?test=1` (lo reemplaza la suite independiente) |
| Ronda 2 [alto] `acepto` sin confirmación podía trabar la ronda | Desaparece el protocolo en vivo: no hay mensajes que perder |
| Ronda 2 [alto] La pausa por foco impedía el duelo entre dos ventanas | El reto se juega en un solo dispositivo; la pausa por foco se mantiene |
| Ronda 2 [alto] La suite sellada no estaba en el contrato | §9.4: suite independiente, sellado, tolerancias y familias de escenarios como precondición de la corrida |
| Ronda 3 [alto] El enlace no garantizaba que el amigo remoto pudiera abrir la consola | Dos vías: código (vale en cualquier copia) y enlace solo bajo http(s) con el origen real; AC-13 con dos orígenes |
| Ronda 3 [alto] Tope de 20 resultados contra "primer intento oficial" | Tope de 200 y caducidad explícita y visible al expulsar; AC-15 lo prueba |
| Ronda 3 [medio] AC-15 no contemplaba la derrota antes de 60 s | AC-15 separa sobrevivir y perder antes; la pausa no consume ticks en ambos |
| Ronda 4 [alto] Un reto vencido no se distingue de uno nunca jugado tras recargar | Se elimina el aviso de vencido: el expulsado se trata como nunca jugado; AC-15 lo prueba con recarga |
| Ronda 5 [alto] La suite verificaba `dist/` y no el `index.html` entregado | ACEPTACION: humo obligatorio sobre el HTML empaquetado bajo `file:`, con igualdad de puntajes contra `dist/` |
| Ronda 6 [alto] ACRO-POP 2J no definía el jugador eliminado ni el fin | §5.5 cierra vidas, turnos, fin y récord de 2J en los tres cartuchos; AC-07, AC-09 y AC-11 lo prueban |
| Ronda 7 [alto] ACRO-POP reproducía la estructura de un juego de circo concreto (filas de globos, puntaje por fila) | §5.2 rediseñado: globos que suben y se escapan, cuota por oleada, barra de público, combos de color, pesados y nubes; sin filas ni puntaje por fila |
| Evaluador ronda A [alto] Resultados sin ganador ni récord verificables | Región accesible `anuncio` con el texto de resultados (ACEPTACION §7); también ayuda a lectores de pantalla |
| Evaluador ronda A [medio] Escala medida contra una caja que depende del canvas | `marco-pantalla` independiente del canvas; en 1440×900 al menos 2× |
| Evaluador ronda A [alto] El reto podía seguir 1 s tras la derrota | ACEPTACION §9: el reloj y el puntaje quedan fijos en el tick de la derrota |
