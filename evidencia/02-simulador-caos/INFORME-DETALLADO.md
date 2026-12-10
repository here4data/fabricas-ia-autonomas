# PRD 02 · Simulador de Caos: Datos vs. IA · informe detallado

**Fase 2 del programa de fábricas.** Las mismas ocho fábricas del PRD 01 construyeron el simulador de partículas del
PRD 02 (`docs/PRD/prd_02_final_blindado_simulador_de_caos_datos_vs_ia.md`) el 2 de diciembre de 2026, sin API keys.
Las ocho quedaron **aceptadas**, sin código del operador y **sin un solo fallo de la suite automática**. Las cuatro
reparaciones salieron de la revisión visual.

Las cifras salen de `rutas/<fábrica>/estado.json`, `evidencia/*.usage.json`, `medicion.json` y `runs/`. Los incidentes
están en `fabricas/BITACORA.md`.

## 1. Qué cambió respecto del PRD 01

- **La suite se auditó antes de sellar.** Dos revisores independientes cotejaron cada aserción contra el PRD y el
  contrato y encontraron 11 posibles falsas negativas. Una de ellas habría hecho fallar a la propia referencia: leía
  contadores viejos. Las demás eran:
  - desborde medido a 360 px cuando el contrato promete 390;
  - `innerText` en lugar de `textContent`, el mismo error de las mayúsculas en el PRD 01;
  - tiempos de espera más estrictos que el PRD;
  - reglas de formato en la configuración.

  Se corrigió todo antes de lanzar. La suite selló con la referencia en 9/9, el vacío en 0/9 y los 8 mutantes
  detectados.
- **Resultado: 0 defectos de suite durante la corrida.** En el PRD 01 hubo 4, que costaron 3 reparaciones inútiles.
- **El evaluador fue mucho más rápido:** unos 2–4 min por evaluación, contra 10–20 min en el PRD 01. Las 8 fábricas
  cerraron en unos 55 min de reloj.

## 2. Resultado

| Fábrica | Cliente | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |
|---|---|---:|---|---:|---:|---:|---:|
| OpenHands | Claude (ACP) | 2 | 0 → 0 → 0 → 0 | 1 | **3,7** | 0,37 | 0,5 M |
| Spec Kit | Copilot | 1 | 0 → 0 | 0 | **3,8** | 0,43 | 0,6 M |
| Ralph | Claude | 2 | 0 → 0 → 0 → 0 | 1 | 3,9 | 0,58 | 0,9 M |
| mini-SWE-agent | Claude | 1 | 0 → 0 | 0 | 4,0 | 0,38 | **0,1 M** |
| Dark Factory | Copilot | 2 | 0 → 0 → 0 → 0 | 1 | 4,6 | **0,27** | 0,3 M |
| OpenSpec | Claude | 1 | 0 → 0 | 0 | 5,3 | 0,78 | 1,8 M |
| cc-sdd | Claude | 1 | 0 → 0 | 0 | 9,3 | 1,05 | 2,9 M |
| BMAD | Copilot | 2 | 0 → 0 → 0 → 0 | 1 | 10,4 | sin precio | 3,7 M |

- **8/8 aceptadas.** Las ocho pasaron 9/9 en su primer candidato. Cuatro (OpenSpec, Spec Kit, cc-sdd y mini-SWE-agent)
  cerraron sin ninguna reparación.
- **Costo total de referencia:** USD 3,86 en siete fábricas, más BMAD, que no reporta precio (3,7 M tokens).
- **Los minutos de construcción incluyen la reparación** donde la hubo. Las sesiones descartadas por defectos del
  orquestador no cuentan (`comun.historial_valido`).

## 3. Las cuatro reparaciones: una sola clase de defecto

La suite no podía ver estos defectos y la revisión visual sí. En los cuatro casos, la etiqueta de un nodo del canvas no
se leía completa.

| Fábrica | Defecto | Ancho | Reparación |
|---|---|---|---|
| Dark Factory | "UENTES DE DATOS": la etiqueta del nodo emisor, en x = 12 %, salía por el borde izquierdo | 390 px | 62 s |
| BMAD | "IMPACTO EN NEGOCIO (I": la etiqueta salía por el borde derecho | 390 px | 4,1 min |
| Ralph | "IMPACTO EN NEGOC": salía por el borde derecho | 390 y 1440 px | 49 s |
| OpenHands | "GOBERNANZA Y ARQUITECTURA": abrevió el texto literal del PRD §4.2 | 390 px | 62 s |

El PRD fija la posición de los nodos (x = 12 %, 48 %, 88 %) y el texto de las etiquetas, pero no dice cómo encajarlas
en un canvas angosto. Cada fábrica lo resolvió en una sola reparación con el mensaje de la revisión. Queda como
candidato a criterio automático para una versión futura de la suite: medir el ancho de `fillText` contra el borde del
canvas.

## 4. Cada fábrica

- **OpenSpec + Claude.** Fue la primera en cerrar: 5,3 min de construcción, 9/9 dos veces y revisión visual al primer
  intento. Usa un layout de dos columnas y pone las etiquetas en dos líneas al pie del canvas.
- **Spec Kit + Copilot.** Construyó en 3,8 min sin reparaciones. Es la única que pone el nombre del producto como H1 y
  la pregunta del PRD como subtítulo, una observación que no bloquea.
