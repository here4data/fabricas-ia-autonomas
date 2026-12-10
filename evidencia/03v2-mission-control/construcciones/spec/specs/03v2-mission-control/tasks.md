# Tareas — Mission Control

Estado: `[ ]` pendiente, `[x]` verificada con comando (ver sección Verificación).

- [x] T1 Andamiaje: package.json, tsconfig strict, vite.config, tailwind/postcss, index.html (título exacto) — R1,R2,R17
- [x] T2 `types/replay.ts` — R3
- [x] T3 `replayEngine.ts` puro (computeView, computeAll, orden, reloj, URL) — R9,R10,R11
- [x] T4 `validate.ts` — R5
- [x] T5 `App.tsx` reloj, selección, URL, carga, drop, banner — R5–R8,R11
- [x] T6 `ControlBar.tsx` — R12,R13
- [x] T7 `AllFactoriesView.tsx` — R14
- [x] T8 `StagePipeline.tsx` + `FactoryView.tsx` — R15
- [x] T9 `receiptCanvas.ts` — R16
- [x] T10 Prueba propia del motor (script node sobre `replays.json`) — R9,R10
- [x] T11 Gate: `npm install && npx tsc --noEmit && npm run build` — A1
- [x] T12 Verificar `dist/` sin chunks dinámicos ni red, `replays.json` sin cambios (`git diff`) — A8

## Solo verificará el evaluador
Comportamiento en Chromium (1440×900 y 390×844), `file://`, arrastre real, portapapeles, descarga PNG, ausencia de errores de consola, solapes/desbordes visuales.

## Verificación
- T1–T9: `npm install && npx tsc --noEmit && npm run build` → sin errores; build produjo `dist/index.html`, 1 JS (163 kB) y 1 CSS (7.8 kB), sin chunks dinámicos, `replays.json` copiado.
- T10: script esbuild+node sobre `replays.json` (24 réplicas válidas; JSON malformado y `[]` → inválido; activeStage por fábrica en t=0; reloj `125:07`; fin → `activeStage` null, progreso 100; URL con defaults/ignorada si prd inexistente).
- T12: `git status` no muestra cambios en `public/replays.json`.
- No ejecutado por mí (solo evaluador): pruebas en navegador, `file://`, arrastre, portapapeles, PNG, móvil.
