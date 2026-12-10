# Arquitectura · Sin Conexión

Una sola fuente de verdad: el motor devuelve valores, el controlador sustituye su estado vigente y la vista lo proyecta. El navegador no decide física ni aleatoriedad. El mismo controlador sirve para RAF y para el evaluador; cambia quién le entrega tiempo y entradas, no el algoritmo.

## Mapa de archivos del constructor

| Archivo | Responsabilidad |
|---|---|
| `package.json`, `tsconfig.json`, `index.html` | Stack del PRD; script de build Vite, `strict: true`, un punto de entrada estático y título `Sin Conexión \| Runner`. Usar CSS importado desde la entrada; sin rutas de red, imports dinámicos, fuentes descargadas ni plugin de empaquetado. |
| `src/main.tsx`, `src/App.tsx`, `src/styles.css` | Montar React; crear y desmontar una instancia del controlador por montaje, exponer API y conectar canvas, HUD, botones y eventos. CSS responsive y tema. |
| `src/engine/random.ts` | Transformación pura de una palabra uint32 a la siguiente palabra y muestra mulberry32. |
| `src/engine/runner.ts` | Exportar exactamente los tipos e interfaces de §3 y las firmas `nuevo(semilla: number, record: number): Estado`, `paso(e: Estado, ms: number, entrada: Entrada): Estado`; generar, desplazar y colisionar sin React, DOM, reloj ni almacenamiento. |
| `src/controller.ts` | Parsear parámetros, coordinar fases, reloj real, entrada acumulada y persistencia. Adaptadores de teclado/puntero, RAF y API delegan aquí; tipar `Window.__juego` y limpiar listeners/API/RAF al desmontar. |
| `src/render/scene.ts` | Dimensionar y pintar el canvas a partir de estado y tamaño CSS; no avanzar la partida. |
| `src/share/card.ts` | Recibir instantánea de fin, dibujar y descargar la tarjeta sin modificar el juego. |
| `DISENO.md` | En la raíz del producto: publicar la ficha de diseño de este plan en español, no una copia del PRD. |

## Datos y motor (R03–R04)

`Estado`: `fase` (`inicio|jugando|pausa|fin`), `semilla`, `t` en ms jugados, `distancia` en u, `puntaje`, `record`, `velocidad` en u/s, `y` (altura de pies), `vy`, `agachado`, `obstaculos` en orden ascendente de x. Cada obstáculo lleva `tipo` (`suelo|aire`), `x`, `ancho`, `alto`, `base`. `Entrada` admite `saltar?` y `agachar?` booleanos. Conservar números JS sin redondeo intermedio salvo las operaciones expresas.

El valor creado por el motor lleva además dos campos numéricos internos, `proximaX` y el acumulador `a`. Conservarlos en cada copia/actualización de fase, nunca reconstruirlos desde los obstáculos. Usar un subtipo interno de `Estado` y un estrechamiento tipado al entrar en `paso`; el controlador solo le entrega valores procedentes del motor, no instantáneas públicas. Evita un generador mutable global: dos ramas del mismo estado deben producir la misma continuación sin interferirse.

Leer `seed` con `parseInt(valor, 10)`; si no resulta entero ≥0 (incluida ausencia), elegir `Date.now() % 2147483647` una sola vez. Conservar esa semilla pública; solo `a` se inicializa a `semilla >>> 0`. `nuevo` fija fase inicio, récord recibido, `t = distancia = puntaje = y = vy = 0`, `velocidad = 300`, `agachado = false`, lista vacía, `proximaX = 700`. No generar obstáculos hasta el primer avance.

`paso` recibe el delta entero **o fraccional** de la llamada, no un número de frames. Si no está jugando, devolver sin cambios. Trabajar con copia propia de los datos que cambien (incluidos obstáculos); mientras quede tiempo y siga jugando tomar `min(16, restante)` ms y convertir a `dt` segundos. No truncar el último tramo ni limitar el delta total. Por tramo:

