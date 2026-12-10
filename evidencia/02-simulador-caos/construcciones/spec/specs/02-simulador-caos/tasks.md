# Tareas

Estado: [x] verificada por comando · [E] solo la verificará el evaluador

- [x] T1 Config raíz y package.json (RF-01, RF-02) — `npm install` OK
- [x] T2 `types/simulation.ts` (contratos §3) — `npx tsc --noEmit` sin errores
- [x] T3 `chaosEngine.ts` KPIs/regímenes (RF-03) — script headless: 85/20/35 → 2/79/42 "Teatro de IA y Alucinaciones"; 95/15/25 → 2/95/49 Teatro; 25/85/20 → 23/0/79 Parálisis; 80/85/90 → 81/11/9 ROOT Equilibrada
- [x] T4 Física (RF-05) — simulación headless 600 pasos a 85/20/35: 140 partículas, 773 evaluaciones, corruptas 598 + bloqueadas 175 + sanas 0 (consistente con el 79 % de caos)
- [x] T5 `ParticleCanvas.tsx` (RF-04, RF-06) — compila; [E] 60 FPS, render visual, contadores `data-*` en navegador
- [x] T6 `ControlPanel`, `LiveMetricsBar`, `App` (RF-07..09, RF-11, RF-12) — compila; [E] interacción en Chromium (sliders/presets, colores computados)
- [x] T7 `exportReportPng.ts` (RF-10) — compila; [E] descarga real y dimensiones 1080x1080
- [x] T8 Gate: `npm install && npx tsc --noEmit && npm run build` — terminó con código 0 (vite 5.4.21, 1576 módulos, build en ~25 s). `npm install` avisó de `allow-scripts` de esbuild (solo advertencia, build correcto).
- [x] T9 Red: `grep` de URLs en `dist/` solo muestra namespaces XML/SVG y el enlace de errores de React (cadenas, sin solicitudes); sin fuentes ni APIs externas.

## No verificado localmente
Comportamiento en navegador (FPS, atributos `data-*`, reinicio de contadores al cambiar parámetros, descarga del PNG): lo decide el evaluador.
