# Plan de Tareas Verificables · Las Maquinitas del Barrio (`PRD-07`)

**Para el agente CONSTRUCTOR:** ejecuta las tareas en orden estricto (Fases F1 → F7 del `PRD §8`). No instales navegadores ni paquetes del sistema, no uses librerías externas de runtime (`dependencies` debe no existir o estar vacío; en `devDependencies` solo `typescript` y `vite`), y no menciones marcas, consolas, personajes ni juegos comerciales en ningún archivo del repositorio.

---

## Fase F1 · Cimientos, Carcasa, Motor Indexado, Entrada y Menús (`AC-01..AC-04, AC-12`)

### T-01 · Andamiaje del proyecto Vite 5 + TypeScript 5 estricto
- **Archivos destino:** `package.json`, `tsconfig.json`, `vite.config.ts`
- **Descripción:**
  - `package.json`: `"type": "module"`, scripts `"dev": "vite"`, `"build": "vite build"`, `"typecheck": "tsc --noEmit"`, y **únicamente** `"devDependencies": { "typescript": "^5.6.3", "vite": "^5.4.10" }`.
  - `tsconfig.json`: `"strict": true`, `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "bundler"`, `"noEmit": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.
  - `vite.config.ts`: `base: './'`, `build: { target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 100000, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } }`.
- **Cómo comprobarla:** ejecutar `npm install` y verificar que `package.json` solo contiene `typescript` y `vite` en `devDependencies` y cero `dependencies`.

### T-02 · Tipos globales, paleta `BARRIO-16`, PRNG y reloj entero a 60 Hz
- **Archivos destino:** `src/nucleo/tipos.ts`, `src/nucleo/paleta.ts`, `src/nucleo/prng.ts`, `src/nucleo/reloj.ts`
- **Descripción:**
  - Definir en `tipos.ts` todas las interfaces exactas de `ACEPTACION.md` §§2–6 (`EstadoConsola`, `EstadoCalleBravo`, `EstadoAcroPop`, `EstadoCanicazo`, `EstadoReto`, `MaquinitasAPI`).
  - Definir en `paleta.ts` los 16 colores `#rrggbb` en minúsculas de `BARRIO-16` (`plan.md §2.2`) y su tabla `Uint32Array(16)` en orden little-endian `0xFFBBGGRR`.
  - Implementar `createMulberry32(seed)` y `generarSemillaCripto()` (`crypto.getRandomValues`) en `prng.ts` (prohibido `Math.random()` en juego).
  - Implementar `RelojFijo` en `reloj.ts` con acumulador entero (`1 tick = 1_000_000` unidades, `delta = Math.round(ms * 60_000)`).
- **Cómo comprobarla:** `npx tsc --noEmit` sin errores; comprobar que `RelojFijo` produce `1` tick exacto con `1000/60`, `3` ticks exactos tanto con `paso(50)` como con `5 × paso(10)`, y `60` ticks con `60 × paso(1000/60)`.

### T-03 · Codificador/validador Base-31 del reto y persistencia resiliente
- **Archivos destino:** `src/nucleo/reto-codigos.ts`, `src/nucleo/persistencia.ts`
- **Descripción:**
  - En `reto-codigos.ts`: alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, codificación y decodificación de `MQ-` (cartucho 1 + semilla 7 + chk 2) y `MQR-` (cartucho 1 + semilla 7 + puntaje 5 + chk 2), verificador `(Σ (i+1)·valor(cᵢ)) mod 961`, normalización tolerante a minúsculas/espacios/guiones y rechazo estricto de cualquier carácter fuera de `[A-Za-z0-9\s-]` o fuera de rango (`semilla ≤ 4_294_967_295`, `puntaje ≤ 10_000_000`) devolviendo error limpio para `'CODIGO INVALIDO'`.
  - En `persistencia.ts`: lectura/escritura protegida con `try/catch` sobre `maquinitas.v1.retos` (FIFO máx `200`), `maquinitas.v1.best.{callebravo,acropop,canicazo}` y `maquinitas.v1.mute`, con fallback automático en memoria (`almacenamiento: 'memoria'`) e ignorando JSON o enteros corruptos.
