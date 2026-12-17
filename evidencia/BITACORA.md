# Bitácora · orquestador genérico de fábricas y PRD 01–03

## 2 dic 2026 · Preparación

**OpenHands con Claude Code vía ACP.** Resuelto sin API keys (detalle en `pilotos/ai-world-atlas/BITACORA-R2.md`, sección "Después del cierre"):

- `acceptEdits` en vez de `bypassPermissions`;
- `CLAUDE_CODE_EXECUTABLE` apuntando al `claude` del usuario, como hace T3 Code;
- sin `CLAUDECODE` en el entorno y con `ANTHROPIC_MODEL=sonnet`;
- la conversación se borra al terminar para liberar el proceso ACP.

**Orquestador genérico `fabricas/`.** Es la máquina de estados de la ronda 2 del Atlas sin nada amarrado a un producto. Cada producto declara en `pilotos/<id>/fabrica.json` su PRD, contrato, criterios y etapas de evaluación.

| Archivo | Qué hace | Lección que aplica |
|---|---|---|
| `comun.py` | Configuración, binarios fijados y entorno | Sin API keys; los hijos no heredan `CLAUDECODE` |
| `puentes.py` | Una sesión de Copilot, Claude u OpenHands | Arranca Canvas si cae y borra la conversación al terminar |
| `carril.py` | Bucle sembrar → construir → evaluar → visual → cerrar | Mide la espera humana aparte. BMAD: siembra `_bmad`, aparta archivos sueltos y rearma una vez la historia bloqueada. OpenSpec: realimenta `validate --strict`. Ralph integrado |
| `preflight.py` | Login, binarios, framework, Canvas, evaluador y carpeta autorizada | Corre antes de cada sesión y no gasta si algo falla |
| `evaluar.py` | Gate de Node en WSL (copia local) y pruebas en Chromium de Windows | Solo una falla del gate corta las etapas siguientes |
| `retro.py` | Encargo de reintento con lo observado, más la lista de criterios en verde | En el Atlas, cc-sdd rompió el mapa al arreglar el zoom |
| `sellar.py` | Sella la suite solo si la referencia pasa, el vacío falla y cada mutante es detectado | En Segundo Cerebro, dos defectos de la suite costaron dos sesiones |
| `cerrar.py` | Entrega en repo propio con `dist/` | La entrega de OpenSpec en el Atlas salió sin datos |
| `telemetria.py` | `factory-run-*.json` real escalado al esquema del PRD 03 | Que el reporte de la fábrica salga de datos, no de narración |

**Prueba de humo `pilotos/humo-medidor`.** Usa el mismo stack de los PRD 01–03: Vite 5, React 18, TypeScript estricto, Tailwind 3 y lucide. Tiene 7 criterios. La suite quedó sellada:

- la referencia pasa los 7 criterios;
- el producto vacío no pasa ninguno;
- 3 mutantes detectados: la fórmula (AC03, AC04 y AC06), el PNG de 800 px (AC05) y el reinicio incompleto (AC06).

**Defectos del evaluador encontrados al sellar:**

- PowerShell envolvía stderr como ErrorRecord y la primera prueba quedaba irreconocible. Se agregó `correr_win.py`.
- Copilot exige al menos 30 créditos por sesión, incluso para la llamada mínima de la revisión previa.
- `config.json` de Copilot es JSONC: la carpeta `pilotos` se agregó por inserción de texto, con respaldo `config.json.bak-fabricas`.

Incidente del operador: al revisar el formato se imprimió en la sesión el token de GitHub que Copilot guarda en ese archivo. No salió del equipo; se recomendó al usuario renovarlo.

## Prueba de humo · 7 fábricas en paralelo

- **Defecto del puente de OpenHands (orquestador).** Un sondeo lento (unos 60 s, con Canvas ocupado) se tomó como caída. El puente dejó de esperar y borró la conversación con el agente todavía trabajando; la construcción salió con código 1 a los 180 s y con el producto a medias. Corregido: ante un sondeo lento verifica `/health` y, si Canvas está vivo, sigue esperando. El carril continúa con su ciclo normal de evaluación y reparación.

**Resultado de la prueba de humo: 7/7 aceptadas, todas en su primera sesión.** Ninguna necesitó reparación, intervención del operador ni acción automática. Cada una pasó dos evaluaciones verdes seguidas, la revisión visual (puntaje 52 con 40/70, nivel ámbar, sin desborde a 390 px) y quedó con su entrega y `dist/`.

| Fábrica | Cliente | Min. activos | Tokens | USD ref. |
|---|---|---:|---:|---:|
| Dark Factory | Copilot | 8,9 | 230 mil | 0,20 |
| Spec Kit | Copilot | 9,8 | 499 mil | 0,21 |
| BMAD | Copilot | 12,2 | 1,94 M | sin precio |
| OpenSpec | Claude Code | 9,1 | 762 mil | 0,31 |
| cc-sdd | Claude Code | 9,7 | 1,34 M | 0,62 |
| Ralph | Claude Code | 17,4 | 471 mil | 0,41 |
| OpenHands | Claude Code ACP | 7,0 | sin recibo | sin recibo |

OpenHands no tiene recibo porque su sesión la cortó el defecto del puente descrito arriba. Su producto igual pasó 7/7. El defecto ya está corregido para las fases siguientes.

**Medición.** `medicion.py` reúne por carril los cinco ejes de los informes:

- tiempo activo y tiempo de espera humana;
- sesiones y curva de fallos;
- tokens, incluidos los del journal de bmad-loop;
- USD de referencia, con la misma regla del Atlas (Copilot = nanoAIU / 10¹¹);
- intervenciones del operador, acciones automáticas y bloqueos de la revisión previa.

**Criterio cumplido.** Las 7 fábricas quedan listas para los PRD 01–03.

## Fase 1 · PRD 01 "Sobrevive al Comité Ejecutivo" · preparación de la suite

**Contrato.** `ACEPTACION.md` expone el mazo jugado (`data-mazo`). Con él la suite calcula fuera del navegador, por búsqueda en profundidad sobre las 2¹² decisiones, una secuencia que lleve a cada uno de los 9 finales y la juega por la interfaz con botones, teclado y arrastre. La simulación sobre mazos aleatorios mostró que todos los finales son alcanzables; `sanity >= 100` solo en ~1 % de los mazos, por eso la suite prueba hasta 500 semillas.

**10 criterios** sobre los 4 de la DoD del PRD:

| Criterio | Qué verifica |
|---|---|
| AC01 | Gate de build |
| AC02 | Stack y estructura |
| AC03 | Mazo y textos de las 24 cartas |
| AC04 | Los 48 deltas y el clamp |
| AC05 | 9 finales y prioridad de derrota |
| AC06 | Swipe con mouse y táctil real vía CDP, umbral, captura de puntero, teclado y guardia |
| AC07 | Preview |
| AC08 | Récord |
| AC09 | PNG y portapapeles |
| AC10 | Estética, sin red ni errores de consola |

**El sellado atrapó cuatro defectos de la suite o del evaluador antes de que una fábrica pagara por ellos:**

1. Un `ResourceWarning` de la suite se intercaló entre `...` y `ok`, y el evaluador leyó "C" como veredicto. La referencia salía falsamente en FAIL de AC09. Corregido en la suite (`read_bytes`) y en el evaluador (`PYTHONWARNINGS` y un lector de veredictos que solo acepta ok, FAIL, ERROR o skipped).
2. El mutante `sin-clamp` sobrevivió. Fuera de 0..100 el juego termina en el acto, así que el clamp solo se ve en las barras finales del PNG. Nueva prueba: en una partida donde el valor sin clamp queda bajo 0, ninguna barra del PNG puede tener ancho negativo.
3. El mutante `sin-guardia` sobrevivió. Con cierres de React desactualizados, dos `ArrowRight` aplican una sola decisión aun sin guardia. Nueva prueba: `ArrowRight` y de inmediato `ArrowLeft` deben aplicar solo la derecha.
4. Una carpeta de mutante quedó bloqueada por Windows tras detener el sellado serial. El sellado ahora corre en paralelo (10 evaluaciones) y puede reutilizar resultados si la suite no cambió.

**Suite del PRD 01 sellada (tercera vuelta).** La segunda vuelta reveló un quinto defecto de la suite: la captura de `fillRect` y `fillText` se instalaba en la página y se perdía al recargar, así que AC09 fallaba en cualquier producto. Corregido instalándola en el contexto del navegador, y aplicado también a las suites de los PRD 02 y 03 antes de sellarlas. Con la suite final, la referencia pasa 10/10, el vacío no pasa nada y cada uno de los 8 mutantes cae por el criterio de su defecto.

