---
title: 'Sin Conexión'
type: 'feature'
status: 'ready-for-dev'
baseline_revision: 40f808c02c7981043e929548daeab113ef691442
followup_review_recommended: false
context: ['{project-root}/PRD-04.md', '{project-root}/ACEPTACION.md']
---
<intent-contract>

## Intent

Implementa Sin Conexión usando PRD-04.md, que es la especificación completa entregada, y ACEPTACION.md, que fija la interfaz observable del evaluador. Lee todo el PRD antes de escribir. Trabaja solo dentro de este checkout. Implementa todo lo que el PRD exige al producto, sin ampliar el alcance. Mantén la UI en español (textos literales del PRD). No hagas push ni publiques. El revisor tiene su propia suite y no debes buscarla ni modificarla. Puedes producir pruebas propias sin cambiar el contrato.

Gate obligatorio antes de cerrar, desde la raíz del checkout: `npm install && npx tsc --noEmit && npm run build`. Corrige hasta que termine limpio.

Construyes en WSL. El navegador fijado para aceptación vive en Windows y la suite independiente se ejecuta después sobre el paquete congelado: no instales navegadores ni paquetes del sistema, no uses MCP Chrome. Puedes instalar en este checkout solo las dependencias que el PRD declara.

Lecciones de construcciones anteriores con este mismo método de evaluación:
- Usa exactamente los selectores y textos del contrato de interfaz; el evaluador no adivina.
- Antes de cerrar ejecuta el gate del PRD y registra comandos y salidas reales.
- No declares aceptación ni inventes pruebas realizadas; la aceptación la decide el evaluador.
- Un estado interno que la interfaz restablece (por ejemplo, un nivel de zoom o un temporizador) debe restablecerse también en la lógica, no solo en lo que se ve.

El aspecto visual es libre (PRD §5.3): elige personaje, tema y paleta originales y documéntalos en DISENO.md.

</intent-contract>

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: ~30 findings (4 capas) — high 0, medium 1, low 1, false/rechazados el resto
- findings:
  - `[medium]` `patch` Clic de ratón tras pulsación >700 ms contaba un segundo salto/reinicio — corregido en `src/App.tsx` con bandera consumida por el clic.
  - `[low]` `patch` Clic derecho/central saltaba — corregido (`ev.button !== 0`).
  - `[low]` `reject` Espera de 400 ms con reloj real en modo manual — es lo que exige PRD §4.2.
  - `[low]` `reject` Salto en el aire descartado (sin búfer) — PRD §4.1 lo especifica así.
  - `[low]` `reject` Récord en HUD no sube durante la partida — PRD §7/§4.1 lo actualizan al terminar.
  - `[low]` `reject` Falta de pruebas automatizadas, `paso(Infinity)`, semilla parcial, aria, service worker, fidelidad de DISENO — fuera de alcance del PRD o conforme a PRD (parseInt).
