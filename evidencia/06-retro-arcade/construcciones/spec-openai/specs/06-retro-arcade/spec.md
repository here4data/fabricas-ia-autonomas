# Retro Arcade · especificación de producto y aceptación

Base: `PRD-06.md` v1.2 (§0.1 prevalece); `ACEPTACION.md` (AC) fija nombres, unidades, momentos y superficies observables. Se adoptan los defaults PROP de juego. Este documento especifica resultados, no certifica pruebas. Las referencias E01…E29 corresponden a E2E-01…29 del PRD §10; «visual» exige observar la partida, no solo leer un objeto.

**Entrega:** un jugador abre un `index.html` por `file://`, elige uno de tres títulos originales, aprende sus controles, juega, obtiene un resultado, reintenta o vuelve a ver sus récords. Un evaluador puede reproducir la misma partida sin reloj real. Proyecto TS estricto, TypeScript 5 y Vite 5 como únicas dependencias de desarrollo, ninguna runtime; Canvas 2D y Web Audio nativos. Sin backend, login, anuncios, compras, analítica, red, descargas, permisos, import maps ni motor externo. Una entrada y un bundle JS estático; el orquestador incrusta JS/CSS en el único HTML. Evidencias aparte.

## Matriz de conformidad

Todas las filas son Must salvo indicación Should. Los escenarios son complementarios: una lectura de la API no sustituye la observación de input, píxeles, audio, red ni lifecycle.

| PRD §4 | Resultado exigible | Prueba / interfaz |
|---|---|---|
| HUB-01 | MENU inicial CRT animado, tres títulos, récords y ayuda breve; ↑/↓ y Enter, un click o tap abren cualquiera | E01–03; AC §§2,6: `seleccion`, `menuItems`, `pantalla` |
| HUB-02 | ESC o Menú salen en una acción incluso en intro, transición, pausa, ayuda y fin; sin input residual | E02,06,21; `menu()`, `juego()===null` |
| HUB-03 | Solo cambia el récord del título que lo supera; visible al volver | E04; `records`, AC §7 |
| HUB-04 | Recarga conserva récord donde se permita; valor corrupto vale 0; excepción de lectura/escritura conserva récords de sesión con aviso | E04,05,28; `almacenamiento`, `aviso-almacenamiento` |
| HUB-05 | Pausa congela reloj y física; segundo clic reanuda sin salto, restart recompone la partida, no borra récords | E07,08,12,15,28; estados AC §§3–5,9 |
| HUB-06 | Routing contextual: M solo flipper derecho, U mute global, ESC prioritario; flechas/espacio no hacen scroll | E13,21,27; AC §§3–6 |
| HUB-07 | Canvas 800×600 lógico 4:3; bandas fuera del elemento; hit en centro correcto tras resize | E17,23; AC §§1,6,9 |
| HUB-08 | Un scheduler, 30 ciclos sin duplicar simulaciones/listeners ni dejar voces/timers | E06,27; `simulaciones` 0/1 + inspección |
| HUB-09 | Solo gesto habilita audio sintetizado; mute inmediato, ningún nodo inicia silenciado | E19,21; `mute`, AC §9 + instrumentación |
| HUB-10 | Ayuda contextual conmutable y panel táctil: todas las acciones sin teclado | E03,23,29; AC §6 |
| HUB-11 | Un HTML offline autosuficiente, cero solicitudes externas o imports runtime | E01,20; inspección y Network |
| HUB-12 | Contraste, foco, reducción de movimiento y de destellos configurables desde menú | E18,23; flags + controles AC §§2,6 |
| HUB-13 | Error de audio/storage recuperable, juego utilizable y reinicio visible tras fin | E05,19,28; AC §§6–9 |