- **Cómo comprobarla:** verificar con el vector normativo del `PRD §5.4`: `(cartucho='callebravo', semilla=123456789)` codifica exactamente `'MQ-BAEKYDAC-GC'` y con `puntaje=4321` codifica exactamente `'MQR-BAEKYDACAAESP-VM'`; verificar rechazo de `<script>`, verificador alterado y cola FIFO de `201` elementos expulsando el índice `0`.

### T-04 · Lienzo por software indexado, fuente bitmap 5×7 y banco de sprites
- **Archivos destino:** `src/motor/lienzo.ts`, `src/motor/fuente.ts`, `src/motor/sprites.ts`
- **Descripción:**
  - Implementar `LienzoIndexado` (`Uint8Array(320 * 240)` de índices `0..15` → `ImageData` → `ctx.putImageData`), con `limpiar`, `pixel`, `rect`, `rectBorde`, `circuloRelleno`, `circuloBorde`, `lineaPunteada`, `sprite` (máx 3 colores + `0` transparente, `flipX`) y soporte de desplazamiento entero `(shakeX, shakeY)`. Cero `fillText` y cero `strokeText`.
  - Implementar `fuente.ts` con glifos `5×7` completos y normalizador sin tildes.
  - Diseñar en `sprites.ts` todos los sprites originales (`16×24` a `16×32`): *Tito* (J1), *Vera* (J2), *Matón*, *Rápido*, *Bruto*, *Don Mazo* (`jefe`), *Churro*, *Pirueta* (acróbata en reposo/vuelo/giro), ayudantes de lona, globos normales/pesados, cartuchos ilustrativos e iconos HUD; mínimo 2 cuadros de caminata y 1 de golpe por personaje.
- **Cómo comprobarla:** `npx tsc --noEmit`; verificar por búsqueda que `fillText` y `strokeText` no aparecen en `src/` y que ninguna matriz de sprite usa valores fuera de `{0, 1, 2, 3}`.

### T-05 · Gestor de entrada multi-jugador, táctil y pérdida de foco
- **Archivos destino:** `src/motor/entrada.ts`
- **Descripción:**
  - Implementar mapeo separado para `1J` (`WASD+FG` + `Flechas+ZX`), `2J` simultáneo (`WASD+FG` exclusivo J1; `Flechas+KL` exclusivo J2), `2J` por turnos (solo teclas del jugador en `turno` + botones táctiles de carcasa), retención mínima de `1` tick ante pulsación breve, detección `matchMedia('(pointer: coarse)')` + primer `keydown`, arrastre en coordenadas lógicas `[0..320]` sobre `pantalla` y liberación total + callback de pausa en `blur` / `visibilitychange`.
- **Cómo comprobarla:** `npx tsc --noEmit`; verificar que una secuencia `entrada(1,'A',true); entrada(1,'A',false)` antes de `paso(1000/60)` activa el botón durante exactamente 1 tick y lo suelta en el siguiente.

### T-06 · Carcasa HTML/CSS responsiva, capa CRT y gestor DOM
- **Archivos destino:** `index.html`, `src/estilos/consola.css`, `src/consola/dom-carcasa.ts`
- **Descripción:**
  - Maquetar `index.html` con `<title>Las Maquinitas del Barrio</title>`, texto visible `LAS MAQUINITAS DEL BARRIO` y **todos** los `data-testid` exigidos en `ACEPTACION.md §7` (`consola`, `marco-pantalla`, `pantalla` `width="320" height="240"`, `crt`, `btn-arriba`, `btn-abajo`, `btn-izquierda`, `btn-derecha`, `btn-a`, `btn-b`, `btn-start`, `btn-sonido`, `btn-menu`, `opt-crt`, `opt-movimiento`, `ayuda`, `btn-ayuda`, `btn-crear-reto`, `reto-codigo`, `btn-copiar-enlace`, `input-codigo`, `btn-cargar-codigo`, `reto-estado`, `anuncio`, `aviso-almacenamiento`, `aviso-2j-teclado`).
  - Aplicar la rejilla CSS exacta de `plan.md §2.3` para `1440×900` (`k ≥ 2`), `1280×720`, `800×600`, `390×844` y `375×667`, foco de teclado visible, contraste ≥ 4,5:1 y fuentes HTML ≥ 12 px.