- **cc-sdd + Claude.** Fue la construcción más larga sin reparaciones (9,3 min), por sus fases de requisitos, diseño y
  tareas, y la más cara de las que reportan precio (USD 1,05).
- **mini-SWE-agent + Claude.** Construyó en 4,0 min sin reparaciones y con la menor cantidad de tokens de todo el
  programa (0,1 M). En el PRD 01 fue la única fábrica con un fallo genuino; en este, ninguno.
- **Dark Factory + Copilot.** Fue la más barata (USD 0,27). Tuvo un rechazo visual, que corrigió en 62 s.
- **Ralph + Claude.** Construyó en 3,1 min, más 49 s de reparación de la etiqueta. Antes de esa reparación, el
  orquestador la marcó por error como `error_nativo` (ver §6).
- **OpenHands + Claude Code vía ACP.** Construyó en 2,7 min, más 62 s para restituir el texto literal de la barrera.
- **BMAD + Copilot.** Construyó en 6,2 min. Su primera reparación se invalidó por un defecto del orquestador (ver §6).
  La reparación válida tomó 4,1 min; `bmad-loop` dejó la historia en estado "deferred", pero el código corrigió la
  etiqueta y pasó 9/9 dos veces.

## 5. Los cinco ejes

| Eje | Medida | Lectura |
|---|---|---|
| **Eficiencia** | Minutos de construcción y USD | La mediana de construcción es 4,3 min. OpenHands y Spec Kit, menos de 4 min. Dark, USD 0,27. Con la suite estable, la evaluación dejó de ser el cuello de botella dominante: dura 1 a 3 veces la construcción, frente a 5 a 20 en el PRD 01. |
| **Efectividad** | Aceptadas, verdes en el candidato 1, rechazos visuales | 8/8 aceptadas y 8/8 verdes en el candidato 1. 4 rechazos visuales, todos corregidos en una reparación. |
| **Impacto** | Producto entregado | Ocho simuladores equivalentes que pasan la misma suite. Cada uno se juega como un HTML único de unos 161 KB, sin servidor (`html-unico/`, 8/8 verificados desde `file://`). |
| **Viabilidad** | Costo, riesgos | Hasta USD 1,05 por producto aceptado. El riesgo se desplazó de la suite al orquestador: 2 defectos del orquestador en esta fase, ninguno de suite. |
| **Autonomía real** | Código e intervenciones del operador | 0 líneas de código del operador, 0 intervenciones operativas. Las 4 reparaciones respondieron a revisiones visuales, que son parte del método. Las acciones automáticas del orquestador, como commitear el trabajo suelto de BMAD antes de reparar, quedan registradas en `evidencia/`. |

## 6. Lo que falló en el arnés

- **BMAD sin producto.** Antes de reparar, `carril.py` apartaba los archivos sin seguimiento para que `bmad-loop`
  tuviera un worktree limpio. BMAD había dejado todo el producto sin commitear (su historia 1 terminó `blocked`), así
  que el orquestador lo apartó entero. La reparación no hizo nada en 8,8 s y el candidato, sin `package.json`, falló
  9/9.
  - Se restauró el producto, con huella idéntica al sello del build, y la evidencia quedó en
    `invalidado/orquestador-aparto-producto`.
  - Ahora los archivos sueltos se commitean en vez de apartarse.
  - Las historias anteriores que el evaluador ya aceptó pasan de `blocked` a `done`.
  - Una pausa de `bmad-loop` con código 0 también se rearma.
- **Ralph marcado como `error_nativo` por error.** `ralph.sh` cerró con `<promise>COMPLETE</promise>` (código 0), pero el
  carril exigía `passes: true` en `prd.json`, un campo que el propio carril reinicia antes de reparar. Ahora basta el
  código 0 de `ralph.sh`. En el PRD 01 este caso no apareció porque Ralph no necesitó reparar.
- **La referencia del PRD 03 no arrancaba en play.** El reloj corría sobre una corrida vacía mientras cargaba la demo.
  Se detectó al sellar el PRD 03 y se corrigió antes de usarla.
- **La telemetría ignoraba los rechazos visuales y emparejaba sesiones con candidatos por posición.** Ahora empareja
  por tiempo y emite `QA_REJECT` con el defecto real de la revisión visual. También se regeneraron las corridas del
  PRD 01.

## 7. Entregables

- `runs/factory-run-prd02-<fábrica>.json`: un FactoryRunLog real por fábrica, con 20 eventos y 60 s.
  `factory-run-prd02.json` es el de Dark Factory: rechazo visual con su motivo y reparación de 62 s. Las 16 corridas de
  los PRD 01 y 02, más los dos canónicos, están en `pilotos/03-mission-control/base/public/runs/` y validadas por la
  suite del PRD 03.
- `html-unico/02-simulador-caos-<fábrica>.html` + `verificacion.json`.
- `medicion.json`, `TABLERO.html`, y `entrega/` con `dist/` y su commit en cada ruta.

## 8. Para el PRD 03

1. Se mantiene la auditoría previa de la suite. La del PRD 03 ya está sellada con la referencia corregida (8/8), el
   vacío en 0/8 y los 8 mutantes detectados.
2. La revisión visual de etiquetas en anchos chicos sigue siendo manual. El PRD 03 tiene SVG y canvas con texto, así
   que hay que mirar lo mismo.
3. Antes de lanzar, falta probar en seco las rutas de reparación del orquestador. Los dos defectos de esta fase
   estaban en caminos que el PRD 01 no ejercitó.