1. Asignar `agachado = !!entrada.agachar && y === 0`. Solo en el primer tramo, si se pidió salto, está en suelo y no agachado, fijar `vy = 900`. Un intento en el aire se pierde; no reservarlo para aterrizaje.
2. Si `y > 0 || vy > 0`, primero `vy -= 2700 * dt`, luego `y += vy * dt`. Si `y <= 0`, fijar `y = vy = 0`.
3. `t += dt * 1000`; `velocidad = min(900, 300 + 12 * (t / 1000))`. Calcular `d = velocidad * dt` con la velocidad **nueva**.
4. `distancia += d`; restar `d` a cada x y a `proximaX`; eliminar solo si `x + ancho < 0`. Actualizar `puntaje = floor(distancia / 25)`.
5. Mientras `proximaX <= 1100`, extraer exactamente `r0`, `r1`, `r2`, en ese orden, aun si el tipo o tamaño está predeterminado. Cada extracción: `a = (a + 0x6D2B79F5) >>> 0`; `z = Math.imul(a ^ (a >>> 15), a | 1)`; `z ^= z + Math.imul(z ^ (z >>> 7), z | 61)`; muestra `((z ^ (z >>> 14)) >>> 0) / 4294967296`. Conservar `a`, no `z`. Si `puntaje >= 100 && r0 < 0.3`, aire `(ancho, alto, base) = (46, 24, 38)`; si no, suelo `(26 + 17*k, 40 + 8*k, 0)` con `k = floor(3*r2)`. Añadir al final en la x actual de `proximaX`; después incrementar `proximaX` en `velocidad * (0.9 + 0.7*r1)`. Sin `Math.random`.
6. Para cada obstáculo, colisión si y solo si `80 < x + ancho && 124 > x && y < base + alto && y + h > base`, con `h = agachado ? 30 : 60`. Si hay choque, fase fin y `record = max(record, puntaje)`; no procesar el resto del delta. La geometría del dibujo no interviene.

## Control, entrada y persistencia (R05–R07, R11)

Mantener fuera del motor: salto pendiente (booleano), fuentes de agachado sostenidas, gesto activo, timestamp del último RAF y del choque. Al cruzar jugando→fin registrar `performance.now()` en ese instante y escribir el récord **una vez por partida**, aunque no haya aumentado. Al cargar, leer `localStorage.getItem('sin-conexion:record')`: solo texto que cumpla `/^\d+$/` se convierte en número decimal; en otro caso 0 (sin `trim` ni aceptación de prefijos). Escribir en la misma clave como entero decimal en texto.

| Fase actual | Señal → efecto |
|---|---|
| inicio | Saltar → jugando, sin impulso. Resto sin efecto. |
| jugando | Saltar → marcar pendiente. P/Escape → pausa. En modo normal también `window.blur` o `document.visibilitychange` a oculto → pausa, nunca alternar por foco. |
| pausa | P/Escape o saltar → jugando, sin impulso ni avance por el tiempo pasado en pausa. |
| fin | Saltar → ignorar si `performance.now() - instanteChoque < 400`; desde 400 inclusive, reiniciar. Botón `Nueva partida` → reinicio inmediato en ambos modos. Pausa no hace nada. |

Reinicio = `nuevo(semilla, record)` con fase jugando, incluido reinicio del PRNG. Consumir siempre la pulsación de transición: vaciar salto pendiente, cancelar gesto/agachado anterior y reanclar el reloj al entrar en juego, sin trasladar deltas de fases inactivas. En modo real, cada RAF entrega el delta real desde la referencia anterior al único `paso` que lo subdivide; combinar el salto pendiente con el pedido explícito mediante OR y consumirlo una vez, muestrear el agachado en todos los subpasos. Pintar también cambios de fase sin avance.

Teclado: `keydown` no repetido para Espacio/↑/W y P/Escape; mantener por separado ↓ y S hasta sus `keyup`. Prevenir scroll en controles de juego; no capturar la activación de un botón enfocado como salto del canvas. Clic de ratón en canvas emite una acción de salto. Para táctil usar Pointer Events con captura, un puntero primario, coordenadas en px CSS y `touch-action: none`: guardar origen en down, marcar si la distancia al origen alguna vez supera 20 px, activar agachado al deslizar hacia abajo más de 20 y mantener hasta up/cancel. En up solo emitir salto/transición si todo el recorrido se mantuvo dentro del umbral; cancel nunca emite salto. No combinar tap y clic sintetizado: discriminar el clic de ratón de la activación táctil ya tratada. Botones separados del canvas, sin propagación a salto.

Manual solo si `manual=1`: instalar `window.__juego` al montar, sin RAF que avance ni listeners físicos de juego o foco; el botón `Nueva partida` sigue disponible en `fin`. `tecla('saltar'|'pausa')` usa la tabla; `paso(ms, entrada = {})` aplica inmediatamente el mismo paso, incluye salto pendiente y toma `agachar` de la entrada. `estado()` siempre proyecta un objeto plano **nuevo**, array nuevo y copias planas nuevas de cada obstáculo, sin exponer los internos. Publicar el estado vigente antes de devolver el control, y redibujar al cambiar, incluso sin RAF. En normal ofrecer solo `estado()`; en ambos modos `data-fase` y `data-puntaje` del canvas se actualizan con el mismo estado que se pinta. No usar React como cola de física: un ref conserva la instancia, React proyecta el HUD y las acciones; una lectura inmediata de la API no espera al próximo render.

