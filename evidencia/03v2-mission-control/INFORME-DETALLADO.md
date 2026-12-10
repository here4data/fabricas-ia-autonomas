# PRD 03 v2 · Mission Control — Cómo trabaja cada fábrica · informe detallado

**Fase B del programa (mejora continua).** Las 8 fábricas construyeron el visor de los pasos reales de cada fábrica
(`docs/PRD/prd_03v2_mission_control_fabricas_reales.md`) el 3 de diciembre de 2026, de 08:35 a 09:37, sin API keys y
con la cola nueva de **3 turnos** (1 Copilot + 2 Claude con guarda de memoria). Las 8 quedaron **aceptadas** con
**0 rechazos visuales** y solo 3 reparaciones, todas por un mismo defecto genuino de la suite (el enlace compartible).

Las tablas salen de `fabricas/informe.py` (`tablas-informe.md`) sobre `medicion.json` y `estado.json`; los incidentes
están en `fabricas/BITACORA.md`.

## 1. Qué cambió respecto del PRD 03 (v1)

| Mejora aplicada | Origen (lección medida) | Efecto en esta fase |
|---|---|---|
| Plegado móvil escrito por filas en el PRD (§5.2) + chequeo automático `controles_fuera` | 8 rechazos visuales por la barra móvil en v1 | **0 rechazos visuales**; ningún fallo de plegado |
| 2 auditorías independientes de la suite antes de sellar (23 hallazgos aplicados) | 0 falsas negativas en 02 y 03 | 1 falsa negativa (ver §4), detectada y revertida en minutos |
| Telemetría v2: los pasos reales de cada fábrica | v1 repartía 20 eventos sintéticos en 60 s | El producto reproduce 24 corridas reales (8 × PRD 01-03) |
| 3 turnos con guarda de memoria | El turno Claude era el cuello de botella | 3 carriles en paralelo todo el tiempo, RAM libre ≥ 3,8 GB |
| Función pura `decidir` + 13 pruebas en seco del carril | 2 defectos del orquestador en v1 | 0 defectos del orquestador |

## 2. Resultado

| Fábrica | Modelo | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |
|---|---|---:|---|---:|---:|---:|---:|
| Dark Factory | claude-sonnet-5.5 | 1 | 0 → 0 | 0 | 4,0 | 0,46 | 0,5 M |
| Spec Kit | claude-sonnet-5.5 | 1 | 0 → 0 | 0 | 4,4 | 0,54 | 1,0 M |
| Ralph | sonnet | 1 | 0 → 0 | 0 | 4,4 | 0,64 | 0,9 M |
| mini-SWE-agent | sonnet | 1 | 0 → 0 | 0 | 5,7 | 0,71 | 0,2 M |
| OpenSpec | sonnet | 2 | 2 → 0 → 0 | 0 | 6,8 | 0,98 | 2,5 M |
| OpenHands | sonnet | 2 | 2 → 0 → 0 | 0 | 8,7 | 0,97 | 1,2 M |
| cc-sdd | sonnet | 1 | 0 → 0 | 0 | 11,0 | 1,16 | 3,0 M |
| BMAD | claude-sonnet-5.5 | 2 | 1 → 0 → 0 | 0 | 35,1 | sin precio | 7,6 M |

- Aceptadas: **8/8**. Verdes en el candidato 1: 5/8.
- Mediana de construcción: 6,2 min (4,0–35,1).
- USD de referencia: 5,46 en 7 rutas con precio.
- Rechazos visuales: 0. Reparaciones: 3.

## Fallos de la suite

| Fábrica | Candidato | Criterios |
|---|---:|---|
| BMAD | 1 | AC05 |
| OpenSpec | 1 | AC04, AC05 |
| OpenHands | 1 | AC04, AC05 |


- **Reloj de la fase:** 62 min para las 8, con unos 20 min de espera de 3 carriles por el resellado de §4.
- **Costo:** USD 5,46 en 7 fábricas (BMAD no informa precio; 7,6 M tokens), frente a USD 7,15 en v1.
- **Mediana de construcción: 6,2 min** (v1: 9,4).

## 3. Los fallos de la suite: un solo defecto genuino, en tres fábricas

| Fábrica | Criterios | Qué pasaba | Cierre |
|---|---|---|---|
| OpenSpec | AC04, AC05 | el enlace `?t=` se pisaba con 0 al cargar (el cambio de selección reiniciaba el tiempo) y un `prd` inválido no volvía a la selección por defecto en play | 1 reparación de 1,5 min |
| OpenHands | AC04, AC05 | el mismo reinicio de `t` al cargar | 1 reparación de 3,4 min |
| BMAD | AC05 | un `prd` inexistente con `play=0` arrancaba en pausa | 1 reparación de 22,7 min |

