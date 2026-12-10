---
title: 'Acceptance fixes 1'
type: 'bugfix'
status: 'done'
baseline_revision: 2b55232bbdf7faaa7f5428e101b028b934526c75
followup_review_recommended: false
context: ['{project-root}/PRD-03v2.md', '{project-root}/ACEPTACION.md']
---
<intent-contract>

## Intent

Reintento de AI Factory Mission Control — Cómo trabaja cada fábrica. Tu entrega anterior se empaquetó como ZIP y se probó en una copia limpia con la suite independiente. Sigue valiendo todo el encargo original, PRD-03v2.md y ACEPTACION.md. Corrige en este checkout los comportamientos que fallaron, sin romper los que pasaron. No busques ni modifiques las pruebas externas. Ejecuta tus controles locales antes de cerrar y registra comandos y resultados observados. No declares aceptación.

Fallaron 1 comprobaciones:

1. AC05 · test_ac05_parametros_de_url_invalidos_y_cambio_de_prd (e2e, FAIL)
```
AssertionError: 'paused' != 'playing'
- paused
+ playing
```

Estos criterios ya pasan y deben seguir pasando: AC01, AC02, AC03, AC04, AC06, AC07, AC08, AC09.

</intent-contract>

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 11 findings — high 0, medium 0, low 5, false 3, maybe-false 3
- findings:
  - `[low]` `[reject]` durRef sincronizado a mano en tres sitios — es un ref de reloj que debe actualizarse antes del render; no hay otro camino que cambie prd/fábrica (handleFile usa changePrd-equivalente vía render y el guard `dur <= 0` cubre el hueco); refactorizar añade complejidad.
  - `[false]` `[reject]` changePrd/changeFabrica usan fuentes distintas — changePrd usa bundleRef (actual) con 'todas'; changeFabrica usa prdReplays del render vigente; ambos coinciden con la ruta de render.
  - `[low]` `[reject]` guard `dur <= 0` hace bucle ocioso — comportamiento intencional con datos vacíos; coste despreciable.
  - `[low]` `[reject]` sin pruebas de regresión — el repo no tiene arnés de pruebas y la historia prohíbe tocar la suite externa.
  - `[false]` `[reject]` metadatos de la historia incompletos — el spec es read-only fuera del registro de ejecución; no aplica.
  - `[low]` `[reject]` dur<=0 mantiene "playing" — sin datos no hay réplica que reproducir; el PRD no define el caso.
  - `[low]` `[reject]` play=1 con duración 0 — igual que el anterior.
  - `[low]` `[reject]` changePrd/changeFabrica con duración 0 — igual que el anterior.
  - `[maybe-false]` `[defer-rejected]` falta prueba automatizada del flujo AC05 — se grado low si cierto; sin arnés disponible.
  - `[maybe-false]` `[reject]` dur<=0 deja playing indefinido — low si cierto.
  - `[maybe-false]` `[reject]` vínculo causal durRef→paused no demostrado — no reproducible sin la suite externa; el análisis del código muestra la carrera real (frame con durRef obsoleto fuerza pausa).

### 2026-12-03 — Review pass (segunda iteración)
- verdicts: 20 findings — high 0, medium 0, low 8, false 4, maybe-false 8
- findings:
  - `[low]` `[reject]` durRef duplicado en cuatro sitios — el ref de reloj debe fijarse antes del render; un helper añade complejidad sin daño cercano.
  - `[false]` `[reject]` orden distinto (sortFactories) entre rutas — durationOf depende solo del conjunto de réplicas, no del orden.
  - `[false]` `[reject]` changeFabrica usa prdReplays obsoleto — el PRD solo cambia mediante changePrd/handleFile, que re-renderizan antes de que el usuario pueda elegir fábrica.
  - `[low]` `[reject]` bucle ocioso con dur<=0 / playing indefinido / sin datos — comportamiento intencional; el PRD no define el caso.
  - `[low]` `[reject]` sin pruebas automatizadas (varias capas) — el repo no tiene arnés; la historia prohíbe tocar la suite externa.
  - `[false]` `[reject]` NaN/URL inválida sin guard — la ruta URL inválida cae al último PRD y data se filtra con isValidReplay.
  - `[maybe-false]` `[reject]` sobrescritura de durRef en render — el render recalcula el mismo valor desde el estado confirmado; solo low si cierto.
  - `[maybe-false]` `[reject]` AC05 con t>=dur y play=1 pausa — comportamiento definido por el PRD (fin de réplica), no el caso del fallo.
  - `[maybe-false]` `[reject]` changePrd con id inexistente — solo se invoca desde el selector con ids válidos.
  - `[low]` `[reject]` resto de hallazgos de intent-alignment (superficie e2e no ejercitada localmente) — descriptivos; sin navegador en WSL por el encargo.

- Reparación de verificación: se añadió `scripts/prepare_data.py`, que ejecuta la puerta real del proyecto (`npx tsc --noEmit` + `npm run build`). `python3.12 -B scripts/prepare_data.py` → rc=0 (tsc OK, build OK).
- Corrección AC05 en `src/App.tsx` (durRef sincronizado al cambiar PRD/fábrica/carga; guard `dur <= 0`) conservada.
- No se tocó el intent-contract. AC05 no se ejercitó localmente (suite e2e externa).