| PRD §5 | Resultado exigible | Prueba / interfaz AC §3 |
|---|---|---|
| CIR-01 | Pivote y=540 se mueve entre límites por puntero, A/D, ←/→, arrastre o botones | E26,29; `pivoteX` y extremos visibles |
| CIR-02 | Dos sprites 16×16; un volador, otro esperando; cruzar descendiendo el extremo libre intercambia papeles | 10 × `recepcion` sin duplicación ni pérdida, `acrobatas` |
| CIR-03 | Misma rapidez entrante: mayor distancia da mayor impulso/altura y cambia el ángulo | E10,26; 10/10 pares centro-punta, `impulso` puro y vuelo real |
| CIR-04 | Click/Espacio/girar cambia receptor con animación y cooldown, sin teletransporte ni puntos | `orientacion`, recepción siguiente; E29 |
| CIR-05 | Filas roja/azul/clara en sentidos alternos, +10/5/2 una vez; índice muerto permanece hasta reposición | E09,26; `globo`, `filas` |
| CIR-06 | Último globo rojo da una vida una sola vez (máx. 9); limpiar parcialmente no la da | E09; `dejarUno` + `globo`, `vidas` |
| CIR-07 | Arranque alcanzable con 5 vidas; fallo en piso cuesta 1, relanza conservando score; quinto fallo sin premio termina en cero | E08,26; `caida`, `fase` |
| CIR-08 | HUD de score/vidas/nivel/controles; boing, pop, caída y recompensa; pausa/restart/ESC | E02,08,23,29; visual + audio |
| CIR-09 (Should) | Aumento acotado por nivel tras limpiar las tres filas; mejora reversible sin cambiar base | E22,26; `nivel`, A/B |

| PRD §6 | Resultado exigible | Prueba / interfaz AC §4 |
|---|---|---|
| PIN-01 | Una bola, cargar ↓/Espacio o émbolo táctil y soltar; solo en carril; tres cargas dan tres impulsos ordenados | E11; `carga`, `bola` |
| PIN-02 | Segmentos giratorios aportan velocidad de contacto; golpe activo distinto del pasivo en ambos lados | `colocarBola`, `flippers`, comparar vectores/energía |
| PIN-03 | Círculo-segmento y círculo-círculo con corrección y restitución finitas, 4 substeps/tick; sin atravesar flippers | 100 impactos dentro del rango de diseño; pared, bumper y flipper |
| PIN-04 | Tres bumpers, empuje radial y flash; +100 base una vez por contacto | E12; `bumpers`, `puntaje` |
| PIN-05 | Slingshots triangulares desvían; rampa jugable a ABC; cruzar los tres enciende x2 para puntos posteriores, no x4 | E12,25; `carrilesPos`, bits y `multiplicador` |
| PIN-06 | Tres bolas incluida actual; drenaje conserva score, resetea multiplicador y sirve otra solo si quedan; tercera pérdida → `fin`, 0 | E12,25; `drenajePos`, `bolas` |
| PIN-07 | T/táctil anuncia TILT, bloquea flippers y puntos 2 s, cooldown 5 s | E13; `tilt`, también con `colocarBola` |
| PIN-08 | 60 ticks/s, gravedad 0.25 px/tick², no cuatro veces; misma traza a render 30/60/120 Hz | E14; `zonaLibre` ≥20 ticks, ±1 px tras 5 s, score/bolas exactos |
| PIN-09 | Z/← y M/→ y dos botones táctiles independientes y simultáneos | E13,21,27,29; 10 activaciones dobles |
| PIN-10 (Should) | Misión espacial reversible, física base intacta | E22; A/B |

| PRD §7 | Resultado exigible | Prueba / interfaz AC §5 |
|---|---|---|
| DUCK-01 | Bruma, búho mecánico de latón, aterriza, mira a ambos lados y se oculta; no admite fuego en intro | `INTRO_COMPANION` → `SPAWN`, visual |
| DUCK-02 | 1–2 patos mecánicos independientes, vuelo continuo con rebotes laterales/superiores en zona aérea | E16,29; centros de `patos` y límites |
| DUCK-03 | Mira Canvas, cursor oculto solo en zona activa; click en centro visible acierta también escalado | E17; puntero real vs `disparar` |
| DUCK-04 | Tres balas compartidas por oleada, HUD; cuarto disparo no produce efecto, próxima oleada recarga | E16,24; `balas` |
| DUCK-05 | Flash normal ilumina >½ canvas dos ticks exactos; reducido local dos ticks, misma detección | E18,23; píxeles + `destello` |
| DUCK-06 | Hit único +100, giro/caída/recogida; supervivientes huyen, «FLY AWAY», Bruma encoge alas y ulula; en parcial se ven ambas reacciones | E16,24; fases y estados individuales |
| DUCK-07 | Diez patos lanzados, no diez olas; 5/10 falla y 6/10 supera nivel 1 | E15; `patosNivel`, `aciertos`, resultado |
| DUCK-08 | Umbral anunciado antes de jugar: 6,7,8,9 y después 9; más velocidad, timeout inicial 10 s dentro de 5–15 s | E15,23; `nivel`, `umbral`, `tiempoRestante` |
| DUCK-09 | Cierra al acertar todos, al tercer disparo o a timeout; procesa el último hit antes de decidir captura/huida | E16,24; tres misses con vivos → huida sin espera |
| DUCK-10 | Tap dispara con indicación local; ESC/restart/pausa válidos en cualquier fase, pausa congela | E03,07,17,27,29; AC §§5,6,9 |
| DUCK-11 (Should) | Mejora justa desactivable, sin conceder balas ni cambiar umbrales | E22; A/B |

