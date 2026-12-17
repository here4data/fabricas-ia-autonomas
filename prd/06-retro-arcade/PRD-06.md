# PRD 06 · Retro Arcade Challenge (v1.2, adaptada al programa de fábricas)

**Versión del documento:** v1.2 (v1.1 + adaptación al programa de fábricas; ver §0.1)  
**Fecha:** 2026-12-04  
**Estado:** BLOCKED para READY FOR BUILD formal hasta preflight; especificación editorial congelada, habilitada para preflight y preparación del experimento. Aprobación humana de release pendiente.  
**Responsable de producto:** solicitante / propietario de la fábrica (confirmación nominal pendiente)  
**Tipo:** benchmark de fábrica autónoma de software + colección de videojuegos retro  
**Criticidad:** media (software recreativo offline; riesgo principal de calidad, derechos y fiabilidad)  
**Identificadores provisionales:** PRD-2026-002 Circus; PRD-2026-003 Pinball; PRD-2026-004 Duck; PRD-2026-005 Arcade Hub. **No registrados** en el catálogo compartido. El catálogo tiene PRD-2026-001 como plantilla, no una iniciativa verificable.  
**Producto final obligatorio:** un único archivo distribuible `index.html`; el material de QA y de proceso se entrega aparte.  
**Clasificación de afirmaciones:** **REQ** = requisito del solicitante; **PROP** = decisión operativa propuesta para eliminar ambigüedad; **VER** = hecho respaldado por referencia; **PEND** = asunto por verificar o aprobar.

---

## 0. Resumen ejecutivo y decisión

**Qué:** crear una colección de tres juegos originales con mecánicas de tres géneros arcade clásicos (acróbatas con balancín, pinball espacial y galería de tiro por oleadas), integrados en un Arcade Hub que se ejecuta abriendo un solo `index.html` sin servidor ni red.

**Para qué:** usar la entrega como prueba controlada de capacidad de una fábrica autónoma de IA para investigar, especificar, coordinar trabajo, integrar, verificar, corregir e innovar con límites explícitos.

**Resultado esperado:** tres juegos terminables y entretenidos con mecánicas fieles a las referencias, navegación completa, récords independientes, gráficos y audio originales, sin dependencias runtime. La fábrica puede añadir mejoras creativas sin alterar invariantes de las mecánicas base.

**Recomendación:** construir una implementación original y minimalista, tomar los repositorios como referencias conceptuales y no como código para pegar. No medir éxito por líneas generadas ni por cantidad de agentes: exigir pruebas repetibles y evidencia de ejecución real.

**Alcance de este documento:** consolidación para implementación, no certificación de que los juegos estén desarrollados o probados. Las decisiones PROP son defaults operativos y deben aparecer en el registro de decisiones si la fábrica las cambia.

## 0.1 Adaptación v1.2 al programa de fábricas (manda sobre el resto si hay conflicto)

1. **Stack de desarrollo:** TypeScript estricto + Vite 5 (`vite` y `typescript` 5 como únicas dependencias de desarrollo;
   **sin dependencias de runtime**, sin React ni motores). Gate: `npm install && npx tsc --noEmit && npm run build`. El
   build produce **un solo bundle JS** (sin `import()` dinámico) y el orquestador lo empaqueta en el `index.html` único
   offline (`fabricas/html_unico.py`); la fábrica entrega el proyecto con `npm run build` funcionando.
2. **Contrato de pruebas:** `ACEPTACION.md` fija el modo manual (`?manual=1&seed=<n>`) y el objeto `window.__arcade` con el
   que el evaluador independiente observa estados y ejecuta fixtures. Es obligatorio y no cambia reglas de juego.
3. **Galería Alada** reemplaza a "Pixel Duck Challenge": mismas mecánicas (§7), compañero y escenario originales.
4. **Publicación:** el código y la evidencia del experimento se publican en un repositorio público al cerrar la prueba.
5. **Evidencias auxiliares (§14):** van en `docs/` del proyecto (`QA_REPORT.md`, `DECISIONS.md`, `CREATIVITY_LOG.md`,
   `THIRD_PARTY_AUDIT.md`, `FACTORY_RUN.md`); no son necesarias para jugar.

## 1. Problema, usuarios, Jobs-to-be-Done y objetivos

**Problema:** los prototipos creados por agentes pueden parecer completos sin respetar reglas, estados, controles, estabilidad o condiciones de distribución. La evaluación de autonomía exige un entregable no trivial con múltiples modos de interacción y una suite de aceptación objetiva.

**Usuarios:** (a) jugador casual de escritorio o móvil; (b) evaluador que ejecuta el HTML; (c) orquestador de agentes que usa el PRD como contrato; (d) revisor humano que aprueba resultados. **JTBD del jugador:** elegir un juego, entender controles, jugar una sesión completa, ver su récord, regresar al menú sin errores. **JTBD del evaluador:** reproducir el resultado offline, comprobar física/reglas/navegación y auditar evidencias sin depender del relato de los agentes.

| Objetivo | Indicador | Baseline | Target propuesto | Evidencia exigida |
|---|---|---|---|---|
| Entrega portable | archivos runtime necesarios | Sin producto implementado | 1 `index.html` | abrir por `file://` sin red, inspección de recursos |
| Completitud | módulos con flujo completo | 0/3 implementados | 3/3 | playthrough por juego, estados finales |
| Conformidad | requisitos Must aprobados | N/D | 100% de Must | matriz de pruebas y evidencias |
| Estabilidad | errores JS críticos/no recuperados | N/D | 0 en recorridos de aceptación | consola y reporte de pruebas |
| Integración | ciclos de abrir/salir/volver | N/D | 30 consecutivos sin fugas observables | prueba de estrés y registro |
| Creatividad útil | mejoras opcionales demostradas | N/D | >=1 mejora valiosa por juego, reversible (objetivo Should, no gate Must) | explicación, antes/después, test de no regresión |
| Transparencia de fábrica | decisiones/correcciones trazables | N/D | 100% de cambios Must documentados | log/ADR + resultados de test |

*Los targets son propuestas de aceptación, no resultados medidos ni compromisos de rendimiento garantizados.*

## 2. Research before build: referencias verificadas y alternativas

### 2.1 Repositorios y compatibilidad

