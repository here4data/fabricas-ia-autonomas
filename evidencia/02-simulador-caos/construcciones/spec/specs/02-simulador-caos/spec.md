# Spec — Simulador de Caos: Datos vs. IA

Fuente: `PRD-02.md` (manda) y `ACEPTACION.md` (interfaz observable). Alcance idéntico al PRD; nada añadido.

## Requisitos funcionales

| ID | Requisito | Origen |
|----|-----------|--------|
| RF-01 | SPA 100% cliente, sin red, sin fuentes externas, sin librerías de física/gráficos | PRD §1 |
| RF-02 | Stack exacto de `package.json` (`type: module`) y configs raíz (vite, tailwind, postcss, tsconfig standalone) | PRD §1 |
| RF-03 | `calculateLiveKPIs` determinista con las fórmulas y 4 regímenes en orden estricto | PRD §4.1 |
| RF-04 | Canvas: emisor 12 % "FUENTES DE DATOS", barrera 48 % punteada proporcional a gobernanza, receptor 88 % "IMPACTO EN NEGOCIO (ROI)" con brillo ∝ valor | PRD §4.2 |
| RF-05 | 140 partículas activas constantes; vx, turbulencia, evaluación única en la barrera (corrupted/blocked/healthy), reciclaje | PRD §4.2 |
| RF-06 | ResizeObserver + DPR | PRD §4.2 |
| RF-07 | Sliders (3) con valores iniciales 85/20/35 y etiquetas literales | PRD §5 |
| RF-08 | 3 presets con valores literales | PRD §5 |
| RF-09 | Botón "Descargar Radiografía PNG" | PRD §5 |
| RF-10 | PNG 1080x1080 `radiografia-datos-ia.png` con los 7 elementos de §6 | PRD §6 |
| RF-11 | KPIs en vivo: Valor Capturado, Alucinaciones, Deuda Técnica (+ régimen y diagnóstico) | PRD §2 |
| RF-12 | Estética dark, título de `index.html` literal | PRD §2/§5 |

## Interfaz observable (ACEPTACION.md)

- `slider-hype|gobernanza|alineacion`, `preset-caos|burocracia|root`, `descargar-radiografia`.
- `kpi-valor|alucinacion|friccion` (entero + `%`), `regimen-nombre` (color = regimeColor), `regimen-diagnostico`.
- `canvas-particulas` con `data-activas|frames|evaluadas|corruptas|bloqueadas|sanas`, refrescados ≤500 ms; los contadores de evaluación se reinician en la lógica al cambiar cualquier parámetro; evaluadas = corruptas + bloqueadas + sanas.

## Criterios de aceptación

- CA-1 `npm run build` sin errores TS. (PRD §7.1)
- CA-2 Arranque automático 85/20/35 con 140 partículas animadas. (§7.2)
- CA-3 Sliders/presets actualizan física, KPIs y diagnóstico al instante. (§7.3)
- CA-4 Descarga PNG 1080x1080 con valores actuales. (§7.4)

## Fuera de alcance
Todo lo no listado en el PRD.