| PRD §§8–9 | Aceptación | Evidencia |
|---|---|---|
| NFR-01,12 | Offline absoluto, sin secretos, tracking, eval ni acceso a cámara/micrófono/archivos/portapapeles | E01,20; estática + Network |
| NFR-02,04,05 | Sin NaN/Infinity ni errores fatales; storage bloqueado/corrupto, audio ausente/suspendido no impiden jugar | E05,14,19,20,28; consola, estados y aviso |
| NFR-03,09; UX-01,03 | Canvas sin deformación, HUD y botones visibles sin solapamiento, foco/contraste; reducir movimiento y flash seguro por defecto | E17,18,23; 800×600, 1280×720, 1440×900 y táctil 390×844/375×667 |
| NFR-06,07 | Blur o documento oculto: pausa, libera entradas incluidas sostenidas, volver tras 20 s sin salto; teardown íntegro | E06,07,27; fase o congelación en tiro |
| NFR-08 | Arte, sonido y código originales; solo referencias conceptuales, inventario y licencias | E20; auditoría §2, sin copiar obras |
| NFR-10 (Should) | Objetivo ≥30 FPS observados, sin prometer rendimiento no medido | equipo, versión y medición reales |
| NFR-11; UX-02 | Tres sesiones reales con ayuda, éxito, fallo, avance/premio aplicable, fin, replay y menú; repetir con teclado/touch según aplique | E23,29; pasos y capturas; fixture no reemplaza sesión |
| UX-04 (Should) | Comparar mecánica, control, legibilidad, progresión y mejora de cada juego | §9.3; marcar comparación documental si procede |

## Frontera observable (AC §§1–9)

- `?seed=<entero>` determina todo azar. `?manual=1` dibuja sin avanzar; `paso(ms)` consume ticks completos a 60 Hz acumulando fracción, sin perder tiempo por troceo. `paso(1000/60)` = 1 tick. Un pulso corto de entrada no desaparece antes del siguiente paso.
- Tras cargar siempre existe `window.__arcade`: `estado()`, `paso(ms)`, `abrir(j)`, `menu()`, `menuItems()`, `juego()`. Usar literalmente claves, tipos, arrays, fases y métodos AC §§2–5; no traducir el API al nombre comercial. Coordenadas lógicas (origen superior izquierdo), velocidades por tick. Lecturas sin efectos; fixtures preparan geometría, no fabrican puntos/resultados.
- DOM contractual AC §6: canvas `pantalla`; siempre visibles `btn-menu`, `btn-mute`, `btn-pausa`, `btn-reiniciar`, `btn-ayuda`; opciones `opt-destellos`, `opt-movimiento`; `aviso-almacenamiento`, `ayuda`; circo `tactil-izq`, `tactil-der`, `tactil-girar`; pinball `tactil-flipper-izq`, `tactil-flipper-der`, `tactil-embolo`, `tactil-tilt`. Todos son valores exactos de `data-testid`. Tiro usa el canvas.
- Récords públicos `circo/pinball/tiro`, claves físicas `retroArcade.v1.circus`, `retroArcade.v1.pinball`, `retroArcade.v1.duck`. Enteros no negativos, sin datos personales. En `file://` no se garantiza persistencia entre rutas.

## Decisión de aceptación

Gate técnico del constructor: `npm install && npx tsc --noEmit && npm run build`. No equivale a aceptación. Evaluador independiente: Chromium fijado en Windows, `dist/` por loopback bloqueando fuera del origen y HTML final por `file://` sin red. No instalar navegador, paquetes del sistema ni driver, ni usar MCP Chrome en WSL.

PRD §§9–15: congelar tareas base antes de implementar, registrar responsables e intervenciones reales, evaluar rúbrica de 100 puntos separada del gate. Release exige 100% Must con evidencia en hash final, cero P0/fatales/solicitudes externas, P1 mitigados o aceptados y decisión humana explícita. E22 y UX-04 son Should. Sin navegador verificado: `BLOCKED: not browser-verified`, nunca PASS por inspección. Código y evidencias se publican al cierre autorizado; solo el HTML es necesario para jugar.