- **Cómo comprobarla:** verificar que los 26 identificadores `data-testid` de `ACEPTACION.md §7` existen exactamente escritos en `index.html` y que `marco-pantalla` define su tamaño por CSS Grid sin depender del canvas.

### T-07 · Pantallas en canvas (arranque, selector, inserción, modo, resultados) y esqueleto de `ConsolaApp`
- **Archivos destino:** `src/consola/pantallas-menu.ts`, `src/consola/app.ts`, `src/main.ts`
- **Descripción:**
  - Implementar `arranque` (`90` ticks saltables; salto directo a `reto` si hay `?reto=`), `selector` de 3 cartuchos con animación de inserción (`30` ticks = `0,5 s`), selector de `modo` (`1J`, `2J` con bloqueo táctil sin teclado en `CALLE BRAVO`, `RETO`), pantalla `resultados` con volcado en `[data-testid="anuncio"]`, soporte de `?seed=` y `?manual=1`, y registro inmediato de `window.__maquinitas`.
- **Cómo comprobarla:** `npx tsc --noEmit && npm run build` verde; navegación completa entre arranque, selector y selector de modo.

---

## Fase F2 · Cartucho `ACRO-POP` (`AC-08, AC-09`)

### T-08 · Implementación completa y fixtures de `ACRO-POP`
- **Archivo destino:** `src/juegos/acro-pop.ts`
- **Descripción:**
  - Implementar escenario nocturno de feria de barrio, lona (`y=216`, ancho `48/40/32`, `280 px/s` teclado, `600 px/s` arrastre táctil/puntero), gravedad `520 px/s²`, lanzamiento `vy = -420`, fórmula exacta de rebote y caso central `vx = ±20`, techo `y=30` (`0,6`), paredes `14/306`.
  - Implementar globos `10×12` ascendentes desde `y=244` con oscilación `±6 px` (periodo `2 s`), pesados de `2` impactos separados desde oleada 3 (`contactoActivo` anti-doble-conteo), nubes `24×10` desde oleada 5 (`vy = +120`), barra `publico` (`10`), cuota `12 + 4·(oleada-1)` con bono `+100 × vidas`, `racha` (tope `×8`), combo de 3 colores iguales (`+50`), vidas extra en `5000` y `15000` (tope `5`), y modo `2J` por turnos sin detener la oleada.
  - Implementar `estado()` exacto y los 6 `fixture`: `'lanzarCentro'`, `'globo'`, `'escape'`, `'cuota'`, `'oleada'`, `'puntaje'`.
- **Cómo comprobarla:** `npx tsc --noEmit`; verificar que tras `fixture('lanzarCentro')` el apogeo alcanza `~169 px` sobre la lona (`∈ [150, 190]`), `fixture('globo', 160, 120, 'rojo', true)` requiere 2 impactos, `fixture('escape')` descuenta `publico`, y en `2J` el turno rota al perder vida y termina solo con `vidas = [0, 0]`.

---

## Fase F3 · Cartucho `CANICAZO` (`AC-10, AC-11`)

