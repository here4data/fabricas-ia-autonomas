---
title: 'Simulador de Caos: Datos vs. IA'
type: 'feature'
status: 'done'
baseline_revision: '1af8ebfa22a02e2760f4bac502c397702b2ed669'
followup_review_recommended: false
context: ['{project-root}/PRD-02.md', '{project-root}/ACEPTACION.md']
---
<intent-contract>

## Intent

Implementa Simulador de Caos: Datos vs. IA usando PRD-02.md, que es la especificación completa entregada, y ACEPTACION.md, que fija la interfaz observable del evaluador. Lee todo el PRD antes de escribir. Trabaja solo dentro de este checkout. Implementa todo lo que el PRD exige al producto, sin ampliar el alcance. Mantén la UI en español (textos literales del PRD). No hagas push ni publiques. El revisor tiene su propia suite y no debes buscarla ni modificarla. Puedes producir pruebas propias sin cambiar el contrato.

Gate obligatorio antes de cerrar, desde la raíz del checkout: `npm install && npx tsc --noEmit && npm run build`. Corrige hasta que termine limpio.

Construyes en WSL. El navegador fijado para aceptación vive en Windows y la suite independiente se ejecuta después sobre el paquete congelado: no instales navegadores ni paquetes del sistema, no uses MCP Chrome. Puedes instalar en este checkout solo las dependencias que el PRD declara.

Lecciones de construcciones anteriores con este mismo método de evaluación:
- Usa exactamente los selectores y textos del contrato de interfaz; el evaluador no adivina.
- Antes de cerrar ejecuta el gate del PRD y registra comandos y salidas reales.
- No declares aceptación ni inventes pruebas realizadas; la aceptación la decide el evaluador.
- Un estado interno que la interfaz restablece (por ejemplo, un nivel de zoom o un temporizador) debe restablecerse también en la lógica, no solo en lo que se ve.

</intent-contract>

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 4 capas — high 0, medium 0, low 3, false 6, maybe-false 0 (hallazgos agrupados)
- findings:
  - `[low]` `[reject]` Estado de partículas en vuelo no se reinicia al cambiar parámetros — el PRD solo exige reiniciar contadores; arreglo añade complejidad.
  - `[low]` `[reject]` Etiqueta "Deuda Técnica" vs "Fricción por Silos" — viene literal del PRD (§2 LiveMetricsBar y §6); el testid `kpi-friccion` lo fija ACEPTACION.md.
  - `[low]` `[defer]` Sin pruebas automatizadas/runner — el PRD no lo exige; la aceptación la ejecuta el evaluador independiente.
  - `[false]` `[reject]` Bloqueadas derivan hacia atrás — PRD: `vx = -abs(vx)*0.5` y desvanecer; comportamiento especificado.
  - `[false]` `[reject]` Sin .gitignore — existe (node_modules/, dist/).
  - `[false]` `[reject]` Desbordamiento del título en PNG — el título más largo cabe en 984px a 44px.
  - `[false]` `[reject]` Recorte de partículas sanas fuera de límites / reciclaje — reglas de reciclaje tal cual PRD §4.2.
  - `[false]` `[reject]` Umbrales y constantes "mágicas" — fijadas por el PRD §4.1.
  - `[false]` `[reject]` Accesibilidad, metadatos, StrictMode, getContext nulo — fuera de alcance del PRD / inalcanzable en Chromium.


## Auto Run Result

Status: blocked
Blocking condition: el comando de verificación de `.bmad-loop/policy.toml` (`python3.12 -B scripts/prepare_data.py`, con `spec_folder = "specs/ai-world-atlas"`) pertenece a otro proyecto; `scripts/prepare_data.py` no existe y el PRD/ACEPTACION no lo exigen. Crearlo sería inventar alcance. El gate real del contrato (`npm install && npx tsc --noEmit && npm run build`) termina limpio. Se requiere corregir `[verify].commands` en la política.