Los tres se cotejaron contra §4.4 ("aplicar la URL al cargar no cuenta como cambio"; "si `prd` no existe, se ignoran
todos los parámetros") antes de dejar reparar. Es la clase de regla que el PRD tuvo que escribir explícita después de
la auditoría; aun así, 3 de 8 fábricas la implementaron con el patrón habitual de React (un efecto que reinicia el
tiempo al cambiar la selección).

## 4. Defecto del evaluador (falsa negativa): solape de un ítem oculto

cc-sdd falló AC09 en móvil: el chequeo de solapes contó un ítem del log que estaba **fuera de la vista** de su lista
desplazable (`max-h + overflow-y:auto`) como superpuesto a `resultado`. Se detuvo el carril y la reparación (que ya
estaba editando un componente), se restauró el código del candidato 01 (huella = sello), se invalidó la evaluación y
se corrigió el chequeo para medir solo la parte visible de cada elemento. Resellado: referencia 9/9, vacío 0/9 y el
mutante de barra móvil sigue detectado. El código original de cc-sdd pasó 9/9 dos veces y la revisión visual.

## 5. Cada fábrica (lo que muestran sus réplicas reales)

- **Dark Factory:** pipeline DOT de un nodo; dentro, una sesión Copilot que escribe 26 archivos y cierra el gate.
  4,0 min y aceptada sin reparar. La más barata (USD 0,46).
- **Spec Kit:** `specify workflow` → `spec.md` → `plan.md` → `tasks.md` → 22 escrituras de implementación. 4,4 min.
- **Ralph:** una iteración de `ralph.sh` con `prd.json`, implementación y gate; 4,4 min, sin reparar.
- **mini-SWE-agent:** 18 eventos en total (el bucle bash más austero: 0,2 M tokens). 5,7 min, sin reparar.
- **OpenSpec:** `openspec init` → proposal → design → tasks → specs → implementación → `openspec validate`; una
  reparación del enlace.
- **OpenHands:** conversación ACP; escribe el proyecto con pocos comandos grandes; una reparación del enlace.
- **cc-sdd:** plan con skills Kiro (requirements, design, tasks), `/kiro-impl` y un subagente de revisión
  independiente; 11 min, sin reparar (su único rechazo fue la falsa negativa de §4).
- **BMAD:** la más larga otra vez (35,1 min, 7,6 M tokens): historia → sesión dev con subagente → 4 revisores →
  verify (22 eventos) → decisión; la reparación de AC05 tomó 22,7 min.

## 6. Los cinco ejes

| Eje | Lectura |
|---|---|
| **Eficiencia** | Mediana 6,2 min (v1: 9,4); USD 5,46 (v1: 7,15); 3 turnos en paralelo. BMAD sigue siendo 5–9 veces más lenta que el resto. |
| **Efectividad** | 8/8 aceptadas, 5/8 verdes en el candidato 1, **0 rechazos visuales** (v1: 8), 3 reparaciones (v1: 13). |
| **Impacto** | Un visor real de cómo trabaja cada fábrica: 24 réplicas con sus etapas nativas, vista de una o de todas, enlace compartible y recibo PNG; 8 versiones, cada una como HTML único (`html-unico/`). |
| **Viabilidad** | Hasta USD 1,16 por producto con precio. El riesgo restante es de especificación (reglas de estado al cargar una URL) y de la propia suite (1 falsa negativa). |
| **Autonomía real** | 0 líneas de código del operador; 0 intervenciones en los productos; 1 intervención operativa justificada (detener la reparación de una falsa negativa). |

## 7. Entregables

- `html-unico/03v2-mission-control-<fábrica>.html` (8) + `verificacion.json`: abren desde `file://`, arrancan en la
  vista "todas" a 2x con las 24 réplicas reales embebidas; el selector elige una fábrica o todas.
- `runs/replay-<fábrica>.json`: las réplicas reales de **esta** fase (para cargarlas en el visor con "Cargar JSON").
- `medicion.json`, `tablas-informe.md`, `TABLERO.html` y `entrega/` con `dist/` en cada ruta.

## 8. Para las fases siguientes

1. El chequeo de solapes ahora ignora lo que está fuera de la vista de un contenedor desplazable.
2. Toda regla de estado "al cargar" (URL, almacenamiento) se escribe con su caso contrario explícito y con una prueba
   de ejemplo en el PRD.
3. No cambiar una suite mientras se sella (lección de operación de esta fase).
