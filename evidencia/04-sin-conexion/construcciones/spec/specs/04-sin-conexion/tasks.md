# Tareas: Sin Conexión

Estado: `[ ]` pendiente · `[x]` verificado con comando · `[E]` solo lo verificará el evaluador.

- [x] T1 Andamiaje Vite/React/TS (package.json, tsconfig strict, vite.config, index.html). R1,R2 — `npx tsc --noEmit`
- [x] T2 `random.ts` mulberry32. R9 — `node scripts/verificar-motor.mjs`
- [x] T3 `runner.ts` motor y transiciones. R3–R8 — `node scripts/verificar-motor.mjs` (seed=7: x=695.196928, distancia=4.803072)
- [x] T4 `controlador.ts` (salto pendiente, 400 ms reales, récord, `window.__juego`). R5,R10,R18 — script de motor + `npx tsc --noEmit`
- [x] T5 `dibujo.ts` y `App.tsx` (UI, entrada teclado/clic/táctil/foco, `data-*`). R11–R15,A1–A4 — `npm run build`
- [x] T6 `card.ts` tarjeta PNG. R17 — `npm run build`
- [x] T7 `DISENO.md`. R16,A5 — `grep -c '#[0-9A-Fa-f]\{6\}' DISENO.md`
- [x] T8 Gate final. `npm install && npx tsc --noEmit && npm run build`
- [E] T9 Comportamiento en Chromium (escritorio y 390×844 táctil), `file://` con HTML único, consola sin errores, descarga real del PNG, pausa por `blur`/`visibilitychange`: lo verifica el evaluador (no hay navegador en WSL).