**Arranque de la fase 1 en paralelo con el sellado.** Las 7 fábricas se lanzaron mientras corría la tercera vuelta. `evaluar.py` hace que las fábricas esperen el sello definitivo; las rutas de sellado sí usan el provisional. Ninguna fábrica fue evaluada con una suite provisional.

## Fase 1 · caída de WSL y cambio a concurrencia acotada (2 dic, ~18:50)

**Causa.** El equipo tiene 12,9 GB de RAM; WSL toma 6,4 GB y a Windows le quedaban 1,9 GB libres, con carga de 15 sobre 12 núcleos. Corrían a la vez 7 fábricas, el sellado del PRD 02 (5 evaluaciones con Chromium) y npm. WSL se cayó y mató todos los carriles a mitad de la primera construcción. Correr las 7 en paralelo fue una decisión del operador basada en la prueba de humo, que usaba un producto mínimo; con el PRD 01 no escaló.

**Defectos del orquestador al retomar, corregidos:**
- El apartado de evidencia parcial movió también los encargos. Tres carriles salieron en segundos y se repitieron.
- La rama `build` de BMAD fallaba si el proyecto ya estaba preparado.

**Intervenciones operativas por el reinicio:**
- BMAD: commit del trabajo de la sesión cortada, porque `bmad-loop` exige worktree limpio.
- OpenHands: su agente ACP siguió escribiendo tras el cierre. Se selló la huella del producto tal como lo dejó la fábrica.

**Cambio de ejecución:**
- `cola.py`: dos turnos, uno de Copilot (dark → spec → bmad) y uno de Claude (openspec → cc-sdd → ralph → openhands), con una fábrica a la vez en cada turno.
- `evaluar.py`: un candado hace que las suites de navegador en Windows corran de a una.
- Se detuvieron spec, cc-sdd y ralph, que retoman en su turno; sus sesiones parciales se descartan y no cuentan como tiempo de la fábrica.
- El sellado del PRD 02 queda para después, en serie.

**Sexto y séptimo defecto de la suite del PRD 01, encontrados por Dark (candidato 01, 8/10).**
- AC06 leía la etiqueta superpuesta con `inner_text`, que devuelve el texto ya transformado por CSS (`uppercase`). El PRD fija el `label`, no su estilo. Ahora se usa `text_content`.
- AC10 exigía `#09090B` en `<body>`. El PRD fija el fondo de la app, que puede estar en un contenedor. Ahora se mide el primer fondo no transparente desde un punto visible de la pantalla.

Las dos fueron falsas negativas. La reparación 1 de Dark ya había arrancado con esa retroalimentación; lo que pide no contradice el PRD, así que no se detuvo, y se cuenta como costo del defecto del evaluador, no de la fábrica. Revalidación acotada: la referencia, el vacío y los dos mutantes cuyos criterios cambiaron (`sin-guardia`, AC06; `sobrevividos`, AC10). Los otros seis conservan su resultado, porque sus pruebas no cambiaron.

**Costo derivado del defecto de AC10 (Dark, candidato 02, 9/10).** Para cumplir la falsa exigencia de fondo en `<body>`, Dark agregó estilos a `src/index.css`. Eso viola §2 del PRD ("solo directivas @tailwind") y ahora AC02 falla con razón. La falla es real, pero su origen es del evaluador: se contabiliza como reparación inducida por el evaluador, no como defecto propio de la fábrica. La evaluación tardó 24 min porque esperó el resellado y el candado de Windows.

## Octava fábrica: mini-SWE-agent sin API keys (2 dic, ~19:45)

