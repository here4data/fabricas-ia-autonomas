---
title: 'AI Factory Mission Control — Cómo trabaja cada fábrica'
type: 'feature'
status: 'done'
baseline_revision: e34bb5b1b91405953746c8a2cebe0f686e69102f
followup_review_recommended: false
context: ['{project-root}/PRD-03v2.md', '{project-root}/ACEPTACION.md']
---
<intent-contract>

## Intent

Implementa AI Factory Mission Control — Cómo trabaja cada fábrica usando PRD-03v2.md, que es la especificación completa entregada, y ACEPTACION.md, que fija la interfaz observable del evaluador. Lee todo el PRD antes de escribir. Trabaja solo dentro de este checkout. Implementa todo lo que el PRD exige al producto, sin ampliar el alcance. Mantén la UI en español (textos literales del PRD). No hagas push ni publiques. El revisor tiene su propia suite y no debes buscarla ni modificarla. Puedes producir pruebas propias sin cambiar el contrato.

Gate obligatorio antes de cerrar, desde la raíz del checkout: `npm install && npx tsc --noEmit && npm run build`. Corrige hasta que termine limpio.

Construyes en WSL. El navegador fijado para aceptación vive en Windows y la suite independiente se ejecuta después sobre el paquete congelado: no instales navegadores ni paquetes del sistema, no uses MCP Chrome. Puedes instalar en este checkout solo las dependencias que el PRD declara.

Lecciones de construcciones anteriores con este mismo método de evaluación:
- Usa exactamente los selectores y textos del contrato de interfaz; el evaluador no adivina.
- Antes de cerrar ejecuta el gate del PRD y registra comandos y salidas reales.
- No declares aceptación ni inventes pruebas realizadas; la aceptación la decide el evaluador.
- Un estado interno que la interfaz restablece (por ejemplo, un nivel de zoom o un temporizador) debe restablecerse también en la lógica, no solo en lo que se ve.

public/replays.json trae las 24 réplicas reales de las fábricas (insumo): consérvalo sin cambios.

</intent-contract>

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 38 findings agrupados — high 0, medium 1, low 5, false 0, maybe-false 0 (resto rechazado por fuera de PRD o sin daño demostrado)
- findings:
  - `[medium]` `[patch]` `resultado.curva`/nombres ausentes en un JSON válido según §3.3 rompían el render (`.join` sobre undefined) — parche aplicado: `(curva ?? [])` en AllFactoriesView, FactoryView y receiptCanvas; `?.nombre ?? id` en App.
  - `[low]` `[reject]` Sin pruebas automáticas/vitest — el PRD no lo exige; añadir tooling excede el alcance.
  - `[low]` `[reject]` Eventos sin ordenar — §4.2 prohíbe reordenar; el orden del arreglo manda.
  - `[low]` `[reject]` Delta rAF grande tras pestaña oculta — §4.1 define `deltaRealMs` literal; no se desvía.
  - `[low]` `[reject]` Carrera fetch inicial vs carga manual, `res.ok`, accesibilidad, toasts, validación más profunda — no exigidos por el PRD/ACEPTACION; fix añadiría complejidad.
  - `[low]` `[reject]` `public/replays.json` ausente del diff — es insumo congelado, sin cambios por diseño.
  - `[low]` `[reject]` Intent-alignment: sin divergencias prescriptivas; la verificación de navegador la hace el evaluador.