### T-09 · Implementación completa y fixtures de `CANICAZO`
- **Archivo destino:** `src/juegos/canicazo.ts`
- **Descripción:**
  - Implementar vereda cenital con círculo de tiza `(160, 120, r=80)`, raya de tiro `y=222` (`x ∈ [20, 300]`, `80 px/s`), mira punteada `24 px` (`angulo ∈ [-160°, -20°]`, `90°/s`), carga en vaivén `0 ↔ 1` (`1 s`) y disparo `v = 60 + 300·fuerza`.
  - Implementar motor físico de `4` subpasos por tick (`dt = 1/240 s`), roce `120 px/s²`, paredes `[8, 312] × [24, 232]` con restitución `0,7`, choques elásticos por masas (`tirita` `r=5, m=1,5`; `canica` `r=4, m=1,0`) y tapitas inamovibles (`r=6`, desde ronda 4).
  - Cierre de tiro cuando todas las rapideces `< 2 px/s`: retiro y puntaje por `id` ascendente (`100 × k`, dorada `300 × k` desde ronda 3), penalización `"TE QUEDASTE"` (`-50`, piso `0`), ronda `n` con `min(14, 6 + 2·(n-1))` canicas separadas `≥ 10 px` y `ceil(0,75·canicas)+2` tiros (ronda 1: `6` y `7`), bono `+50 × tiros` al limpiar y reglas `2J` por turnos (`PRD §5.5`).
  - Implementar `estado()` exacto y los 3 `fixture`: `'tirar'`, `'canicas'`, `'ronda'`.
- **Cómo comprobarla:** `npx tsc --noEmit`; comprobar ronda 1 con `6` canicas y `7` tiros, liquidación de `100 + 200 = 300` puntos al sacar 2 canicas en un mismo tiro, resta de `50` si la tirita reposa dentro del círculo e inamovilidad de tapitas en ronda 4.

---

## Fase F4 · Cartucho `CALLE BRAVO` (`AC-06, AC-07, AC-12`)

### T-10 · Implementación completa y fixtures de `CALLE BRAVO`
- **Archivo destino:** `src/juegos/calle-bravo.ts`
- **Descripción:**
  - Implementar 3 tramos originales cíclicos (*Mercadito*, *Canchita*, *Azoteas*), suelo `y=204`, desplazamiento `"SIGUE >"` de `320 px` en `1 s` (`60` ticks) cada `8` bajas de tramo.
  - Implementar luchadores *Tito* (J1) y *Vera* (J2): `5` corazones, `95 px/s`, salto `vy=-250, g=800`, puñetazo (`0,28 s`, golpea a `0,08 s`, alcance `20`, daño `1`), patada (`0,42 s`, golpea a `0,16 s`, alcance `28`, daño `2`, empuje mayor y sacudida `±2 px`), filtro `|Δy| < 26`, *hitstop* de `4` ticks e invulnerabilidad de `1,3 s` (`78` ticks).
  - Implementar IA y aparición de `maton`, `rapido` (`t≥10 s`), `bruto` (`t≥25 s`, suelta churro) y `jefe` (`14 + 2·floor(bajas/20) PV`, baja `10` y cada `12`, suelta churro), aviso luminoso `0,28–0,60 s`, churros curativos (`+1`, `8 s`) y `2J` cooperativo simultáneo sin fuego amigo.
  - Implementar `estado()` exacto y los 4 `fixture`: `'enemigo'`, `'bajas'`, `'churro'`, `'herir'`.
- **Cómo comprobarla:** `npx tsc --noEmit`; verificar alcance `20` vs `28`, rechazo con `|dy| >= 26`, `hitstop === 4` al conectar, `invulnerable` activo `78` ticks tras `herir`, aparición de `jefe` a las `10` bajas y curación con `churro`.

---

## Fase F5 · Audio 4 Voces, Mute, Pausa, Accesibilidad y Táctil (`AC-05, AC-16..AC-20`)

### T-11 · Sintetizador WebAudio de 4 voces, composiciones de 8 compases y efectos
- **Archivos destino:** `src/motor/audio.ts`, integración en `src/consola/app.ts` y `src/juegos/*.ts`
- **Descripción:**
  - Implementar motor WebAudio con máximo estricto de 4 nodos fuente simultáneos (`2 square`, `1 triangle`, `1 noise` procedural), reutilizando nodos activos por modulación de frecuencia/ganancia para garantizar `0 ≤ estado().voces ≤ 4` en todo instante.
  - Si `mute === true`, bloquear toda llamada a `.start()` y persistir en `maquinitas.v1.mute`.
  - Programar el tono de encendido, los 3 temas originales de `≥ 8` compases (`128` pasos) y todos los efectos sonoros de eventos de menú y de los 3 cartuchos.