Aprobado por el usuario. mini-SWE-agent 2.4.6 se instaló en un venv aislado (`~/.venvs/mini-swe-agent`, con uv, sin cambios globales). SWE-agent recomienda su uso en lugar de sí mismo. Se usa el modo de texto (`mini_textbased.yaml`, bloques ```mswea_bash_command) para no depender de llamadas a funciones.

**Puente** `fabricas/vendor/mini_puente/claude_cli_model.py`. Es una clase de modelo que resuelve cada llamada con `claude -p --tools "" --output-format json`: Claude Code hace de modelo puro, sin herramientas propias, y el bucle y la ejecución de bash son de mini-SWE-agent. Es el mismo principio de T3 Code: se invoca el ejecutable del usuario con su login, sin llaves. El asistente de primera configuración, que pide una API key, se omite con `MSWEA_CONFIGURED=true`. Prueba mínima: 2 llamadas de unos 5 s, USD 0,015, archivo correcto.

**Límite declarado.** Se mide mini-SWE-agent más el puente. Cada llamada relanza `claude`, lo que suma unos 5 s, y reenvía la conversación completa, mitigado por el caché de Claude Code.

**Integración.** Se agregó el método `mini-swe` (turno de Claude) en comun, carril, preflight, tablero y cola, con recibos por llamada en `<rol>.mini-recibos.jsonl`. Primero corre la prueba de humo; si cierra, entra al PRD 01 al final del turno de Claude.

- 2026-12-02 20:05 · humo-medidor · mini-swe **aceptada**: construcción 184 s, 10 llamadas, USD 0,27; candidatos 1 y 2 en 7/7; revisión visual PASS. Se suma al PRD 01 como 8.ª fábrica, en el turno Claude detrás de OpenHands junto con la reevaluación de OpenSpec (el waiter original murió con la sesión anterior; se re-armó).
- 2026-12-02 20:15 · PRD 01 · **defecto de suite n.º 8 (AC08)**: la prueba exigía que "Jugar de nuevo" abriera partida nueva directa; el PRD §5 solo dice "reinicio" y Spec Kit vuelve a INTRO (donde el PRD pone el récord). Spec Kit alcanzó a gastar repair-1 (78 s) cambiando el botón para complacer la prueba. Se descartó esa repair, se restauró el código del candidato 01 (evidencia en `rutas/spec/evidencia/invalidado/suite-defectuosa-ac08`) y se reevalúa detrás de BMAD. Prueba corregida para aceptar ambos destinos (si vuelve a INTRO, el récord debe mostrar 12); resellado con `--solo _mutante-record`. Dark y cc-sdd no se ven afectados: la prueba nueva es más laxa.
- 2026-12-02 20:50 · PRD 01 · OpenSpec: la reevaluación cayó en 10 s por huella (`Producto cambió fuera de la fábrica desde 'build'`). Causa: la repair que se detuvo a las 19:16 ya había editado `DecisionCardView.tsx` (quitó `uppercase`) e `index.css` (fondo en `body`) para complacer las dos falsas negativas. La huella hizo su trabajo. Se restauraron esos archivos y `.scratch` desde el candidato 01 invalidado; huella idéntica a la de build, sin resellar. Defecto del orquestador (al detener una repair hay que restaurar el árbol, no solo apartar evidencia).
- 2026-12-02 21:20 · PRD 01 · **defecto del orquestador: carril mini-swe duplicado.** El waiter que armé antes de la compactación (PID 25417, esperaba la cola Claude y el humo aceptado) seguía vivo; no lo vi con `pgrep` y armé otro. A las 20:51 lanzó un 2.º `carril.py mini-swe` en paralelo al de la cola: apartó el candidato-01 en curso, reevaluó el candidato 1 mientras el otro aplicaba build-2 (resultado descartado) y a las 21:14 abrió otra sesión de reparación que sobrescribió prompt/trayectoria/recibos de build-2. Detenido a las 21:17 sin cambios en el producto (huella = sello build-2). El carril legítimo (cola, PID 45916) guarda su estado en memoria y reescribe `estado.json` completo en su próximo evento, así que su historial (build → eval 1 AC02 real por `index.css` → build-2) prevalece. Archivos pisados en `rutas/mini-swe/evidencia/apartados/carril-duplicado-2114/`. Lección: `carril.py` necesita un candado por ruta (`flock` sobre `estado.json`) para que dos procesos no puedan correr el mismo carril.
- 2026-12-02 21:40 · PRD 01 · **defecto de suite n.º 9 (puerto inseguro)**: en la repetición del verde de mini-swe, `apoyo.py` tomó el puerto efímero 1720 (h323), que Chromium bloquea (`ERR_UNSAFE_PORT`); AC06 y AC10 fallaron sin cargar la página. Mismo código que el candidato 10/10. La reparación que lanzó el carril se detuvo antes de tocar el producto. `_puerto()` ahora exige puerto > 10080 (fin de la lista insegura de Chromium); copiado a las suites 02 y 03; PRD 01 resellado con `--solo _mutante-record`. Riesgo latente en todas las evaluaciones previas: si alguna fábrica hubiera caído en un puerto así habría visto una falsa negativa; ninguna otra evaluación de PRD 01 muestra `ERR_UNSAFE_PORT` (verificado con grep).
- 2026-12-02 22:20 · **PRD 01 cerrado 8/8** (mini-swe aceptado tras repetir el verde con la suite resellada). Entregables: `runs/factory-run-prd01-*.json` (+ copia en Mission Control `public/runs/`), `medicion.json`, `html-unico/` (8 HTML únicos ~172 KB, todos OK desde `file://`), `INFORME-DETALLADO.md`, `INFORME-EJECUTIVO.md`. `medicion.py` y `telemetria.py` ahora usan `comun.historial_valido` (antes contaban sesiones descartadas por defectos del orquestador).
- 2026-12-02 22:50 · **Auditoría previa de las suites PRD 02 y 03** (dos revisores independientes, solo lectura, contra PRD y contrato). Lección de PRD 01: las falsas negativas vienen de sobreespecificar. Corregido antes de sellar:
  - PRD 02: AC07 desborde a 360 px → 390 (contrato) + resize a 1024 para ResizeObserver; `medir` leía contadores viejos (el contrato los reinicia al cambiar parámetros y permite 500 ms de atraso; podía fallar la propia referencia) → espera el reinicio y 60 s de tope; `inner_text` → `text_content` (text-transform); color del régimen tras transición CSS; corruptas en 5 s (los 2 s solo están en una nota); tope de evaluaciones por cuadro robusto a fps bajos; canvas con borde; KPI = entero seguido de %; 404 de favicon no es error de la app; contrato unitario: `evaluated` en cualquier archivo de `src/` (el PRD pone la física en chaosEngine.ts), Tailwind/vite sin depender del formato, `fetch` solo a URLs http literales, `_json_laxo` sin romper `"$schema": "https://…"`.
  - PRD 03: AC05 `scrub(60000)` sobre un valor que ya era 60000 no dispara onChange (fallaba la referencia) → 30000 y luego 60000; fondo #050507 medido en `<body>` (defecto n.º 7 otra vez) → html/body/#root/primer hijo; `inner_text` → `text_content`; JSON inválido exige no lanzar excepciones (un `console.error` informativo es válido); texto del recibo PNG también por `strokeText` y sin depender de mayúsculas/espacios; drop sobre el overlay que aparece tras dragenter; rojo de la alerta en el banner o un hijo; `step=1` explícito en el contrato (no hay fábricas en curso); `viewBox` verificado en el DOM y coordenadas en cualquier archivo de `src/`.
  - Se mantienen (el PRD dice "Stack Exacto"): dependencias exactas en package.json.
- 2026-12-02 23:00 · PRD 03 · el sellado dio referencia 7/8 (AC03 "no arranca en play"). Defecto **de la referencia**, no de la suite: mientras carga `demo-run.json` el reloj corre sobre la corrida vacía (`totalDurationMs: 1`) y la detiene. La referencia y los mutantes `sin-drop` y `velocidad-inicial` (que traen su propio `App.tsx`) ahora reinician a 0 y en play al cargar la demo. Resellado completo (sin `--reusar`, porque cambió la referencia).
- 2026-12-02 23:10 · PRD 02 · **defecto del orquestador: BMAD sin producto.** Antes de repair-1, `apartar_sueltos` movió todos los archivos sin seguimiento para dejar limpio el worktree; BMAD había dejado el producto entero sin commitear (historia 1 terminó 'blocked'), así que se apartó el producto completo. `bmad-loop` además se paró en la historia 1 bloqueada (8,8 s, sin trabajo) y el candidato 03 sin `package.json` dio 9/9 fallos. Restaurado (huella = sello build), historias encoladas revertidas, evidencia en `rutas/bmad/evidencia/invalidado/orquestador-aparto-producto`. `carril.py`: los sueltos se commitean (no se mueven), las historias previas 'blocked' ya aceptadas por el evaluador pasan a 'done' (`cierre-historias-*.json`), y una pausa con código 0 también se rearma.
- 2026-12-02 23:10 · PRD 02 · revisión visual: la misma clase de defecto (etiqueta de nodo cortada por el borde del canvas) en Dark (FUENTES, móvil), BMAD (IMPACTO, móvil) y Ralph (IMPACTO, escritorio y móvil). El PRD fija los nodos en x = 12 % y 88 % pero no cómo encajar la etiqueta; ninguna prueba automática lo mide (candidato a criterio para una versión futura de la suite).
- 2026-12-02 23:15 · PRD 02 · defecto del orquestador: la reparación de Ralph cerró con `<promise>COMPLETE</promise>` (ralph.sh salió 0) pero `carril.py` exigía `passes=true` en prd.json, que él mismo reinicia antes de reparar → `error_nativo` falso. Ahora el código 0 de ralph.sh basta.
- 2026-12-02 23:30 · **PRD 02 cerrado 8/8**, 0 fallos de suite, 4 rechazos visuales (etiquetas de nodo cortadas/abreviadas), USD 3,86 + BMAD. Entregables: `runs/factory-run-prd02-*.json` (+ canónico = dark), `medicion.json`, `html-unico/` (8 OK, ~161 KB), `INFORME-DETALLADO.md`, `INFORME-EJECUTIVO.md`. `telemetria.py` ahora empareja sesión→candidato por tiempo y emite QA_REJECT para rechazos visuales; corridas del PRD 01 regeneradas (mismos rechazos: dark 2, mini-swe 1). Mission Control `public/runs/` con 18 archivos, todos válidos para la suite del PRD 03.

## PRD 03 · defecto del orquestador: pausa por no convergencia falsa (2 dic, 23:51)

Spec Kit pasó 8/8 dos veces, la revisión visual la rechazó (barra móvil fuera de pantalla) y la reparación
introdujo una regresión real en AC03 (arranca en pausa: la corrida de relleno con `totalDurationMs: 1` termina en el
primer cuadro y la carga de la demo no vuelve a poner play). La regla de no convergencia de `carril.py` veía
`[[], [], [AC03]]` como "tres rondas sin bajar" y pausó el carril. Una regresión tras rondas verdes no es falta de
convergencia. Ahora la regla exige que la ronda base ya fallara (`evals[-3]` no vacío). Se registró
`defecto_orquestador` (fase `reparar`), se preparó el reintento con el fallo de AC03 y se relanzó el carril. El
fallo de AC03 es genuino (PRD §4: `isPlaying` inicia en `true` al cargar; criterio 2 de éxito).

## PRD 03 · defecto del orquestador: BMAD re-ejecutó la historia 1 (2 dic, 23:55 – 3 dic, 00:01)

Al cerrar el build, bmad-loop restauró el spec de la historia 1 a `status: 'ready-for-dev'` en el worktree (su
rollback del spec "attempt-owned"). `carril.cerrar_historias_previas` solo cerraba historias `blocked`, así que la
repair-1 encoló la historia 2 pero bmad-loop volvió a tomar la 1, no cambió código y se pausó con "attempt-owned spec
needs manual recovery"; el rearme reanudó otra vez la 1 y salió con código 1. Los candidatos 03 y 04 evaluaron el
mismo código que el 02 (8/8 y mismo defecto visual de barra móvil). Corrección: se cierra cualquier historia previa
cuyo estado no sea `done` (el evaluador ya aceptó su comportamiento). Se registró `defecto_orquestador` (fase
`reparar`) y se relanzó: repair-2 cerró las historias 1 y 2 (`cierre-historias-repair-2.json`) y encoló la 3 con el
mismo defecto. Un `git reset --hard` a la base fue rechazado por el permiso del operador; no hizo falta.

## HTML único para el PRD 03 (3 dic)

A pedido del usuario se extendió `html_unico.py` a Mission Control, que hace `fetch("demo-run.json")`. Primer
intento: reutilizar el reemplazo de rutas por data URI; falló en 3 de 8 (`./demo-run.json` quedaba como
`.data:…`, y en cc-sdd se reemplazó la ruta citada en un mensaje de error en lugar de la del `fetch`). Solución: los
JSON de la raíz del build se sirven desde memoria con un script clásico al inicio de `<head>` que intercepta `fetch`
por nombre de archivo. `verificar_html_win.py` acepta una condición JS (demo cargada con su `projectName`, replay en
play, eventos en el log) y `-` como argumento vacío (PowerShell descarta los ''). Resultado: 8/8 OK en el PRD 03, y
se regeneraron los 16 de los PRD 01 y 02 con la nueva versión, todos OK.

## Mejora continua · fase 0 antes de PRD 03 v2, 04 y 05 (3 dic)

Cada cambio responde a una lección medida de los PRD 01 a 03:
- **3 turnos con guarda de memoria** (`cola.py`): un turno Copilot y dos Claude que comparten cola (antes el turno
  Claude, con 5 fábricas en serie, era el cuello de botella). No se arranca un carril con `MemAvailable` < 2,5 GB.
  Prueba en seco: `cola.py <p> --simular 3` (registro en `logs/cola-simulada.log`).
- **Variantes de modelo** (`comun.VARIANTES`: `dark-gpt`, `spec-gpt` con `gpt-6.2-sol`, Sol 6.2, verificado con
  Copilot el 3 dic). La ruta lleva el nombre de la variante y `carril.py` usa la lógica de la fábrica base
  (`self.f`); el modelo llega al puente por `FABRICA_MODELO`. Un producto las activa con `"variantes"` en
  `fabrica.json`. Hasta ahora las 8 fábricas corrieron con Sonnet 5.5: toda diferencia observada era de fábrica.
- **Decisión post-evaluación como función pura** (`carril.decidir`) y **pruebas en seco** de los caminos que
  fallaron o no se habían ejercitado: `python3.12 -m unittest discover -s fabricas/pruebas` (13 pruebas).
- **Chequeos de plegado en la plantilla de suite** (`fabricas/plantilla_suite/apoyo.py`): `controles_fuera()` y
  `textos_canvas_fuera()`. Validados contra candidatos reales ya revisados a ojo (`validar_helpers.py`): detectan
  los 7 defectos de barra móvil del PRD 03 y los 3 textos de canvas cortados del PRD 02, sin falsos positivos en
  los 8 + 4 candidatos aceptados. No detecta una etiqueta abreviada (OpenHands, PRD 02): eso queda en la revisión
  visual. La "prerrevisión" del plan se resuelve así: el chequeo es un criterio sellado de la suite ("Responsivo"),
  así que el defecto vuelve como fallo automático con su mensaje y se repara sin esperar revisión humana.
- **Plantilla de PRD** (`docs/PRD/PLANTILLA.md`): plegado móvil por filas, artefacto para compartir, semilla
  `?seed=`, contrato de pruebas, HTML único y libertad visual son secciones obligatorias.
- **`informe.py`**: genera las tablas del informe desde los datos. Corrigió dos cifras transcritas a mano en el
  informe del PRD 03 (OpenHands 4,5 min, no 4,6; mediana 9,4, no 9,5).

## PRD 03 v2 · defecto del evaluador: solape de un ítem oculto en una lista desplazable (3 dic, 08:49)

cc-sdd falló AC09 en móvil: `controles_fuera` vio un `evento` del log superpuesto a `resultado`. El log de cc-sdd es
una lista con `max-h-96 overflow-y-auto`; el ítem estaba fuera de la vista de su contenedor (no visible), pero su
caja seguía existiendo debajo. Falsa negativa: se detuvo el carril y la reparación build-2 (que ya estaba editando
`FactoryView.tsx`; la versión queda en `evidencia/invalidado/suite-solape-en-log-desplazable/`), se restauró el código
del candidato 01 (huella = sello build), se registró `defecto_evaluador` con `descartados` y se corrigió el chequeo:
los solapes se miden sobre la parte **visible** de cada elemento (recortada por sus ancestros con overflow). Resellado
con `--solo _mutante-barra-una-fila`: referencia 9/9, vacío 0/9, mutante detectado.

## Lección de operación: nunca cambiar una suite mientras se sella (3 dic, 09:00)

Al copiar la plantilla corregida de `apoyo.py` al PRD 04 en mitad de su sellado, `evaluar.py` abortó cada evaluación
siguiente ("La suite sellada cambió desde su sello") y los mutantes dieron 0/8: parecían detectados, pero por el
motivo equivocado. El candado de huella evitó un sello falso. Se detuvo y se reselló desde cero. Regla: un cambio de
suite espera a que termine el sellado en curso.

## PRD 04 · cierre 10/10 y dos defectos de herramientas de cierre (3 dic, 10:30)

- 10/10 aceptadas en el primer candidato, 0 fallos de suite, 0 reparaciones, 0 rechazos visuales. Brazo de modelo: dark-gpt y spec-gpt con `gpt-6.2-sol`.
- `telemetria_v2.py`: con gpt-6.2-sol, Copilot registra `tool.execution_start.data.arguments` como texto JSON y no como objeto. Ahora se parsea, y si no es JSON se toma como `command`.
- `html_unico.py`: `<link rel="icon" href="data:,">` (el truco para no pedir favicon) se tomaba por referencia externa y abortaba. Las referencias `data:` ya van embebidas y se dejan tal cual.
- Operación: las variantes GPT van al turno copilot y quedaron en serie al final; de 10:11 a 10:29 solo corrían ellas. Si se repite el brazo, intercalarlas o abrir un segundo turno Copilot.
- Nota para 05a/05b: sus `apoyo.py` se copiaron antes de las correcciones `self.ancho` y del rect visible. Llevan sus propios chequeos de `scrollWidth`.

## PRD 05a · cierre 8/8 (3 dic, 10:55)

- 8/8 verdes en el primer candidato; mediana de construcción 3,3 min; 22 min de reloj.
- Un rechazo visual: cc-sdd partía "contratació/n" en escritorio por `overflow-wrap: anywhere`. Se reparó en una sesión, achicando la letra.
- Hallazgo sin defecto según el PRD: 5/8 dejan la letra de las fichas entre 8 y 11 px en móvil. Se agregó a `docs/PRD/PLANTILLA.md` §5.1 un mínimo de 12 px y partir por sílabas antes de achicar. No se aplica al 05b porque ya estaba sellado; el PRD que reciben las fábricas no se cambia después del sello.

## PRD 05b · defecto de diseño del PRD y de la referencia: expulsión por fusión (3 dic, 11:10)

- En la revisión visual de dark, "Se llenó el frasco" aparecía con 13 piezas. Simulé los motores con esbuild y node, con la secuencia de `test_ac08` (semilla 5). Las fusiones lanzan piezas fuera del frasco: dark hasta y = −815 y **la referencia hasta y = −2664**.
- Causa: el §4.5 crea la pieza fusionada en el punto medio con velocidad 0, aunque solape a sus vecinas, y el §4.4 no fija un tope de velocidad ni techo. La corrección de solapes expulsa piezas, y estas cuentan como "rebasa" (y − r < 100) y producen derrotas prematuras. La suite no lo detecta porque la referencia hace lo mismo.
- Decisión: no se rechaza a ninguna fábrica por esto (cumplen el PRD). No se cambia el PRD ni la suite con la fase en curso (sello vigente).
- Lección para la plantilla y para un 05b v2:
  - acotar la velocidad tras resolver choques (p. ej. ≤ 1200 u/s), o limitar la corrección de posición por paso;
  - que solo cuenten para la derrota las piezas casi en reposo;
  - agregar a la suite un criterio "ninguna pieza sale por arriba de y = −r" en una partida larga.
- Lección general: la referencia también puede tener defectos de diseño. Hay que revisar el comportamiento emergente (partida larga, no solo casos cortos) antes de sellar.

## Defecto del orquestador: verify de BMAD heredado de la semilla (3 dic, 11:25)

- `BMAD_SEMILLA` trae el `policy.toml` del piloto ai-world-atlas, con `[verify] commands = ["python3.12 -B scripts/prepare_data.py"]`. En 03v2, 04 y 05a ese script no existía: el verify fallaba (rc=2), y la sesión dev de BMAD inventaba un `scripts/prepare_data.py` que corría el build. En 05b la sesión escaló "blocked", el run se pausó y el carril lo re-armó. Costó tiempo y tokens en todas las fases y explica parte del sobrecosto de BMAD (los 4 a 6 eventos `verify` de sus réplicas).
- Corrección en `carril.py`: al escribir la política, `[verify] commands` se reemplaza por el `gate` del PRD (`bash -lc "<gate>"`). Rige para los próximos carriles; el BMAD de 05b en curso sigue con la política vieja.

## Fase F · misma fábrica (Spec Kit vía Copilot CLI), modelos de distintas casas (4 dic)

- Pedido del usuario: en los PRD 04, 05a y 05b, comparar arquitectura y técnica con el mismo problema y la misma fábrica. OpenAI: arquitecto `gpt-6.2-astra`, constructor `gpt-6.2-sol`. Google: arquitecto `gemini-4-carbon`, constructor `gemini-4-hydrogen`. `gemini-4-gold` ("oro") no está disponible en el plan ("Model gemini-4-gold is not available"), así que se usa Hydrogen.
- Decisiones del usuario (AskUserQuestion):
  - fábrica: Spec Kit;
  - tema visual fijo común (`fabricas/temas/invernadero.md` → `TEMA.md`);
  - Claude: se reutilizan las corridas Spec Kit + Sonnet ya aceptadas. Tienen tema libre, así que su comparación visual no vale; la de arquitectura, costo y tiempo sí;
  - stack fijo (React, TS, Vite) y arquitectura libre.
- Cambios:
  - `comun.VARIANTES` suma `spec-openai` y `spec-google`; se agregan `ARQUITECTO` y `TEMA_FIJO`;
  - el workflow Spec Kit pasa a dos pasos (architecture con el modelo arquitecto, y luego implement con el constructor; las reparaciones van al constructor);
  - `encargo_arquitecto` (solo spec, plan y tasks, sin código) y `encargo_constructor`;
  - `cola.py --turnos-copilot N`, para que las dos casas corran en paralelo.
- Diferencia con la base Claude: la corrida Spec Kit + Sonnet fue de una sola sesión, con el mismo modelo diseñando e implementando.
- Verificado en las sesiones de Copilot: el arquitecto corre con `gpt-6.2-astra` y `gemini-4-carbon`.

## Fase F · PRD 04 · el arquitecto Google (gemini-4-carbon) no entregó: errores del servidor (4 dic, 09:48)

- Carbon leyó el PRD y verificó el vector de control, pero cada intento de escribir los artefactos terminó en "Response was interrupted due to a server error. Retrying...", 5 veces. Agotó el límite de 1800 s (código 124) sin escribir `specs/`.
- **Defecto del carril:** con el arquitecto fallido, el carril evaluó un producto vacío (AC01–AC08 en rojo, 1 s) y lanzó `repair-1` con Hydrogen, es decir, un constructor sin arquitecto, lo que rompe el diseño del experimento. Se detuvo el carril y la ruta entera se movió a `pilotos/04-sin-conexion/invalidado/` como evidencia. El producto no tenía cambios.
- Corrección en `carril.py`: en las variantes con `ARQUITECTO`, si tras `build` no hay arquitectura válida (resultado 0 y `plan.md`), no se evalúa. Se registra `arquitectura_fallida`, el intento se aparta en `evidencia/interrumpido/arquitectura-<ts>` y se reintenta el arquitecto; a la 3.ª falla, pausa.
- Lo que cuenta para la analítica es la disponibilidad del proveedor, no la calidad del modelo. Se reporta aparte.

## Fase F · el constructor Google pasa a Gemini 4 Neon (4 dic, 10:20)

- El usuario compartió su tabla de modelos por uso. En Google, Desarrollo es "Gemini 4 Neon, Gemini 4 Hydrogen" y Hydrogen es para trabajo rutinario. Se usa siempre el mejor de cada rol: OpenAI, Astra (arquitectura) y Sol (desarrollo); Google, Carbon (arquitectura) y **Neon** (desarrollo). `gemini-4-neon` está verificado en Copilot.
- Variante nueva `spec-google-neon` (Carbon → Neon). En el PRD 04 reutiliza el diseño que Carbon ya escribió para `spec-google` (`fabrica.json` → `reusar_arquitectura`): copia `specs/` y la evidencia `arquitectura.*`, y queda marcada con `arquitectura.reutilizada.json`. Así se comparan Hydrogen y Neon con el mismo diseño, y se evitan otros 24 min de Carbon con errores de servidor. En 05a y 05b corren `spec-openai` y `spec-google-neon`, cada una con su propio arquitecto.
- `spec-google` (Carbon → Hydrogen) del 04 se conserva como dato extra.

## Fase F · PRD 04 cerrado; lección aplicada antes de 05a (4 dic, 10:31)

- Resultado 04: spec-openai (Astra→Sol) aceptada en 16,5 min con 1 reparación ("Nueva partida" no reiniciaba al instante, §3). spec-google (Carbon→Hydrogen) aceptada sin reparar; el arquitecto tardó 23,6 min. spec-google-neon (el mismo diseño de Carbon → Neon) aceptada sin reparar en 9,7 min.
- Hallazgos:
  - Carbon escribe un diseño 7,5 veces más largo que Astra (810 frente a 108 líneas), y sus constructores no fallaron la suite.
  - Con el mismo diseño, Hydrogen y Neon hicieron la misma estructura de página y solo cambió el acabado del dibujo: el arquitecto fija la estructura y el constructor, el acabado.
  - Las dos rutas Google agregaron sonido (Silenciar): esa decisión venía en el diseño de Carbon.
- **Lección aplicada en `encargo_arquitecto`:** escribir cada artefacto en su propia llamada y ampliar por partes los de más de ~150 líneas, porque las respuestas largas de Carbon se cortaban por error de servidor.

## Fase F · PRD 05a · el arquitecto Carbon se cortó otra vez; la protección funcionó (4 dic, 10:50)

- Con la lección aplicada (un artefacto por llamada), Carbon dejó `spec.md` (133 líneas) y `plan.md` (131). Al escribir `tasks.md` recibió 5 "Response was interrupted due to a server error" seguidos, y Copilot salió con código 1 a los 19,5 min.
- El carril nuevo hizo lo que debía: no evaluó, apartó el intento en `evidencia/interrumpido/arquitectura-<ts>`, registró `arquitectura_fallida` (intento 1) y relanzó el arquitecto.
- Mejora: en cada reintento, `arquitectura.prompt.txt` suma una nota de REANUDACIÓN con los artefactos que ya existen, para completar lo que falta sin reescribir. Rige desde el próximo reintento; el segundo intento de este 05a arrancó sin ella pero ve los archivos en disco.
- Para la analítica: van 3 cortes del arquitecto Google en 3 corridas (04 invalidado, 04 con 2 errores superados, 05a), y ninguno en OpenAI. La disponibilidad del proveedor se reporta como un eje aparte.

## Fase F · PRD 05a cerrado (4 dic, 11:25)

- spec-openai (Astra→Sol): aceptada en 13,3 min, verde al primer candidato y sin reparar. Arquitecto 4,2 min (138 líneas de diseño), constructor 6,5 min.
- spec-google-neon (Carbon→Neon): aceptada, verde al primer candidato y sin reparar, pero en 53,8 min de reloj. El primer intento del arquitecto se cortó a los 19,5 min (5 errores de servidor; apartado). El segundo tardó 25,9 min con 8 errores superados (561 líneas). El constructor Neon tardó 6,0 min.
- Lecciones aplicadas antes del 05b:
  - límite del arquitecto de 30 a 40 min, porque Carbon necesita de 24 a 26 min más los reintentos;
  - nota de REANUDACIÓN en el reintento (ya en el carril).
- Hallazgo visual: con un TEMA.md detallado, las dos casas convergen (gotas de riego para los errores, bandeja de vidrio, botones verde y terracota), y las dos respetan la letra mínima de 12 px que 5/8 rutas Sonnet del 05a no cumplieron. Un tema explícito es más eficaz que pedir "libertad visual".
- Lección de operación (mía): `cd X && ... &` manda toda la cadena a segundo plano y los comandos siguientes corren en otro directorio. Hay que lanzar en segundo plano con `( ... & )` en una línea aparte.

## Fase F · cerrada: 3 casas × 3 PRD (4 dic, 12:15)

- 05b: spec-openai aceptada en 14,6 min, verde al primer candidato (arquitecto 4,0 min, 121 líneas; constructor 9,0). spec-google-neon aceptada en 49,3 min, verde al primer candidato; el arquitecto tardó 39,0 min (675 líneas), al borde del límite nuevo de 40 min, que salvó la corrida.
- Totales, en `pilotos/INFORME-FASE-F-CASAS.md` y la hoja "Casas (fase F)" del Excel:
  - las 9 aceptadas; Google con 0 reparaciones y 3/3 verdes al primer candidato;
  - minutos activos: Anthropic 20, OpenAI 44, Google 93;
  - USD: 1,65 / 3,48 / 8,93, más 2,25 desperdiciados en Google;
  - 25 cortes de servidor, todos en Google.
- Corrección de medición: `historial_valido` excluye la construcción seguida de `arquitectura_fallida`. Antes contaba como "reparación" el intento cortado del arquitecto Google en el 05a.
- `fabricas/analitica.py` genera `pilotos/ANALITICA-FABRICAS.xlsx` (10 hojas). Al revisarlo aparecieron y se corrigieron dos errores propios: el desperdicio de `invalidado/spec-google-…` se atribuía también a `spec`, y los minutos de construcción mezclaban arquitecto y constructor (se agregó "Min. constructor").

## Corrección de una cifra repetida en los informes (4 dic, 12:40)

- Al preparar los posts, encontré que en 5 documentos había escrito "6 fábricas distintas con Sonnet hicieron el mismo runner". Son **8** fábricas con Sonnet: 8/8 noche de apagón, 7/8 personaje amarillo y 6/8 el mismo hex de cielo; el "6" venía del conteo del cielo. Se corrigió en INFORME-MEJORA-CONTINUA, los informes 04 (detallado y ejecutivo), LECCIONES-APRENDIDAS y el README del repo.
- Lección: antes de publicar, cotejar cada cifra con su fuente (las capturas, `DISENO.md` y el Excel), no con un resumen anterior.

## Fábrica IA · skill creada · 4 dic 2026

- Nueva skill `<usuario>-fabrica-ia` (antes `fabrica-ia`) (plugin `metodo` del marketplace here4data): pide el PRD, elige entre mini-SWE (Claude) y
  Dark (Copilot), sella, construye, revisa, cierra, escribe esta bitácora y aplica las mejoras que correspondan.
- Regla de elección: si a Claude le queda menos del 30 % (la peor ventana entre 5 h y 7 días) o no hay lectura → Dark.
  Si no, lógica compleja → mini-SWE e interfaz simple → Dark; con 2 o más corridas propias por tipo, manda el historial.
- Créditos: la statusline guarda `rate_limits` en `~/.claude/state/limites-claude.json`.
- Memoria: `fabricas/memoria-skill/historial.jsonl` (sembrado con las 14 corridas del programa) y `reglas.md`.
- Por qué: el programa mostró que las 8 fábricas entregan lo mismo con PRD y suite sellada; Dark y mini-SWE son las más
  baratas y rápidas, y se complementan (Copilot y Claude), así que se puede seguir construyendo cuando un plan se agota.

## Fábrica IA · 06-auto-reply · 4 dic 2026

- **PRD:** `C:\exp\_PRD\PRD_auto_reply.md` (sandbox de autorrespuesta con perfil de Julián, Python, 64 criterios en
  4 hitos). Llegó a las 14:50; se vigilaba cada 5 min.
- **Alcance:** solo **H1 Núcleo** (25 criterios). El PRD declara los hitos entregables por separado, y la
  referencia más la suite de los 64 criterios agotaban el presupuesto de Claude que se quería cuidar.
- **Fábrica:** **Dark (Copilot)**, por pedido de <usuario> («no hay suficiente presupuesto»). `F decidir` recomendaba
  mini-SWE (lógica compleja; a Claude le quedaba 59 % en la ventana semanal).
- **Evaluación:** `ACEPTACION.md` con 10 supuestos y una interfaz mínima del evaluador (`Director.tick()`,
  `FakeClock`, `compute_due`, `classify`, `FakeLLM(rules)`, formato del paquete). La referencia es Python de unas
  2 000 líneas. La suite (25 tests, uno por criterio, cada escenario en su propio proceso) corre en ~80 s. 12 mutantes
  (M01–M04, M12, M13, M16–M21 del PRD §10.3). Sello: referencia 25/25, vacío 0/25, 12/12 mutantes detectados, cada
  uno en su criterio.
- **Resultado:** **aceptada**. Primer verde en el candidato 1; 0 reparaciones; 1 sesión de 22 min; 29,7 min activos;
  USD 2,39; 4,63 M tokens; entrega `942fbc5`.
- **Incidentes:**
  1. `evaluar.py` recalculaba el árbol completo por cada archivo (cuadrático) y no excluía `.venv`; `cerrar.py`
     habría copiado el `.venv` a la entrega. Causa: el orquestador solo había visto productos web.
  2. Falso «fuente modificada» en los candidatos 01–02: la fábrica dejó su `data/` de ejecución en el checkout y la
     suite lo borra. Es un defecto del evaluador, no del producto. Se agregó `runtime` en `fabrica.json`, los
     candidatos se movieron a `evidencia/invalidado/data-runtime/` y se reevaluó el mismo código: 25/25 dos veces,
     sin cambios de fuente.
  3. Un bucle de espera mío con `pgrep -f "carril.py …"` se encontraba a sí mismo y no terminaba.
- **Lecciones:** escribir la interfaz del evaluador antes que la suite, en cualquier PRD sin UI; declarar desde el
  principio las carpetas de ejecución; un hito por corrida; ruff 0.17 trae reglas por defecto amplias (la
  referencia necesitó ajustes); la regla de créditos no consideró que <usuario> puede querer cuidar créditos aunque
  estén sobre el 30 %.
- **Mejoras aplicadas:**
  - `fabricas/evaluar.py`: excluye `.venv` y cachés, una sola pasada de `arbol`, y respeta `runtime` (no se empaqueta
    ni cuenta como fuente). Lo justifican los incidentes 1 y 2.
  - `fabricas/comun.py`: `Producto.runtime`. Lo justifica el incidente 2.
  - `fabricas/cerrar.py`: no copia `.venv` ni cachés a la entrega. Lo justifica el incidente 1.
  - `test_carril.py` pasa (13/13) tras cada cambio.
  - `docs/PRD/PLANTILLA.md`: «No aplica» del HTML único para productos no web, hitos de un tamaño razonable,
    configuración del linter fijado e interfaz del evaluador para productos sin UI.
  - `fabricas/memoria-skill/reglas.md`: fábrica pedida por <usuario>, un hito por corrida, receta para productos
    Python sin UI, y no esperar con `pgrep -f` sobre un texto del propio comando.
- **Pendiente:** H2 (consola), H3 (páginas web locales), H4 (entrenamiento y evaluación), en corridas siguientes.

## Fábrica IA · 07-auto-reply-h2 · 4 dic 2026

- **Alcance:** H2 Consola del PRD auto reply, construido sobre H1 aceptado (`base/h1/`). 31 criterios: los 25 de H1 como
  regresión y 6 nuevos, más lo que H1 había dejado para H2 en AC50, AC57 y AC59.
- **Fábrica:** Dark (Copilot), por pedido de <usuario> («avanza solo hasta el final»).
- **Evaluación:** 5 etapas.
  - Instalación y suite en WSL: H1, API, procesos, «Enviar ahora» de noche y arranque sin internet.
  - Se siembra la base y se levanta la consola.
  - Pantalla con Playwright de Windows contra la consola de WSL: kill, contraste, relojes, errores y plegado móvil.
  - Se baja todo y se libera el puerto 8100.
  - Sello: referencia 31/31, vacío 0/31 y 12/12 mutantes.
- **Resultado:** **aceptada** (`f0e4809`). Primer verde en el candidato 1. Una reparación: el candidato 2 falló AC57
  porque la consola del producto se cayó una vez, y no se reprodujo aislado. 40,8 min activos, USD 2,06 y 6,5 M tokens.
- **Incidentes:**
  - FastAPI 0.165 trae telemetría OpenTelemetry nativa que da 500 en todas las rutas con `opentelemetry-api` 1.46. Se
    desactiva con `FastAPI(telemetry={...: False})`.
  - Un falso negativo de AC04 en mi suite: la copia sin `_sellada` dejaba `_sellada_ui` dentro del lint. Se corrigió y
    se volvió a sellar desde cero.
  - El Chromium de Linux no arranca en WSL (falta `libnspr4`). Se resolvió sin sudo con `apt-get download` +
    `dpkg-deb -x` en `~/.local/chromium-libs` y `LD_LIBRARY_PATH`.
  - `networkidle` nunca llega con SSE: las pruebas de pantalla esperan `load`.
- **Lecciones:**
  - Una suite que copia el checkout tiene que excluir todas las carpetas del evaluador, no solo la primera.
  - En productos con SSE no se espera `networkidle`.
  - Un fallo que no se reproduce se coteja igual contra el PRD: una consola que se cae es un defecto del producto, no del
    evaluador.
- **Mejoras aplicadas:** `fabricas/evaluar.py` no copia a Windows `.venv`, `data` ni cachés (`NO_COPIAR`); lo justifica
  la copia de 200 MB por candidato. `test_carril` OK.

## PRD 06 · defectos de suite n.º 10 y 11 (9 dic)

- La cola del 4 dic terminó a las 00:00 con spec-gpt y dark-gpt en revisión visual (verdes en los candidatos 04/05 y 03/04)
  y spec-google-neon y spec-openai en pausa por no converger. Nadie la atendió hasta el 9 dic.
- **Defecto n.º 10 (AC08, las 4 fábricas):** `test_ac08_tres_balas_por_oleada_y_cuarto_disparo` leía las balas tras el tercer
  disparo **sin avanzar un tick**, cuando ACEPTACION §9 dice que `disparar` se resuelve en el tick siguiente. Las 4 fábricas,
  fieles al contrato, mostraban 1 bala; la referencia descuenta al clic y por eso pasó el sello. Que 4 implementaciones
  distintas fallaran idéntico fue la señal.
- **Defecto n.º 11 (AC07, spec-openai):** `test_ac07_flipper_activo_impulsa_y_z_m_simultaneos` exigía además un umbral absoluto
  (< −3 px/tick) que no sale del PRD, y no reiniciaba el pinball entre puntos de prueba: desde el segundo punto reposo y
  presionado medían lo mismo (6,22). El flipper de spec-openai sí transfiere la velocidad de su superficie (−2,03 frente a
  0,25 en reposo).
- Corrección: tick tras cada disparo; pinball nuevo por punto y criterio relativo (presionado al menos 2 px/tick más hacia
  arriba que en reposo). Verificado en spec-openai c03, spec-google-neon c04 y la referencia. Resellado con
  `--solo _mutante-balas-por-nivel _mutante-sin-substeps`. `defecto_evaluador` registrado en cada carril con sus
  `descartados`. El código no se restaura: la prueba corregida es más laxa, así que las reparaciones hechas para complacerla
  siguen siendo válidas; su costo se reporta como desperdicio por defecto del evaluador.
- Lección: una precisión agregada al contrato después de escribir la suite debe volver a cotejarse contra la suite (la §9 se
  escribió el 4 dic y la prueba ya la contradecía). Y cuando todas las fábricas fallan igual, sospechar primero del evaluador.
- **Defecto n.º 12 (AC07, 3 fábricas):** `test_ac07_tilt_2s_sin_flippers_ni_puntos_y_enfriamiento` verificaba su propio
  montaje (la bola debe tocar el bumper) con 1,5 px de tolerancia, pero la distancia se muestrea una vez por tick y la bola
  avanza ~4 px por tick: spec-gpt, spec-google-neon y dark-gpt fallaron por 0,23 a 0,38 px en su candidato 01 y gastaron una
  reparación en ajustar la física. Con 4,5 px los tres candidatos 01 pasan (su tilt era correcto). La misma condición se
  corrigió en la prueba de bumpers. Lo detectó la alerta nueva de `cola.fallos_comunes` en su primer uso.
- El sello en curso se detuvo para no cambiar la suite mientras se sellaba; se hizo un único sello completo con los
  defectos 10, 11 y 12 corregidos. `sellar.py` ahora respalda `seal.json` en `seal.json.anterior` antes de tocarlo y `--solo`
  se niega a empezar sin respaldo (el `--solo` del 9 dic borró el registro anterior).
- Mejoras de operación: `cola.py` anota "SOSPECHA DE EVALUADOR" cuando una misma prueba falló en 3 o más fábricas y avisa en
  Windows al terminar la cola; el carril toma capturas solo antes de la revisión visual si el producto declara
  `capturas_visual`; pautas de pruebas en `plantilla_suite/PAUTAS.md`.

## Fábrica IA · 08-auto-reply-h3 · 9 dic 2026

- **Alcance:** H3 Páginas web del PRD auto reply sobre H2 aceptado (`base/h2/`). 52 criterios: H1 y H2 como regresión,
  más AC05, AC06, AC08–AC22 y AC31–AC34. Las 3 mocks y su `/_dev/*` los escribió el evaluador.
- **Fábrica:** Dark (Copilot), por pedido de <usuario> («avanza solo hasta terminar»). Sellado el 4 dic; el monitor de
  esa sesión murió antes y Dark recién arrancó el 9 dic a las 00:32.
- **Resultado:** **aceptada** (`1bec767`). 8 candidatos, primer verde en el 02, 5 reparaciones y 1 rechazo visual.
  226 min activos, USD 5,39 y 12,2 M tokens. Una intervención del operador: la aclaración de AC22.
- **Incidentes:**
  - El build llegó al tope de 40 min (exit 124). La sesión dejó vivos la consola y las mocks, que escribían en `data/`,
    y `evaluar.py` abortó con «Producto cambió fuera de la fábrica». Solo había cambiado `data/`.
  - **Defecto de suite n.º 12 (AC31):** exigía `sitios == {"sitio": "ready"}`, y el PRD §6 solo fija `"sitios": {...}`.
    Se relajó y se reselló con `--solo m09 m31`.
  - **Defecto de suite n.º 13 (AC08, falso positivo):** el test miraba solo la URL final. Playwright no pasa por `route`
    el destino de un 302, y la reparación 1 solo «estacionaba» la página después de que la petición había salido.
    Los candidatos 02 y 03 dieron 52/52 con la fuga. La detectó la revisión visual con un espía en 127.0.0.2. Se
    endureció el test (espía local) y se agregó el mutante `m48-redireccion-sin-abortar`, que solo cae por AC08/AC09.
  - Dos resellos inválidos por concurrencia del operador. El 1.º corrió junto a una reparación de Copilot (puertos
    8100–8103 compartidos). El 2.º chocó con la evaluación hija del 1.º, que sobrevivió a un `kill <pid>`.
  - **AC22 sin converger (3 reparaciones, pausa):** un `learn` creaba 2 versiones (`_heal` dentro del aprendizaje y
    otra con diff vacío), y el rollback volvía a una copia idéntica. Se reprodujo aislado y se resolvió con una
    aclaración observable («un reaprendizaje = una versión»). Verde en la reparación siguiente.
  - La suite de pantalla no guarda capturas (también en H2). El revisor levantó el producto y tomó las suyas.
- **Lecciones:**
  - Una salvaguarda de seguridad se prueba midiendo la salida (un espía que no debe recibir nada), no el estado final
    de la página.
  - La revisión visual con la carpeta de capturas vacía no es revisión: hay que levantar el producto y mirar.
  - No sellar un producto mientras una sesión de la fábrica del mismo producto está viva. `sellar.py` corre con
    `setsid`: para detenerlo, matar el grupo (`kill -TERM -- -<pgid>`).
  - Un fallo que se repite tras 2 reparaciones se reproduce aislado antes de la 3.ª. El diagnóstico como aclaración
    convirtió en 1 reparación lo que 3 no lograron.
  - El revisor no debe ejecutar el producto en `rutas/<m>/producto`: el aprendizaje escribe `sites/<id>/uimap.vN.json`
    y cambia la huella. Se usa la copia de evaluación.
- **Mejoras aplicadas:**
  - `fabricas/huella.py` ignora las carpetas `runtime` de `fabrica.json`, igual que el empaquetado. `test_carril` 19/19
    OK.
  - En `memoria-skill/reglas.md`: sellado sin sesiones vivas y detención por grupo, revisión visual con capturas
    propias y prueba de seguridad por salida, reproducción aislada tras 2 reparaciones fallidas, y un PRD en una sola
    carpeta.
  - Sin aplicar: que `carril.py` mate los procesos hijos del producto al terminar una sesión. Otra sesión edita
    `carril.py` hoy (06-retro-arcade). Queda como pendiente con su lección.
- 9 dic · cierre PRD 06: las 4 aceptadas. spec-google-neon (c05 y c06) y spec-openai (c04 y c05) pasaron la suite corregida
  dos veces **con el mismo código** que tenían en pausa: sus pausas eran solo por los defectos 10 y 11. Capturas tomadas
  solas por `capturas_visual` (primer uso). Error de medición propio: al relanzarlas borré a mano `espera_desde`, así que
  sus ~4 días en pausa no figuran como espera humana (dark-gpt y spec-gpt sí). No afecta minutos activos ni USD. La
  animación Mission Control comprime ese hueco en un evento WAIT visible.

## Fábrica IA · 09-auto-reply-h4 · 9 dic 2026

- **Alcance:** H4 Entrenamiento y evaluación del PRD auto reply sobre H3 aceptado (`base/h3/`). 64 criterios: H1–H3
  como regresión, más AC28–AC30, AC36, AC38–AC44 y AC63. El corpus es sintético (69 archivos en 5 carpetas
  aprobadas y 1 no aprobada) y lo escribió el evaluador; no se usó material real del curso. La evaluación (referencia,
  suite y 12 mutantes) la preparó un subagente en paralelo mientras H3 se construía.
- **Fábrica:** Dark (Copilot), por pedido de <usuario>.
- **Resultado:** **aceptada** (`2432375`). 64/64 en el candidato 01, 0 reparaciones y 0 rechazos visuales. 72,6 min
  activos, USD 3,67 y 11,8 M tokens. Sello: referencia 64/64, vacío 0/64 y 12/12 mutantes.
- **Incidentes:**
  - `cerrar.py` rechazó el candidato 02 (64/64 + PASS visual) por `source_changed`: el producto reescribe
    `sites/<id>/uimap.vN.json`, que el PRD §7.3 fija como archivo persistente y que está en su `.gitignore`, pero
    `runtime` solo admitía carpetas de primer nivel. Se corrigió el orquestador y se reevaluó el mismo código
    (candidato 03, misma huella).
  - La suite de pantalla tampoco guarda capturas en H4: el revisor tomó las de Preparación y Curación.
- **Lecciones:**
  - Lo que el PRD declara como «archivos persistentes» que el producto escribe fuera de `data/` tiene que ir en
    `runtime` de `fabrica.json` desde el día uno. Si no, el cierre falla tarde, con todo en verde.
  - Preparar la evaluación del hito siguiente en paralelo (un subagente sin puertos) mientras el anterior se construye
    ahorró unas 2 h; solo el sello tiene que esperar.
- **Mejoras aplicadas:**
  - `runtime` admite patrones con comodines (`huella.es_runtime`, usado en el empaquetado, la detección de cambios y
    la huella). `test_carril` 19/19 OK.
  - En `memoria-skill/reglas.md`: revisar en §7.3 del PRD los archivos persistentes fuera de `data/` y declararlos en
    `runtime`; preparar en paralelo la evaluación del hito siguiente.

## Auto reply · consolidación en una carpeta (9 dic)

- Los 4 hitos (H1 `942fbc5`, H2 `f0e4809`, H3 `1bec767`, H4 `2432375`) quedaron en `pilotos/06-auto-reply/`.
  Contiene: `rutas/dark/entrega` (un repo git con las etiquetas `h1` a `h4`; el `check` pasa en una instalación limpia),
  `base/` (PRD único y contratos H1 a H4), `evaluador/` (suite final H1 a H4), `hitos/h1` a `h4` (medición, sello,
  estado, resultado, revisión visual y capturas), `README.md` e `INFORME-EJECUTIVO.md`. Totales: 17 candidatos,
  6 reparaciones, 369 min, USD 13,51 y 35,1 M tokens.
- Respaldo `archivo/corridas-auto-reply-h1-h4.zip` (4.306 archivos, 22 MB, integridad OK), sin `.venv`, cachés,
  copias de rutas de mutantes ni checkouts.
- Las carpetas originales quedaron en `pilotos/_por-borrar-auto-reply/`. El borrado lo denegó el control de
  seguridad y queda para <usuario>.

## Orquestador · PowerShell colgado en Windows (9 dic)

- **Qué pasó:** desde las 09:24, `powershell.exe` y `pwsh.exe` dejaron de responder del lado de Windows; ni
  `echo x` respondía. La etapa e2e de la corrida `spec-gpt__h-inv2` del piloto Harness² quedó colgada 75 min y el
  carril la cerró como bloqueo (salida 40). Una corrida manual de la suite del PRD 07 también se colgó. `cmd.exe` y los
  `.exe` llamados directo seguían funcionando. Lo detectó la sesión de auto reply.
- **Por qué importa:** las etapas de Windows dependían de un solo intérprete sin vigilancia. Un fallo del entorno se
  registró como fallo de la fábrica y casi entró en la métrica del piloto.
- **Arreglo:** `comun.win_python()` llama al `python.exe` de Windows directo por la interoperabilidad de WSL, con las
  variables por `WSLENV` y siempre con timeout. Lo usan `evaluar.py`, `carril.py` (entorno, capturas, sonda),
  `html_unico.py` y `preflight.py`. `test_carril` 19/19 OK.
- **Trato en el piloto:** inv2 se declaró inválida por falla de entorno. Se apartó (`rutas/_invalida-pwsh-…`, nota en
  `piloto.log`) y se repite con `win_python`, junto con dom2, que no había alcanzado a correr.
- **Lección:** toda etapa externa lleva timeout y un camino de ejecución sin intérprete intermedio. Un cuelgue del
  entorno se marca como inválido, no como resultado.

## Orquestador · vigía de avance y segundo turno Copilot (9 dic)

- **Causa raíz del cuelgue de 75 min:** la comprobación del entorno del evaluador (`import playwright` por PowerShell)
  se lanzaba **sin timeout**, y la cola solo registraba arranques y finales. Un carril colgado se veía igual que uno
  trabajando.
- **Control 1, timeouts obligatorios:** `win_python()` exige timeout (600 s por defecto; la sonda, 60 a 120 s) y
  `powershell()` ahora tiene 600 s por defecto. Ninguna llamada externa queda sin límite.
- **Control 2, `fabricas/vigia.py`:** es un hilo dentro de `cola.py` y de `harness/piloto.py`. Cada minuto mira el log
  y la evidencia de cada carril activo. Con 20 min sin escrituras: `ALERTA SIN AVANCE` en el registro, en
  `logs/ALERTAS.log` y un aviso en Windows (una vez por episodio; se rearma cuando vuelve a moverse). Cada 10 min prueba
  `python.exe` de Windows: si no contesta en 60 s, `ALERTA WINDOWS NO RESPONDE`. El monitor de la sesión lee el
  registro, así que un cuelgue se ve en minutos, no en horas. Pruebas en `test_carril.py`: `VigiaAvance` (21/21 OK).
- **Lentitud oculta:** la cola tenía 1 solo turno Copilot y las 4 configuraciones del PRD 07 son Copilot: corrían en
  serie. Se relanzó con un segundo turno y la guarda de memoria vigente (`--vigilar` cuida un carril ya en marcha).

## PRD 07 · defecto de suite n.º 13 (9 dic)

- **Prueba:** `test_ac05_fixture_bajas_solo_cuenta`. La agregué en la ronda A de la revisión adversarial del
  evaluador: la referencia creaba un jefe como efecto directo de `fixture('bajas', n)`.
- **Qué pasó:** fallaron spec-gpt (candidato 1), spec-google-neon (candidato 1) y dark-gpt (candidatos 1 y 2). Las
  fábricas cuentan las bajas y, en el tick siguiente, su regla normal "jefe a las 10 bajas" ve el contador y hace
  aparecer al jefe. Esa lectura del PRD es tan válida como la de la referencia (revisar el umbral solo con bajas reales).
  El contrato no distingue las dos, así que la prueba exigía algo que no está fijado: un falso negativo.
- **Cómo se detectó:** 3 fábricas fallando la misma prueba (regla de sospecha del evaluador) y lectura del mensaje
  contra el texto de ACEPTACION §3.
- **Arreglo:** se quitó la prueba. El jefe a las 10 bajas lo sigue cubriendo `test_ac05_jefe_de_14_pv_a_las_10_bajas`
  con bajas reales. Resello `--solo` de la referencia, el vacío y `hitstop-ausente` (el único mutante detectado solo por
  AC05).
- **Lección:** el hallazgo de un revisor adversarial sobre la referencia no autoriza una prueba nueva sobre un
  comportamiento que el contrato deja abierto. Antes de agregarla, hay que preguntarse si una fábrica que cumple el
  contrato al pie de la letra podría fallarla. Va a `plantilla_suite/PAUTAS.md`.
- **Costo del defecto 13 en dark-gpt:** gastó 2 reparaciones en la prueba defectuosa. Al "arreglarla" rompió la aparición
  real del jefe, y su candidato 3, evaluado ya con la suite corregida, falla `test_ac05_jefe_de_14_pv_a_las_10_bajas`.
  Una prueba mal escrita no solo cuesta reparaciones: empuja a la fábrica a romper la regla de verdad.

## PRD 07 · tema fijo inyectado por error (9 dic)

- **Qué pasó:** en `pilotos/07-maquinitas-del-barrio/fabrica.json` puse `"tema_fijo": true` pensando en "el tema lo fija
  el PRD". En el orquestador significa "inyectar el tema fijo de la variante" (el invernadero del runner del PRD 04 para
  spec-google-neon y spec-openai). Las dos recibieron un `TEMA.md` con el invernadero. Neon casi lo ignoró; spec-openai
  lo combinó con el barrio (consola "Invernadero · Sistema 08", personajes brote, "Mercado de esquejes").
- **Impacto:** las dos cumplen el contrato completo y la suite no se ve afectada. En la revisión visual y la rúbrica se
  comparan con una restricción estética extra; se declara en el informe y no se repiten.
- **Arreglo:** el 07 queda con `false`. `cola.py` anota `AVISO TEMA FIJO: a <m> se le inyecta el tema …` al arrancar,
  para verlo antes de gastar una corrida.
- **Lección:** un interruptor con nombre ambiguo se interpreta al revés. Antes de lanzar, hay que leer el aviso de la
  cola.
- **Diagnóstico:** la suite corregida sobre el candidato 2 de dark-gpt da 99/99 OK. Sin el defecto 13, dark-gpt habría
  tenido su primer verde en el candidato 2. La pausa, la aclaración del operador (intervención operativa) y la regresión
  del candidato 3 se le cargan al evaluador, no a la fábrica.