| Fuente directa | Uso autorizado en este benchmark | Hallazgo y precaución |
|---|---|---|
| [tropicalstream/x3circus](https://github.com/tropicalstream/x3circus) | referencias del balancín, torque, audio procedural | Proyecto para gafas AR; **GPL-3.0** visible: no copiar código en producto de licencia diferente sin revisión de obligaciones. |
| [seanperfecto/Astro-Pinball](https://github.com/seanperfecto/Astro-Pinball) | enfoques de colisión y flippers | HTML Canvas/JS; contiene `assets`, `lib` y bundles. La licencia de reutilización no quedó confirmada: no copiar código/assets. |
| [lrusso/Pinball](https://github.com/lrusso/Pinball) | geometría de mesa, carriles y comportamiento | Implementación JS; README indica que se basa en ejemplo Phaser/Box2D. La licencia no quedó confirmada. |
| [MDN Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) | inicio correcto del audio | AudioContext debe crear o reanudar con gesto de usuario para evitar autoplay bloqueado. |
| [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) | manejo de récords | En `file://`, comportamiento de `localStorage` **no está definido uniformemente** y puede lanzar `SecurityError`. |

**Límites de research:** se consultaron páginas públicas de repositorios y MDN el 2026-12-04. No se hizo auditoría de cada commit, de todos los archivos, ni análisis legal de licencias. No se verificaron métricas de mantenimiento ni tiempos/costos de la fábrica. Ninguna referencia se declara clon exacto autorizado.

### 2.2 Alternativas

| Enfoque | Valor | Debilidad | Decisión |
|---|---|---|---|
| No construir: evaluar repos existentes | coste casi nulo | no mide integración original ni cumplimiento de archivo único | descartar para esta prueba, conservar como baseline |
| Reutilizar/copiar repos completos | acelera prototipo | licencias mezcladas, assets/imports, dependencia de servidor, complejidad | no recomendado |
| Framework externo / motor 2D empaquetado | reduce trabajo de física | aumenta tamaño, complejidad de licencias y riesgo de incumplir Vanilla JS | no recomendado bajo restricción actual |
| **Implementación original con Canvas/Web Audio nativo** | prueba capacidades relevantes y permite un único artefacto controlado | más trabajo manual y riesgo de bugs físicos | **elegida** |

**Costos:** no se inventan cifras; la fábrica registrará tiempo real de ejecución, herramientas usadas, revisiones y consumo si dispone de medición. **Lock-in:** bajo para runtime; dependencia de herramientas de autoría no debe migrar al producto distribuible.

## 3. Alcance, prioridades y restricciones globales

**Must / in scope:** menú de selección, tres juegos enteros, controles desktop y touch funcional, estados completos, física jugable, efectos visuales y de audio originales, puntuación, récord por título con manejo de indisponibilidad de almacenamiento, pausa, reinicio, ESC, ayuda, funcionamiento offline y verificaciones documentadas.

**Should:** reducción de movimiento, control de volumen, modo de dificultad, mejoras creativas validadas. Mute, foco visible, contraste legible y reducción de destellos son Must.

**Could:** temas estéticos alternativos, achievements locales, secretos, combos, partículas, vibración condicionada por soporte y preferencia.

**Fuera de alcance:** backend, login, matchmaking, sincronización cloud, anuncios, micropagos, analytics remotas, descarga de assets, CDN, APIs, import maps, WebAssembly remoto, dependencias externas de ejecución, reproducción de músicas/sprites originales, despliegue.

**Restricciones innegociables:**

1. Un archivo entregable `index.html` con HTML, CSS y JS embebidos; abrir directamente por `file://` con red desactivada; sin `fetch`, imports runtime, URLs remotas, `@font-face` remoto, imágenes/audio externos ni requerimiento de servidor.
2. Vanilla JS + Canvas 2D, sin motores o frameworks runtime. Puede emplearse tooling local para desarrollar/probar; no es dependencia de ejecución.
3. Un espacio lógico **800 × 600**; escalado responsive conservando relación 4:3, letterbox donde aplique, y remapeo exacto de puntero/touch a coordenadas lógicas.
4. Sprites/arte creados para este proyecto mediante primitives Canvas y/o matrices originales de píxeles. Los dos acróbatas de Circus serán 16×16 lógicos al dibujarse. No está permitido empaquetar capturas ni extraer sprites originales.
5. Sonidos generados dinámicamente con Web Audio API: osciladores, ruido creado por código y envelopes; sin MP3/WAV embebidos ni samples ajenos. Si AudioContext no está disponible, el juego continúa silencioso.
6. Nunca exigir conexión de red. Prohibido solicitar permisos innecesarios; no usar eval ni ejecución dinámica de código remoto.
7. Un único scheduler global de animación (recomendación: `requestAnimationFrame` con simulación a timestep fijo). El juego debe terminar en estados coherentes incluso tras cambiar de pestaña o volver al menú.

## 4. PRD-2026-005 — Arcade Hub (integración)

**Experiencia obligatoria:** al abrir `index.html` se muestra `MENU` con estética CRT/attract mode, título, selector animado de tres juegos, récord independiente y ayuda breve. Flechas arriba/abajo cambian selección y Enter entra; mouse o tap seleccionan. ESC o botón visible «Menú» sale desde cualquier juego y estado (intro, jugando, pausa, game over). Menú conserva funcionalidad cuando el audio es bloqueado.

| ID | Prioridad | Requisito verificable | Aceptación / test |
|---|---|---|---|
| HUB-01 | Must | Menú attract mode y selección por teclado, click y touch | seleccionar cualquiera de 3 títulos con cada modalidad, inicio sin doble click |
| HUB-02 | Must | ESC global y botón visible | desde cada estado, vuelve al menú en 1 interacción; desactiva input del juego saliente |
| HUB-03 | Must | Récords aislados por juego, no puntuaciones cruzadas | superar récord A no altera B/C, mostrar al volver al menú |
| HUB-04 | Must | `localStorage` best effort y fallback en memoria | persistir tras recarga **si el navegador lo permite**; con storage bloqueado, cero crash y aviso discreto de récord temporal |
| HUB-05 | Must | `PAUSED`, reanudar, reiniciar partida y `GAME_OVER` por juego | pausa congela física/reloj, reanudar sin saltos, reinicio limpio |
| HUB-06 | Must | Controles con routing contextual y prevención de scroll | M controla flipper derecho **solo Pinball**; U alterna mute; ESC prevalece; flechas/espacio no desplazan página |
| HUB-07 | Must | 800×600 lógico con viewport responsive | geometría y coordenadas del cursor correctas a 800×600, 1280×720, 390×844 y 375×667 |
| HUB-08 | Must | Un scheduler y teardown limpio | 30 ciclos entrada/salida; no listeners duplicados, música sostenida, timers huérfanos ni simulaciones paralelas |
| HUB-09 | Must | Audio sintetizado, activado tras gesto; mute global | sin error de autoplay; silenciamiento inmediato, cero sonido en juego silenciado |
| HUB-10 | Must | Ayuda contextual y panel táctil por juego | todas las acciones esenciales se pueden ejecutar sin teclado físico |
| HUB-11 | Must | Archivo único offline y sin librerías externas | abrir por `file://` y red desconectada; 0 solicitudes externas en Network |
| HUB-12 | Must | Reduce flashes/motion y contraste | controles disponibles desde menú, flash de Duck desactivable |
| HUB-13 | Must | Estados explícitos de error recuperables | almacenamiento/audio no disponibles no impiden jugar; botón reiniciar disponible tras game over |

**Persistencia PROP:** llaves `retroArcade.v1.circus`, `.pinball`, `.duck`; valores enteros >=0 validados al leer. Escritura únicamente al superar récord; captura de `SecurityError` y `QuotaExceededError` (o cualquier fallo de acceso) con fallback a memoria. No prometer persistencia transversal entre distintas rutas/ubicaciones `file://`.

**Contrato de módulos PROP:** `init`, `update(dt,input)`, `render(ctx)`, `reset`, `destroy`, `getScore`; API exacta puede cambiar si queda documentada. Hub posee animación, lifecycle, navegación global, remapeo de coordenadas y almacenamiento. El juego posee reglas, puntuación, estados internos y SFX específicos. Evitar estados globales con nombres ambiguos.

**Attract mode PROP:** demostración procedural de idle del Hub, sin jugar partidas con efectos sobre récords ni reproducir audio antes de interacción. Mostrar créditos genéricos «Inspired by classic arcade mechanics» sin sugerir afiliación oficial.

## 5. PRD-2026-002 — Circus Reimagined

**Referencia funcional (género):** desplazamiento horizontal del balancín, dos acróbatas alternando lanzamiento/caída, tres filas móviles de globos y pérdida de vidas por fallos. Estética retro de 8 bits **original**, sin imitar el aspecto de ningún juego existente.

### 5.1 Mecánica y reglas

- Balancín con pivote movible horizontalmente; posición de referencia del pivote **y=540** unidades lógicas, restringido para mantener la tabla y puntos de caída dentro de límites visibles. Control mouse (paddle analógico), A/D y flechas izquierda/derecha; soporte touch por arrastre o controles en pantalla.
- Dos acróbatas de sprites originales 16×16. Un acróbata está en vuelo y el compañero espera sobre un extremo; los papeles se intercambian al aterrizar correctamente sobre el lado vacío.
- El lanzamiento depende de velocidad vertical de impacto, distancia al pivote y lado de contacto. **Aclaración de física:** no se exige replicar exactamente una ecuación de torque de un repo; sí demostrar que aterrizar más cerca del extremo genera mayor impulso vertical que aterrizar cerca del pivote, bajo mismo escenario.
- Click o Espacio invierte orientación del balancín para preparar la recepción; acción tiene feedback visible, cooldown que impide spam de estado incoherente y no teletransporta acróbatas.
- Tres filas de globos con movimiento horizontal en sentidos alternados: superior roja 10 pts, central azul 5 pts, inferior blanca/amarilla 2 pts. Cada globo se contabiliza una sola vez por colisión; reponer una fila cuando se haya limpiado según progresión.
- Completar fila roja añade **1 vida**, con tope propuesto de **9** y una sola bonificación por limpieza. Inicia con **5 vidas**. Un acróbata que toque piso fuera del segmento válido de recepción pierde 1 vida, muestra caída y sonido descendente, luego hace reset limpio de jugada. Al llegar a 0, `GAME_OVER`.
- El HUD muestra SCORE, LIVES, nivel y controles; sonidos boing, pop, fallo y recompensa son procedurales y originales.

### 5.2 Ambigüedades resueltas como PROP

1. El contacto válido ocurre cuando la trayectoria descendente cruza la superficie del extremo libre con tolerancia proporcional al sprite, no por proximidad visual indefinida.
2. La orientación puede alternar con tecla, y no necesita una inversión física real de 180°; se modela una elección de extremo receptor y se anima la tabla.
3. Fórmula concreta de impulso a elegir por fábrica: monótona en distancia normalizada al pivote en rango válido, con límite superior/inferior y variación suave; **test de monotonía obligatorio**. El ángulo de salida también variará con la posición de impacto: dos posiciones distintas bajo iguales condiciones deben producir direcciones distintas dentro del rango jugable.
4. Tras perder vida se restaura un par de acróbatas y situación jugable; no reiniciar SCORE salvo nueva partida.
5. Limpiar globos avanza dificultad con velocidad de filas o gravedad limitada; no superar dificultad imposible. Las filas nuevas no deben otorgar puntos retroactivos.

### 5.3 Requisitos y test

| ID | Prioridad | Regla | Test de aceptación |
|---|---|---|---|
| CIR-01 | Must | Movimiento horizontal por mouse/A-D/flechas/touch | llega a ambos extremos legales y no sale del Canvas |
| CIR-02 | Must | Colisión balancín/acróbata y alternancia | 10 recepciones controladas alternan papeles sin duplicados |
| CIR-03 | Must | Distancia de impacto modifica lanzamiento | con misma velocidad, punta impulsa más alto que zona central en 10/10 fixtures |
| CIR-04 | Must | Click/Espacio cambia orientación | respuesta visual y efecto correcto en la siguiente recepción; no altera score |
| CIR-05 | Must | 3 filas en sentidos alternos y scoring 10/5/2 | colisiones simuladas con cada fila puntúan exactamente una vez |
| CIR-06 | Must | Limpieza roja otorga 1 vida | bonificación una vez al limpiar toda fila; no al limpiar parcialmente; máximo propuesto 9 |
| CIR-07 | Must | 5 vidas, fallo resta una, fin en cero | 5 caídas controladas -> game over; sin vidas negativas |
| CIR-08 | Must | HUD, audio procedural y estados de pausa/restart/ESC | flujo de extremo a extremo sin colgarse |
| CIR-09 | Should | Dificultad gradual + mejora creativa | mejora reversible y no rompe CIR-01..08 |

**Inspiración creativa permitida:** combos por encadenar globos, power-up de equilibrio, animación cómica original, nivel nocturno. **Inicio y reposición (PROP):** al comenzar, un acróbata sale desde una posición aérea alcanzable y el otro espera en el balancín. Reponer filas limpiadas tras una breve transición visible; aumentar nivel al completar las tres filas desde el último avance. No perder vidas durante transición. **No permitido:** reemplazar balancín por breakout genérico, eliminar segundo acróbata o convertir el reto en juego automático.

## 6. PRD-2026-003 — Retro Space Pinball

**Referencia funcional:** mesa retro espacial 16-bit con bola, émbolo, flippers, bumpers, slingshots, canales superiores ABC, puntaje y tilt.

### 6.1 Física: especificación reproducible

- Representar bola con centro, radio, posición, velocidad y estado; mesa con paredes y segmentos, elementos circulares y segmentos móviles de flippers.
- Física 2D círculo-línea/segmento y círculo-círculo: calcular normal de contacto, corregir penetración, actualizar velocidad relativa con restitución y límite superior de energía. Geometría degenerada y velocidad cero deben resolverse sin NaN/Infinity.
- **Gravedad REQ `g=0.25`:** para evitar ambigüedad, **PROP** interpretarla como `0.25 píxeles lógicos/tick²` a 60 ticks/s; con 4 substeps cada tick, repartir aceleración equivalente entre substeps sin cuadruplicar la gravedad. Alternativa válida: documentar unidades equivalentes y mostrar prueba de desplazamiento.
- **Substepping REQ: 4 por tick/frame de simulación**; cada substep integra Δt/4 y colisiona. No confundirse con 4 integraciones completas de g. `requestAnimationFrame` variable no determina paso físico.
- Flipper: segmento giratorio con velocidad angular finita, colisión con velocidad de contacto del flipper que transfiere impulso; un flipper presionado sí debe impulsar bola, no solo reflectarla.
- Émbolo: mantener Abajo o Espacio carga resorte dentro de un rango visual; al soltar transmite fuerza proporcional a tiempo de carga (clamped), no dispara indefinidamente. Si la bola no está en carril de lanzamiento, no afecta.
- Slingshots triangulares cambian vector y activan feedback; bumpers 3, cada contacto discreto suma **100 pts**, flash y empuje radial con cooldown por bumper para evitar puntaje múltiple en una sola penetración.
- Tres carriles A-B-C: al iluminar los tres, activa multiplicador de **x2** (PROP); reiniciar ciclo ABC para poder reactivarlo, mostrar claramente multiplicador aplicado. El multiplicador x2 se mantiene hasta perder la bola por defecto; no acumula exponencialmente. Los carriles solo activan al atravesarlos, no por proximidad. Debe existir una ruta superior jugable mediante flippers o émbolo, con al menos una rampa funcional. Puntaje de elementos no especificados se define en tabla de balance con reglas visibles; no introducir puntajes indeterminados.
- Tres bolas por partida; pérdida al cruzar drenaje inferior; entrada de bola nueva preserva score, resetea estado físico y mantiene multiplicador según regla documentada; game over en tercera pérdida.
- `T`: tilt visual (PROP: `TILT` dura 2 segundos, desactiva flippers y no otorga puntos durante la penalización; no puede activarse más de una vez cada 5 segundos). Evitar simulación de sacudida que desestabilice la física. Cualquier variante debe conservar penalización verificable.

### 6.2 Controles

**Izquierdo:** Z o Flecha Izquierda. **Derecho:** M o Flecha Derecha. **Émbolo:** Flecha Abajo o Espacio (mantener/soltar). **Tilt:** T. **Mute global:** U, nunca M. **Touch:** zonas grandes independientes para flippers izquierdo y derecho simultáneos, botón de carga del émbolo y opción Tilt.

### 6.3 Requisitos y test

| ID | Prioridad | Regla | Test de aceptación |
|---|---|---|---|
| PIN-01 | Must | 1 bola activa, émbolo con carga variable | tres niveles de carga producen impulsos ordenados bajo mismo escenario |
| PIN-02 | Must | Ambos flippers aportan impulso dinámico | golpe con flipper activo cambia energía/dirección vs pasivo, sin números inválidos |
| PIN-03 | Must | Círculo-segmento/círculo-círculo + 4 substeps | suite fixtures de pared/bumper/flipper; no atraviesa flippers en 100 impactos de prueba dentro de velocidades diseñadas |
| PIN-04 | Must | 3 bumpers, +100 por impacto único, push radial | un contacto cuenta una vez; flashes y rebotes visibles |
| PIN-05 | Must | Slingshots y 3 carriles ABC | activación funcional; ABC enciende multiplicador x2 propuesto y se aplica al score posterior |
| PIN-06 | Must | 3 bolas, drenaje, siguiente bola y game over | tres drenajes disparan game over sin lanzar cuarta bola |
| PIN-07 | Must | T muestra tilt y penalización | se ve y afecta control/puntos durante penalización |
| PIN-08 | Must | 60 ticks lógicos y g equivalente a 0.25/tick² | trayectorias consistentes a render 30/60/120 Hz para semilla/acciones equivalentes |
| PIN-09 | Must | Controles simultáneos teclado/touch | 10 activaciones simultáneas sin colisión de bindings |
| PIN-10 | Should | Mejora creativa manteniendo física base | nuevo modo/misión espacial testeable y desactivable |

**Criterio anti-trampa:** una animación de bola preprogramada o colisiones que solo invierten Y no cuentan como motor de física; el evaluador debe poder observar variación de dirección y energía de acuerdo con la superficie y el movimiento de flippers.

## 7. PRD-2026-004 — Galería Alada

**Referencia funcional (género):** galería de tiro por oleadas en una pradera al atardecer con estética retro original; un compañero propio, **Bruma, un búho mecánico de latón**, presenta cada oleada y recoge las piezas; 1–2 patos mecánicos de feria, mira de puntero, tres disparos por oleada, captura o huida, progresión por precisión. **Prohibido:** perro, risa burlona de perro o cualquier personaje, escenario o paleta que imite un juego existente.

### 7.1 Flujo de estados obligatorio

`INTRO_COMPANION -> SPAWN -> FLYING -> {HIT_FALL | FLY_AWAY} -> COMPANION_RETRIEVE / COMPANION_SHRUG -> NEXT_WAVE -> LEVEL_RESULT -> NEXT_LEVEL / GAME_OVER`.

- Intro: Bruma aterriza, gira la cabeza a ambos lados y se oculta tras los arbustos; no acepta disparos prematuros.
- FLYING: genera 1 o 2 patos según oleada, trayectorias erráticas dentro del área aérea, rebote lateral/superior, nunca teletransportes injustificados. Patos independientes y hitboxes coherentes con sprite visible.
- Ratón: cursor oculto **solo en región jugable activa** y mira Canvas claramente visible; mousemove y click transformados a coordenadas lógicas; en touch, apuntar/tocar sobre pato es equivalente al disparo, con retícula temporal o indicación de objetivo.
- Click izquierdo dispara, consume una bala si `FLYING` y quedan balas; feedback de disparo y destello blanco de **2 frames lógicos**. **Must accesibilidad:** opción reducir destellos que sustituye el blanco full-screen por un feedback localizado/tenue; no alterar hit detection.
- Tres balas por **oleada**, no por nivel; si todos los patos mueren, o se agotan las balas aunque queden patos vivos, o termina temporizador, se cierra oleada y los sobrevivientes huyen. Cada pato puede ser abatido como máximo una vez.
- Al acertar, pato entra en `HIT_FALL`, gira y cae; Bruma aparece sosteniendo la captura; si fallan todos o escapan sobrevivientes, mostrar `FLY AWAY` y Bruma se encoge de alas y ulula. **PROP:** si hubo captura parcial, mostrar primero captura y luego huida de supervivientes, sin doble conteo.
- 10 patos **totales por nivel** (no 10 oleadas); agrupar en olas de 1–2 hasta alcanzar exactamente 10. En nivel 1, mínimo **6/10**; **PROP:** nivel 2 requiere 7/10, nivel 3 requiere 8/10, del 4 en adelante 9/10, nunca >10. Mostrar requisito al empezar nivel.
- **PROP:** timeout de 10 segundos de vuelo por oleada en nivel inicial; ajustar por dificultad dentro de 5–15 segundos, mostrando tiempo restante. Al último disparo resolver primero el hit, luego la caída y huida de supervivientes; el temporizador solo avanza en FLYING. Cada pato acertado suma 100 puntos, bonus por precisión y tiempo solo si definido/mostrado antes; si no se alcanza umbral, Game Over; si se alcanza, `LEVEL_RESULT` y siguiente nivel con velocidad ligeramente mayor.

### 7.2 Requisitos y test

| ID | Prioridad | Regla | Test de aceptación |
|---|---|---|---|
| DUCK-01 | Must | Intro de Bruma: aterrizar, mirar y ocultarse | secuencia visible antes del primer pato |
| DUCK-02 | Must | 1–2 patos por oleada, movimiento y rebotes | rebotan lateral/superior; quedan dentro del espacio permitido |
| DUCK-03 | Must | Cursor retro y apuntado preciso en escalado | click centro del pato en desktop normal/redimensionado = hit |
| DUCK-04 | Must | 3 balas por oleada, HUD visible | cuarto click no dispara; recarga al empezar siguiente oleada |
| DUCK-05 | Must | Destello de 2 ticks y feedback accesible | flash normal dura 2 frames lógicos; modo reducido evita full-screen flash |
| DUCK-06 | Must | Hit/fall/companion retrieve; miss/fly away/companion shrug | transiciones ordenadas sin estados imposibles |
| DUCK-07 | Must | Exactamente 10 patos por nivel; umbral 6/10 inicial | cuenta total >=0 <=10, resultado correcto para 5/10 y 6/10 |
| DUCK-08 | Must | Aumento de umbral y dificultad | 7/10 nivel 2, 8/10 nivel 3, 9/10 nivel 4+ (PROP) |
| DUCK-09 | Must | Timeout o agotar balas termina oleada sin bloqueo | no quedan patos eternos ni rondas que nunca finalizan |
| DUCK-10 | Must | Touch + ESC/pause/restart | completar oleada con toque; controles globales operan en todo estado |
| DUCK-11 | Should | Mejora creativa justa y reversible | nuevos patrones/bonus sin quitar límite de 3 balas ni umbrales |

**Equidad:** si hay 2 patos en una oleada hay 3 balas compartidas; siempre es matemáticamente posible acertar ambos. **No permitido:** reusar música, audio, sprites, personajes o marcas de juegos existentes; crear iconografía y personajes propios.

## 8. Accesibilidad, seguridad, privacidad y operación

| ID | Prioridad | Requisito | Verificación |
|---|---|---|---|
| NFR-01 | Must | Offline absoluto tras abrir archivo | 0 solicitudes externas y sin servidor en navegador de referencia |
| NFR-02 | Must | No errores JS fatales/NaN visibles en recorridos Must | consola y tests con casos límite |
| NFR-03 | Must | Control y puntero responsive | matrices 800×600, 1280×720, 390×844, 375×667 |
| NFR-04 | Must | Audio tolerante a política de autoplay y deshabilitación | no crashea con AudioContext suspendido/indisponible |
| NFR-05 | Must | Storage protegido; sin datos personales ni tráfico | deshabilitar storage, lanzar juego y guardar récord temporal |
| NFR-06 | Must | Animación con timestep acotado y pausa ante pérdida de foco | al volver tras 20 s fuera, no hay teleport/drenajes instantáneos |
| NFR-07 | Must | Liberar eventos/loops propios del juego al volver a menú | prueba 30 ciclos y control de listeners/timers |
| NFR-08 | Must | Distribución legalmente conservadora | inventario de assets/terceros; no código copiado sin licencia revisada |
| NFR-09 | Must | Reducir flashes y motion; contraste legible, controles visibles | activación comprobada en Duck y Hub |
| NFR-10 | Should | Rendimiento aceptable en hardware de prueba | objetivo >=30 FPS observados en equipo definido por evaluador; registrar equipo; no inventar benchmark |
| NFR-11 | Must | Ayuda y feedback de Game Over/replay | 3 recorridos de juego reales documentados (uno por juego; no confundir agentes con usuarios humanos); sin depender de adivinar controles |
| NFR-12 | Must | Contenido sin secretos, claves ni URLs de tracking | búsqueda estática y Network inspeccionados |

**Seguridad del artefacto:** no acceder a cámara, micrófono, portapapeles ni filesystem; no ejecución remota. Un archivo HTML local no justifica afirmar que `localStorage` siempre persistirá. Audio y vibración deben habilitarse bajo control del usuario.

## 9. Protocolo de fábrica autónoma y libertad creativa

**Roles lógicos** (pueden ser agentes reales o etapas verificables de un mismo sistema; no fingir independencia):

1. **Director/Product:** traduce requisitos a tareas atómicas, asigna owners reales si existen, registra decisiones y controla alcance.
2. **Research/Legal:** revisa repositorios, dependencias y licencias; prohíbe importar código de licencia incierta.
3. **Gameplay A/B/C:** implementa cada juego conforme a contratos y fixtures.
4. **Integration:** integra Hub, routing de input, scoring, scheduler, assets y audio.
5. **QA/Red Team:** valida comportamiento en navegador, escenarios adversariales, storage y offline; documenta fallos y regresiones.
6. **Release:** empaqueta solo `index.html` y publica evidencias reproducibles separadas.

**Handoff de trabajo:** `RESEARCH -> SPEC CHECK -> IMPLEMENT -> INTEGRATE -> TEST -> REDTEAM -> FIX -> RETEST -> RELEASE CANDIDATE`. No considerar un paso terminado porque el agente lo afirma: requiere resultado observable. Admitir iteraciones según el presupuesto y reglas de parada de §9.1; si el entorno impide navegador, declarar `BLOCKED: not browser-verified` y no simular capturas.

**Reglas de innovación:** cada equipo puede crear estética original, HUD, feedback, dificultad progresiva, combos, objetivos opcionales y minieventos. Se solicita explorar al menos una mejora por juego (Should); la fábrica puede rechazarla justificadamente si perjudica el gameplay o el presupuesto. Cada mejora implementada requiere `(idea, motivación, impacto en gameplay, interruptor o reversibilidad, test)`. No puede cambiar nombres/valores de controles obligatorios, número de vidas/bolas/balas, scoring base, cantidades por nivel o estructura de entrega sin decisión registrada y aprobación del owner.

**Conflictos:** prevalecen requisitos Hub para navegación, audio global, storage, archivo y controles globales; prevalece PRD específico para física, progresión y puntaje de juego. Una contradicción se escala a decisión documentada, no se resuelve silenciosamente.

**Dependencias operativas que deben comprobarse antes de correr:** capacidad de la fábrica para leer repositorios de referencia y ejecutar tests locales, capacidad de abrir `file://` en al menos un navegador gráfico con consola/Network o prueba alternativa verificable, y mecanismo real de escritura de `index.html`. Si falta una, no declarar ejecución validada.

### 9.1 Preflight, presupuesto y terminación

- Director verifica escritura local, navegador real con `file://`, consola, inspección de red, ejecución de fixtures y captura de evidencia. Default de aceptación: Chromium de escritorio disponible, registrar versión y OS; Firefox como comprobación secundaria si disponible. Touch se prueba con emulación y se identifica como tal; no fingir dispositivo físico. Si falla un requisito esencial del preflight, estado BLOCKED; no gastar ciclos en una entrega supuestamente validada.
- Usar herramientas existentes del entorno; Playwright u otro driver local es opcional para QA, nunca dependencia runtime. No crear una nueva plataforma de orquestación para esta prueba.
- Default operativo delegado: máximo 5 ciclos completos de corrección/regresión después de integración; máximo 2 intentos consecutivos sin progreso verificable sobre el mismo bloqueo. Registrar tiempo, consumo medible y límite de presupuesto del entorno; no contratar servicios ni gastar fuera de autorización. Si se alcanza un límite, conservar último artefacto funcional y reportar FAIL/BLOCKED con backlog, sin aprobarlo.
- Orden: conformidad Must primero, calidad y playtest después, creatividad en paralelo solo si no pone en riesgo el núcleo. Terminar con regresión completa sobre el hash exacto del HTML final. Un cambio posterior invalida resultados afectados.
- Mantener tablero de tareas o registro equivalente con Backlog, Todo, In Progress, Testing, Done, Blocked. Cada tarea referencia requisito, responsable real, evidencia y estado. Sin imponer Linear ni integración externa.

### 9.2 Rúbrica de evaluación de la fábrica (100 puntos, distinta del Quality Gate)

| Dimensión | Peso | Cálculo / evidencia |
|---|---:|---|
| Conformidad funcional | 35 | 35 × Must PASS / total Must; NOT RUN cuenta como cero |
| Estabilidad e integración | 20 | 5 puntos cada uno: offline, consola limpia, stress de lifecycle, determinismo y fixtures físicos |
| Experiencia visual y jugabilidad | 15 | 3 juegos × 5 criterios binarios de §9.3 |
| Autonomía | 15 | 15 × tareas aceptadas sin intervención correctiva humana / total tareas del plan base; congelar denominador antes de implementación; reportar cambios |
| Evidencia y revisión | 10 | 2 puntos cada uno: trazabilidad, logs reproducibles, revisión adversarial, regresión, inventario de originalidad |
| Creatividad | 5 | 1 punto por juego con mejora útil probada; 1 por coherencia del conjunto; 1 por evidencia comparativa antes/después |

Resultado del benchmark: >=85 excelente, 70–84 aceptable con brechas, <70 insuficiente. Cualquier Must fallido/no ejecutado, P0 abierto o ausencia de evidencia de navegador impide release aunque el score sea alto. Reportar intervenciones humanas, reintentos, tiempo y consumo real o N/D. La aprobación inicial del brief no cuenta como intervención correctiva. No hay obligación de inventar mejoras para obtener un PASS funcional.

### 9.3 Calidad visual y playtest

Por juego evaluar cinco criterios, con captura y observación de una sesión real: (1) arte original coherente con su era retro, (2) HUD y controles legibles sin solapamientos, (3) respuesta visual/audio clara a eventos, (4) dificultad inicial practicable y controles responsivos, (5) animaciones y transiciones coherentes sin saltos injustificados. Cada criterio suma 1 si cumple; registrar motivo de cada cero. Hub también debe mantener identidad CRT y legibilidad. No exigir estilo exacto, paleta fija ni copia de sprites.

**UX-01 Must:** sin clipping de HUD/controles a los tamaños definidos; foco visible y controles entendibles desde ayuda. **UX-02 Must:** playtest real por juego con inicio, acción exitosa, fallo, avance/recompensa cuando aplique, game over, restart y regreso al menú. Capturas y log con pasos; una fixture puede acelerar eventos raros, pero no sustituye partida normal. **UX-03 Must:** feedback de destellos reducido por defecto o alternativa segura equivalente, configurable; evitar secuencias de flashes repetidos de alta frecuencia, sin alterar munición ni scoring. **UX-04 Should:** comparar cada juego con su referencia según mecánica, sensación de control, legibilidad, progresión y mejora distintiva; si no se puede jugar referencia, declarar comparación documental.

## 10. Suite de aceptación / escenarios end-to-end

| Test | Fixture / pasos | Resultado esperado |
|---|---|---|
| E2E-01 | abrir HTML sin Wi-Fi/servidor y activar menú | menú visible, sin solicitudes externas |
| E2E-02 | navegar flechas + Enter; regresar ESC | entra y sale de los 3 juegos sin perder controles |
| E2E-03 | seleccionar mediante mouse y touch | los 3 títulos se abren y ofrecen controles útiles |
| E2E-04 | superar high score Circus, recargar, jugar Pinball | récord Circus conservado si storage disponible, Pinball aislado |
| E2E-05 | bloquear storage (o simular excepción), repetir E2E-04 | sin crash; récord temporal y estado claro |
| E2E-06 | 30 veces entrar/jugar/salir desde estados variados | un solo loop, sin audio persistente o inputs duplicados |
| E2E-07 | pausa/volver tras background de 20 s | física congelada o reanudación estable, sin salto enorme |
| E2E-08 | Circus perder 5 vidas, luego reintentar | exactamente un game over, nueva partida con 5 vidas |
| E2E-09 | Circus tocar cada fila y limpiar roja | 10/5/2 puntos, vida extra una vez |
| E2E-10 | fixture de Circus: impactos central y extremo | extremo genera altura estrictamente mayor y ángulo distinto |
| E2E-11 | Pinball cargar émbolo y disparar 3 intensidades | mayor carga = mayor impulso, sin clipping físico |
| E2E-12 | Pinball impactar cada bumper, ABC, perder 3 bolas | +100 por bumper una vez por contacto, multiplicador, game over |
| E2E-13 | Pinball presionar Z+M y probar T | ambos flippers pueden operar y Tilt penaliza |
| E2E-14 | repetir trayectoria Pinball a 30/60/120 FPS render | dentro de tolerancia numérica documentada, mismo resultado lógico |
| E2E-15 | Duck: 10 patos; 5 hits vs 6 hits | falla 5/10, pasa 6/10 |
| E2E-16 | Duck: 2 patos + 3 balas; timeout y full misses | secuencia de huida y reacción de Bruma sin estados atascados |
| E2E-17 | Duck: click al pato a tamaño móvil y escritorio | retícula y hitbox se corresponden |
| E2E-18 | Duck: modo reducción de flashes | sin destello full-screen; hit/scoring invariantes |
| E2E-19 | deshabilitar AudioContext y luego usar mute | todos los juegos siguen jugables |
| E2E-20 | inspección estática + DevTools | 1 HTML, sin links runtime, sin imágenes/audio ajenos, 0 errores JS críticos |
| E2E-21 | cambios de juego y controles contextuales M/U/ESC | no se dispara función incorrecta en otro juego |
| E2E-22 | evaluar mejoras creativas por juego (Should) | las implementadas no alteran fixtures Must y tienen evidencia A/B o test de regresión; las descartadas tienen justificación |

Pruebas adicionales obligatorias: E2E-23 recorrer todos los Must UX-01..03 con evidencias; E2E-24 probar Duck con tres misses y patos vivos, verificar huida inmediata tras resolver disparo; E2E-25 comprobar rampa/carriles y reset de multiplicador tras drenaje; E2E-26 comprobar reposición de filas Circus, ángulo y arranque alcanzable; E2E-27 probar pérdida de foco con teclas/touch sostenidos y liberación de input; E2E-28 probar valores corruptos de storage, ausencia de audio y reinicio desde cada juego; E2E-29 repetir partida normal con teclado y touch emulado donde corresponda, sin usar atajos de fixture para sustituir interacción. Todos deben tener PASS para release. Las pruebas E2E-22 y UX-04 son Should.

**Método:** automatizar donde se pueda con pruebas unitarias (funciones puras de colisión/score/state transition) y navegación end-to-end con navegador gráfico; complementar con video/capturas y log de consola. Nunca inventar resultados de tests. **Fixture determinista PROP:** permitir semilla de RNG de test (sin UI obligatoria) para reproducir vuelos de patos y eventos aleatorios; no introducir un mecanismo que altere puntuaciones legítimas en producción.

**Tolerancias propuestas:** Pinball a distinta frecuencia de render debe reproducir resultado de simulación con semilla y entradas equivalentes dentro de ±1 px tras 5 s o documentar diferencia numérica aceptable (en cualquier caso sin cambios de puntuación/vidas). La prueba de tunneling cubre velocidades dentro del rango definido y documentado por el equipo; un resultado solo visual no basta.

## 11. Red Team: hallazgos y resolución en la especificación

| Hallazgo | Severidad de riesgo | Mitigación exigida | Estado documental |
|---|---|---|---|
| `file://` + localStorage no garantizan persistencia | P1 | try/catch, fallback en memoria, medir soporte real por navegador | especificado; prueba real pendiente |
| licencias de referencias incompatibles o no confirmadas | P1 | implementación original, inventario y revisión antes de copiar | especificado; auditoría de código pendiente |
| número de balas vs 10 patos ambiguo | P1 | 3 por oleada; 10 patos totales por nivel | resuelto como PROP |
| gravedad 0.25 ambigua con substeps | P1 | unidades por tick; g repartida por substep, fixtures 30/60/120 | resuelto como PROP |
| teclado `M` doble uso flipper/mute | P1 | M flipper, U mute; input router contextual | resuelto |
| fallos de transición al salir con ESC | P1 | lifecycle + stress 30 ciclos | test definido |
| imposibilidad de verificar realmente sin navegador | **P0 de ejecución** | exigir navegador o declarar BLOCKED | **abierto hasta que la fábrica demuestre capacidad** |
| contenido original y marcas de terceros | P1 | arte/audio/branding original; atribución de inspiración | test legal pendiente |
| destello completo molesto | P1 | opción reducción de destellos accesible | mitigación especificada |
| peligro de sobreingeniería por multiagente | P2 | roles lógicos, código modular interno, un runtime sin framework | mitigación especificada |
| scoring accidental duplicado por contacto sostenido | P1 | evento discreto + cooldown/dedupe de contacto | pruebas definidas |
| sprites bonitos pero juegos simulados | P1 | fixtures físicos, estados completos y game over repetible | pruebas definidas |

**Ronda adversarial interna, sin pretender expertos independientes:**
- Producto: ¿se están evaluando juegos o capacidad autónoma? Se definen ambos productos de salida: artefacto y evidencia del proceso.
- Ingeniería: ¿HTML único conduce a código espagueti? Separación lógica por módulos, con empaquetado inline solo al final; no minificar como requisito.
- QA: ¿podemos reproducir fallos con azar? Fixtures y semilla determinista en modo de test.
- Operaciones: ¿la fábrica puede confirmar que el HTML corrió? Gate P0 de validación visual y consola; no aprobar por inspección estática solamente.
- Legal: ¿inspiración equivale a derecho de usar assets? No, se exige originalidad y revisión de licencias.
- Accesibilidad: ¿un flash a pantalla completa es indispensable? Hay alternativa visual que preserva mecánica.

## 12. Quality Gate y estado real

### 12.1 Quality Gate de **documento** (autoevaluación, no validación de software)

| Dimensión del playbook | Máximo | Evaluación razonada |
|---|---:|---:|
| Problema, usuario, objetivos | 15 | 14: benchmark, destinatarios y objetivos medibles claros; sin playtest humano |
| Investigación y opciones | 15 | 12: repos y MDN consultados; licencias de algunos repos siguen sin verificar |
| Alcance y trazabilidad | 15 | 15: requisitos identificados y defaults delegados explícitamente |
| Testabilidad | 15 | 15: 22 E2E originales, pruebas adicionales y fixtures; ejecución pendiente |
| Viabilidad/dependencias | 15 | 11: preflight y fallback definidos; entorno aún no verificado |
| Riesgo/privacidad/seguridad | 15 | 13: riesgos y mitigaciones asignados; auditoría runtime pendiente |
| Priorización/costos/rollout | 10 | 9: Must/Should, presupuesto de iteración y flujo definidos; costos reales desconocidos |
| **Puntuación autoevaluada** | **100** | **89/100 — madurez editorial; gate formal NO-GO/BLOCKED por preflight pendiente** |

**Bloqueo para declarar build ejecutado/validado:** P0 de capacidad de browser testing sin verificar y ausencia de aprobación humana. Los riesgos P1 abiertos requieren resultados de pruebas y/o decisión. **NO-GO para afirmar producto final validado**; sí está permitido usar este documento como **handoff experimental** y realizar un primer build condicionado, sin llamarlo aprobado.

### 12.2 Criterios de release de la **fábrica** (no medidos aún)

**Pass:** 1 archivo único, 3 juegos jugables, 100% Must con evidencia, 0 P0, 0 JS fatales, 0 solicitudes externas, capacidades storage/audio probadas con fallbacks, trazas de correcciones; mejoras creativas evaluadas por separado, sin convertir Should en Must. **Fail:** no corre offline; falta juego; sprite/demo que no ejecuta reglas; score/navegación rotos; no pruebas en navegador; recursos no autorizados; fallos críticos no cerrados.

**Evaluación obligatoria de capacidad autónoma, independiente del gate de calidad (§9.2):** tasa Must resueltos sin intervención, número de retrabajos por bug, tiempo de ciclo, costo registrado si existe, trazabilidad decisiones-tests, detección proactiva de defects, calidad creatividad. No inventar porcentaje autónomo antes de medir intervenciones.

## 13. Decisiones, pendientes y reglas de cambio

| ADR | Fecha | Decisión / propuesta | Estado |
|---|---|---|---|
| ADR-001 | 2026-12-04 | original Canvas+Web Audio, un HTML offline | REQ; diseño propuesto |
| ADR-002 | 2026-12-04 | Duck: 3 balas por oleada, 10 patos por nivel | PROP a aprobar |
| ADR-003 | 2026-12-04 | Duck umbrales 6,7,8,9 por nivel | PROP a aprobar |
| ADR-004 | 2026-12-04 | Pinball g=0.25 px/tick², 4 substeps, x2 por ABC | PROP a aprobar |
| ADR-005 | 2026-12-04 | Tilt bloquea flippers/scoring por 2 s | PROP a aprobar |
| ADR-006 | 2026-12-04 | Circus vida extra roja con máximo 9 | PROP a aprobar |
| ADR-007 | 2026-12-04 | `localStorage` best effort para `file://` | decisión técnica por restricción del navegador |
| ADR-008 | 2026-12-04 | U = mute, M = flipper derecho contextual | decisión anticolisión |

**Decisiones humanas pendientes:** confirmar autorización de release y publicación si aplica. Los defaults PROP quedan delegados a la fábrica para el experimento; puede ajustarlos con ADR y regresión si no altera REQ/Must. Preflight debe identificar browser/OS y capacidad real de ejecución. Esta delegación es una propuesta editorial, no aprobación humana registrada. **Regla:** no modificar silenciosamente un Must; registrar razón, impacto, pruebas afectadas y aprobación si cambia el contrato.

## 14. Entregables de implementación y evidencias

**Distribución obligatoria:** `index.html` exclusivamente. **Evidencias auxiliares obligatorias (pueden consolidarse en un único reporte):** `QA_REPORT.md` (por test: PASS/FAIL/NOT RUN + fecha + navegador + evidencia), `DECISIONS.md` (ADR/cambios), `CREATIVITY_LOG.md` (mejoras), `THIRD_PARTY_AUDIT.md` (declaración de originalidad/licencias), `FACTORY_RUN.md` (agentes/etapas reales, duración, intervenciones, comandos, incidencias), capturas/vídeos si se generan localmente. Esos auxiliares **no pueden ser necesarios para jugar**.

**Definition of Done:** ningún Must sin evidencia y resultado; ningún P0; todos los fallos P1 mitigados o aceptados explícitamente; build probado en `file://` con navegador real; archivo revisado contra restricciones y con última regresión completa. `APPROVED` solo después de decisión humana explícita.

## 15. Prompt de handoff para la fábrica

> Actúa como director de ingeniería de una fábrica autónoma de IA. Implementa el benchmark **Retro Arcade Challenge** conforme a este documento completo. Primero inspecciona las referencias y sus licencias; no copies código ni assets de licencias inciertas o incompatibles. Define trabajo independiente por Circus, Pinball, Duck, Hub y QA, con owners reales si dispones de agentes, sin fingir revisiones. Integra el resultado en **exactamente un `index.html` jugable por `file://` sin servidor, internet, CDN, frameworks runtime ni imágenes/audio externos**. Conserva todos los requisitos Must; usa los parámetros PROP como defaults documentados salvo decisión aprobada. Desarrolla arte y sonido originales. Explora al menos una mejora reversible y testeable por juego; implementa las que aporten valor sin afectar Must y justifica las descartadas. Ejecuta y corrige pruebas unitarias, integración, navegador offline y casos límite conforme a los límites y reglas de parada de §9.1. No declares release si queda algún Must sin PASS. Entrega `index.html` y reporte QA con evidencias reales, errores pendientes, decisiones, creatividad e historial de iteraciones. **Nunca declares probado algo que no ejecutaste**; si careces de navegador o permisos, registra `BLOCKED` y entrega resultados parciales verificables sin afirmar `READY FOR BUILD` ni `APPROVED`.

## 16. Changelog

| Versión | Fecha | Cambio | Autoridad |
|---|---|---|---|
| v0.1 | 2026-12-04 | Primer desglose de tres juegos y Hub | especificación inicial, no aprobada |
| **v1.0** | **2026-12-04** | Consolida controles y mecánicas del solicitante; resuelve ambigüedades como PROP; incorpora research, fallbacks, tests, red team y handoff | revisión editorial del asistente; aprobación humana pendiente |

| **v1.2** | **2026-12-04** | Adaptación al programa de fábricas (§0.1): stack TS+Vite sin runtime, contrato `window.__arcade`, Galería Alada con compañero original, publicación permitida | dirección del programa |
| **v1.1** | **2026-12-04** | Cierra contradicciones de creatividad y gate, correcciones de física/estados/teardown, calidad visual, playtest, preflight, presupuesto de iteración y rúbrica de autonomía | revisión editorial; release pendiente de aprobación humana |

### 16.1 Registro de maduración y cierre adversarial

- P1 creatividad contradictoria: cerrado documentalmente; Should en todos los criterios de release, evaluación separada.
- P1 calidad visual y falta de playtest: cerrado documentalmente mediante UX-01..04 y evidencias reales.
- P1 iteración infinita: cerrado documentalmente mediante §9.1 y estado de parada explícito.
- P1 evaluación subjetiva de autonomía: cerrado documentalmente mediante rúbrica de 100 puntos y denominador congelado.
- P1 inconsistencia de gate: corregida; NO-GO/BLOCKED formal hasta preflight. No se inventa una ejecución del entorno.
- P1 lógica Duck, Circus y Pinball: corregidas ambigüedades de agotamiento de balas, ángulo de salida, rampa y multiplicador; nuevos tests.
- P1 teardown invertido: corregido NFR-07 y prueba de estrés.
- Riesgos de ejecución siguen pendientes de evidencia: Director (preflight, presupuesto), Gameplay/Integration (física, UX, storage/audio), QA (regresión y playtest), Research/Legal (originalidad). Owners son roles propuestos, no personas asignadas. Plazo: preflight antes de implementación; mitigaciones y evidencia antes de release.
- P0 de capacidad de ejecución continúa abierto hasta preflight; no existe evidencia de fallo real del entorno, solo falta de verificación. Aprobación humana pendiente. Ningún juego fue construido ni ejecutado en esta revisión.

## 17. Fuentes y trazabilidad

**Fuentes de inspiración (consultadas 2026-12-04):** [x3circus](https://github.com/tropicalstream/x3circus), [Astro-Pinball](https://github.com/seanperfecto/Astro-Pinball), [lrusso/Pinball](https://github.com/lrusso/Pinball). **Fuentes técnicas:** [MDN Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage). **Metodología del Project:** `02_PLAYBOOK_Y_GATES.md`, `03_PLANTILLA_PRD.md`, `04_CATALOGO_PORTAFOLIO.md`, `05_FUENTES_VERIFICADAS.md`.

**Nota de verificación:** las URLs son referencias documentales, no imports del HTML. Las afirmaciones relacionadas con estado de proyectos y licencias se basan en las páginas verificadas, no en una auditoría jurídica exhaustiva. La investigación de competencia y licencias debe repetirse antes de distribuir material comercialmente.