- **Cómo comprobarla:** `npx tsc --noEmit`; verificar que con `mute = true` `voces === 0` siempre y nunca se llama `.start()`, y con `mute = false` durante combate intenso `voces` jamás supera `4`.

### T-12 · Pausa (`START` y foco), opciones de accesibilidad y controles táctiles completos
- **Archivos destino:** `src/consola/app.ts`, `src/consola/dom-carcasa.ts`, `src/estilos/consola.css`
- **Descripción:**
  - Conectar `START` (`Enter` y `btn-start`) para alternar `'pausa'` ↔ fase previa en los 3 cartuchos; conectar `window.blur` y `document.visibilitychange` para pausar automáticamente y soltar todas las entradas sostenidas (`AC-18`).
  - Conectar `[data-testid="opt-crt"]` (oculta/muestra `[data-testid="crt"]` actualizando `estado().crt`) y `[data-testid="opt-movimiento"]` (iniciado desde `prefers-reduced-motion`, actualiza `estado().reducirMovimiento` y anula toda sacudida `±2 px`).
  - Verificar que ningún efecto altere la pantalla completa más de 3 veces por segundo (`AC-20`), que `[data-testid="ayuda"]` se abra/cierre con `btn-ayuda` y que el arrastre táctil/ratón sobre `pantalla` desplace fluidamente la lona en `ACRO-POP` (`AC-19`).
- **Cómo comprobarla:** comprobar que al disparar `blur` el cartucho pasa a `fase === 'pausa'`, se liberan teclas sostenidas y en modo reto `tickReto` permanece constante mientras dura la pausa.

---

## Fase F6 · Modo Reto por Enlace y Código (`AC-13..AC-15`)

### T-13 · Flujo completo de `RETO`, enlace HTTP vs `file:`, oficialidad FIFO-200 y comparación
- **Archivos destino:** `src/consola/app.ts`, `src/consola/dom-carcasa.ts`, `src/consola/pantallas-menu.ts`
- **Descripción:**
  - Exponer `__maquinitas.reto()` siempre que `pantalla === 'reto'` o `modo === 'RETO'`, devolviendo `null` fuera del reto.
  - Implementar `crear(cartucho)`, `cargar(texto)` y `jugar()`, sincronizados con `btn-crear-reto`, `reto-codigo` (`readonly`), `btn-copiar-enlace` (visible con `location.origin + location.pathname + '?reto=' + codigo` solo bajo `http:`/`https:`, con respaldo de selección/copia si `navigator.clipboard` falla; oculto con `hidden = true` y `enlace = null` + `aviso = 'COMPARTE EL CODIGO'` bajo `file:`), `input-codigo`, `btn-cargar-codigo` y `reto-estado` (siempre vía `.textContent` / `.value`, nunca `.innerHTML`).
  - Implementar reloj `tickReto` exacto de `0` a `3600` ticks (sin `'preparados'` intermedio al lanzar desde `"A PARA JUGAR"`): si sobrevive termina en `tickReto === 3600`; si pierde antes congela `tickReto` y `puntaje` en ese tick exacto (`ACEPTACION §9`).
  - Aplicar oficialidad del primer intento en `maquinitas.v1.retos` (cola FIFO de `200`; el intento `2+` marca `oficial = false` y muestra `"PRACTICA"`; al superar `200` sale el más viejo y queda indistinguible de nunca jugado) y lógica completa de comparación (`'gane'|'perdi'|'empate'`, `'ESE RESULTADO ES DE OTRO RETO'`, `'JUEGA EL RETO PRIMERO'`).
- **Cómo comprobarla:** probar extremo a extremo en memoria/código: (1) crear reto, jugar 3600 ticks, obtener `MQR-...`, repetir el mismo reto y comprobar `oficial === false`; (2) insertar 201 retos distintos y verificar que el 1.º vuelve a ser `oficial === true` mientras los otros 200 siguen siendo `oficial === false`; (3) validar todos los casos de `AC-14` incluyendo cadenas con `<img onerror=...>`.

