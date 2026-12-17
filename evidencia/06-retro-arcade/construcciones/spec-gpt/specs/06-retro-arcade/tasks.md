# Tareas — Retro Arcade 06

Plan base congelado antes de código: siete tareas. Responsable único: Copilot CLI. Estados: Todo, En curso, En pruebas, Hecho, Bloqueado.

| ID | Estado inicial | Trabajo y cobertura | Evidencia prevista |
|---|---|---|---|
| T01 | Hecho | Lectura y alcance (§§0–17; contrato §§1–9); preflight documental y de herramientas | Estos tres artefactos, Node/npm, `docs/FACTORY_RUN.md` |
| T02 | Todo | Hub, audio, storage, entradas, Canvas y accesibilidad (HUB/NFR/UX + contrato) | Revisión de integración, gate; interacción y fallbacks en evaluador |
| T03 | Todo | Circo CIR-01–09 | `node --test …`, E2E-08–10, 26; partida visual en evaluador |
| T04 | Todo | Pinball PIN-01–10 | `node --test …`, E2E-11–14, 25; partida visual en evaluador |
| T05 | Todo | Galería DUCK-01–11 | `node --test …`, E2E-15–18, 24; partida visual en evaluador |
| T06 | Todo | Empaquetado local, QA estática y regresión (HUB-11, NFR-01/08/12) | Gate exacto desde raíz, inspección y hash de `dist/index.html` |
| T07 | Bloqueado en WSL | Release/aceptación de navegador (§§9–14), sin publicación | Chromium Windows independiente: file://, consola/red, capturas, tacto y partidas normales; no se declara aprobado |

## Cierre local

| Tarea | Estado final local | Verificación |
|---|---|---|
| T01 | Hecho | Lectura completa y preflight en `docs/FACTORY_RUN.md`. |
| T02 | Hecho | `tests/paquete.test.mjs` sobre el HTML generado; 30 ciclos, fallback, entradas y mute con dobles; navegador pendiente. |
| T03 | Hecho | `tests/simulacion.test.mjs`: saque, alternancia, impulso, filas, reposición y vidas; partida en navegador pendiente. |
| T04 | Hecho | `tests/simulacion.test.mjs`: carga, gravedad, flippers, tilt, bumpers, ABC y drenaje; partida en navegador pendiente. |
| T05 | Hecho | `tests/simulacion.test.mjs`: oleadas, tres balas, huida, umbrales y destello; `tests/paquete.test.mjs`: coordenadas simuladas; partida en navegador pendiente. |
| T06 | Hecho | `npm install && npx tsc --noEmit && npm run build` (0); 16 pruebas locales aprobadas; SHA-256 en `docs/QA_REPORT.md`. |
| T07 | Bloqueado | **Not browser-verified**: el evaluador comprobará el paquete congelado en Chromium Windows; tampoco hay aprobación humana de release. |
