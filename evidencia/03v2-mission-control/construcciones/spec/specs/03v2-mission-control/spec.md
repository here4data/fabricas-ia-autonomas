# Spec — AI Factory Mission Control (PRD-03v2)

Fuente de verdad: `PRD-03v2.md` (producto) y `ACEPTACION.md` (interfaz observable). Alcance idéntico al PRD; nada extra.

## Requisitos (R) → PRD
| ID | Requisito | PRD |
|----|-----------|-----|
| R1 | Stack Vite 5 + React 18 + TS strict + Tailwind 3, sin librerías de gráficos/estado, sin red | §1 |
| R2 | Build en un solo JS + un CSS, funciona desde `file://`; `replays.json` vía `fetch("replays.json")` | §1 |
| R3 | Tipos `factory-replay/2` | §3.1 |
| R4 | Bundle de 24 réplicas, clave `prd.id/factory.id` | §3.2 |
| R5 | Validación de JSON cargado, banner `alerta-json` 5 s único, sin cambios si inválido; drop en ventana | §3.3 |
| R6 | JSON válido: agrega/reemplaza, selecciona PRD/fábrica, t=0, play | §3.3 |
| R7 | Reloj: 60×speed, tope en duración, fin detiene, play al final reinicia; defaults play/2x/0 | §4.1 |
| R8 | Cambiar PRD/fábrica → t=0, play; PRD→todas | §4.1 |
| R9 | `computeView` | §4.2 |
| R10 | `computeAll` con orden de fábricas | §4.3 |
| R11 | URL compartible `prd, fabrica, t, play`; defaults; botón copiar | §4.4 |
| R12 | Barra superior 64 px a 1440; reloj `mm:ss` | §5.1 |
| R13 | Plegado móvil 390 px sin desbordes ni solapes | §5.2 |
| R14 | Vista todas: carriles, línea de tiempo común, tabla comparativa | §5.3 |
| R15 | Vista fábrica: pipeline SVG, paso actual, KPIs, log, resultado | §5.4 |
| R16 | Recibo PNG 1080×1080 (fábrica / todas) | §6 |
| R17 | Sin localStorage; título del documento exacto; paleta | §5, §7 |

## Criterios de aceptación (A) → ACEPTACION.md / PRD §10
- A1 Gate `npm install && npx tsc --noEmit && npm run build` limpio (R1, §10.1)
- A2 Arranque en `vista-todas` del último PRD, 2x, reloj avanza (R7, R11)
- A3 Estado exacto §4.2/§4.3 para todo `t` (R9, R10)
- A4 Controles `btn-play`, `velocidad-N`, `scrubber`, `reloj` con atributos de ACEPTACION (R7, R12)
- A5 Carga JSON `input-json`, `cargar-json`, `alerta-json` (R5, R6)
- A6 `descargar-recibo` genera PNG con nombre exacto (R16)
- A7 Móvil y consola limpia (R13)
- A8 HTML único desde `file://` (R2)
- A9 Selectores: `carril-*` (`data-etapa`, `data-progreso`, `data-terminada`), `tabla-comparativa`, `fila-*` con celdas `data-col`; `etapa-*` (`data-estado`, `data-cuenta`), `paso-*`, `kpi-*` (`data-valor`), `log-eventos`/`evento`(`data-evento-id`), `resultado`.

## Fuera de alcance
Todo lo no listado en el PRD. `public/replays.json` no se modifica. La aceptación la decide el evaluador.