---

## Fase F7 · Pulido, Estabilidad, Originalidad, Documentación y Gate Final (`AC-21, AC-22, §9.3`)

### T-14 · Prueba de estrés de ciclo de vida (30+ ciclos), determinismo y pulido visual
- **Archivos destino:** `src/consola/app.ts`, `src/juegos/*.ts`, `src/consola/pantallas-menu.ts`
- **Descripción:**
  - Auditar que entrar y salir 30 veces seguidas de cada cartucho (`abrir(c, '1J')` → `paso(500)` → `menu()`) mantenga `simulaciones` estrictamente en `1` dentro del juego y `0` en el menú, sin duplicar listeners ni bucles `requestAnimationFrame`.
  - Pulir partículas indexadas de impacto, indicadores visuales de combo/racha, HUD sin solapes a `1×` y `2×`, animaciones de caminata/golpe/rebote/rodadura y parpadeo de daño (`§4.7, §9.3`).
- **Cómo comprobarla:** verificar que dos ejecuciones con la misma `?seed=` y la misma secuencia de `entrada` + `paso` en `CALLE BRAVO`, `ACRO-POP` y `CANICAZO` producen exactamente el mismo puntaje y estado tick a tick.

### T-15 · Redacción de evidencias obligatorias de fábrica (`PRD §0.1.4`)
- **Archivos destino:** `docs/DECISIONS.md`, `docs/QA_REPORT.md`, `docs/ORIGINALIDAD.md`, `docs/FACTORY_RUN.md`
- **Descripción:**
  - `docs/DECISIONS.md`: documentar las decisiones técnicas y estéticas adoptadas (lienzo indexado, acumulador entero, reutilización de 4 canales WebAudio, carcasa crema + `BARRIO-16`, arranque directo en reto).
  - `docs/QA_REPORT.md`: tabla de verificación punto por punto de `AC-01` a `AC-22` y del contrato `ACEPTACION.md`.
  - `docs/ORIGINALIDAD.md`: justificación de autoría original de personajes (*Tito*, *Vera*, *Pirueta*), escenarios, mecánicas y partituras procedurales de 8 compases, **sin mencionar nombres de obras, personajes, consolas ni marcas comerciales** (describir solo géneros).
  - `docs/FACTORY_RUN.md`: resumen del proceso de construcción, métricas del bundle resultante y salida limpia del gate.
- **Cómo comprobarla:** verificar que los 4 archivos existen en `docs/`, están completos y respetan también la lista negra de marcas comerciales.

### T-16 · Auditoría de lista negra, tamaño offline (≤ 200 KB) y Gate obligatorio
- **Archivos destino:** paquete generado en `dist/` (validación final sin dejar archivos temporales)
- **Descripción:**
  - Ejecutar el gate oficial exacto: `npm install && npx tsc --noEmit && npm run build`.
  - Comprobar sobre `src/`, `index.html`, `docs/` y `dist/`:
    1. **Cero marcas o títulos ajenos (`AC-01, AC-22`):** búsqueda insensible a mayúsculas de `"microferia"` y de nombres conocidos de consolas, empresas, personajes o juegos comerciales → `0` coincidencias.
    2. **Cero red y cero fuentes/activos externos (`AC-21`):** ausencia de `fetch(`, `XMLHttpRequest`, `WebSocket`, `http://`, `https://` (salvo comentarios de estándar si existieran; mejor cero URLs en el bundle) y ausencia de `fillText` / `strokeText`.
    3. **Presupuesto de peso (`PRD §7`):** suma total de `dist/index.html` + JS + CSS generados holgadamente `≤ 200 KB` (objetivo `< 130 KB`) y un único archivo JS sin chunks divididos.
- **Cómo comprobarla:** el comando `npm install && npx tsc --noEmit && npm run build` termina con código de salida `0`, `dist/` contiene únicamente `index.html` y el bundle estático unificado ≤ 200 KB, y `git status` muestra cero archivos temporales o fuera de alcance.