## Pantalla y descarga (R08–R10)

Canvas a ancho disponible, `max-width: 1100px`, proporción CSS 3:1. En móvil sin padding lateral ni borde que reste ancho útil: marco visual interior; a 390 px debe medir 390×130. Al cambiar tamaño o DPR, ajustar bitmap a tamaño CSS por DPR (redondear al píxel físico), restablecer transformaciones y pintar. Proyectar 1100 u horizontales al ancho CSS, igual escala vertical, suelo a 300 u desde arriba; invertir y para los pies y bases. Recortar cada figura a su caja de mundo (incluidos trazos/alas/animación), sin sombras salientes. Fondo, reflejos y plantas son decorativos, no obstáculos.

Usar HTML para todo texto de juego, no texto escalado con el mundo. Etiqueta superpuesta al canvas sin interceptar puntero, de ancho acotado: inicio `Pulsa espacio o toca para correr`, pausa `Pausa`, fin `Sin conexión`; en jugando ocultarla. HUD siempre debajo con `Puntaje <n>` y `Récord <n>` (este último `data-testid="record"`). Instrucción literal `Espacio / ↑ saltar · ↓ agacharse · P pausa`. Botón `Compartir puntaje` (`compartir`) siempre presente, deshabilitado salvo fin; `Nueva partida` (`nueva-partida`) visible en fin. A 390 px: HUD en primera fila bajo el canvas, instrucción y acciones debajo, cada botón ocupa una fila completa; texto ajustable sin colisiones ni desbordamiento. No hay audio ni botón `Silenciar`.

En fin, `card.ts` toma los valores de la misma instantánea visible. Canvas separado de **1080×1080 píxeles**, sin multiplicación por DPR. Etiqueta botánica centrada con márgenes de 80 px: cinco renglones con `fillText`: `Sin Conexión`, `Puntaje <puntaje>`, `Récord <record>`, `Semilla <semilla>` y `Cada salto deja una hoja.`. Medir cada línea con `measureText`, reducir fuente hasta caber en el ancho interior y separar las líneas en altura. Exportar como `image/png`, descargar vía enlace con `download="sin-conexion-<puntaje>.png"` y liberar la URL de objeto tras iniciarse la descarga.

### Ficha para `DISENO.md` (raíz, una página)

**Concepto.** A media mañana, Brote corre entre los bancales de un invernadero y convierte cada carrera en una etiqueta de jardín.

**Personaje y lectura del peligro.** Brote tiene cuerpo de maceta de barro, ojos de punto y dos hojas dibujadas con curvas; al agacharse pliega las hojas dentro de la silueta baja. Las macetas apiladas nacen del suelo y se saltan. Los abejorros de cuerpo amarillo polen `#E9C46A` y franjas `#24352B` dejan una franja libre para pasar agachado. La silueta distingue las dos maniobras incluso sin color. Gotas y etiquetas con punta enmarcan la tarjeta, no la pista; nada imita a un juego de navegador.

**Luz y materiales.** Fondo papel `#F4EFE3`, superficies `#FFFDF7`, tinta `#24352B` y texto secundario `#5E6F62`. Cielo degradado de `#DDEFE6` a `#F4EFE3`, estructura de vidrio `#9CC5B4` con borde `#5E8F7C`, plantas lejanas `#BFD8C2`: el fondo de bajo contraste deja destacar a Brote. Verde hoja `#2F7D4F` para foco y botón principal con texto `#FFFDF7`; terracota `#C8693B` para barro y contorno secundario, con texto oscuro. Rojo `#B8432F` señala la derrota. Sin series de niveles ni paletas adicionales.

**Interfaz.** Títulos Georgia, `"Times New Roman"`, serif; controles system-ui, -apple-system, `"Segoe UI"`, sans-serif. Etiquetas claras opacas para conservar contraste ≥4,5:1; todo texto de interfaz ≥12 px a 390 px. Bordes de 2 px, radio 12 px y sombra `rgba(36, 53, 43, 0.12)`. La tarjeta repite la etiqueta de jardín y su frase para que el resultado se reconozca fuera del juego. Todo se dibuja con canvas o CSS y fuentes del sistema.

## Decisiones de alcance y entrega

Descartados motores externos y física por frame fijo: incumplirían el stack o alterarían los deltas del modelo. HUD en HTML en vez de letras en unidades del mundo para mantener legibilidad táctil y récord observable. Sin audio, imágenes, service worker ni dependencias de estilo: no son necesarios para correr localmente. El constructor entrega `dist/` empaquetable; **no** implementa un empaquetador ni instala otro navegador. El gate se hace en WSL; el ensayo independiente en Windows sobre el paquete congelado corresponde al orquestador.
