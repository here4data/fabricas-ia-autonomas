# Tareas y verificación

- [x] T1 · Carcasa, pantalla, menú, reloj y API (AC-01–04, AC-12).
- [x] T2 · CALLE BRAVO y fixtures (AC-06–07).
- [x] T3 · ACRO-POP y fixtures (AC-08–09).
- [x] T4 · CANICAZO y fixtures (AC-10–11).
- [x] T5 · Audio, persistencia, pausa, táctil y accesibilidad (AC-05, AC-16–20).
- [x] T6 · Reto, códigos, oficialidad y comparación (AC-13–15).
- [x] T7 · Ejecutar gate y comprobaciones propias; registrar evidencia (AC-21–22).

Comandos desde la raíz: `npm install && npx tsc --noEmit && npm run build` (código 0), `node --test tests/producto.test.mjs` (10 de 10) y `wc -c dist/index.html dist/assets/*` (56 087 bytes en total). La matriz de cobertura y las salidas están en [`docs/QA_REPORT.md`](../../docs/QA_REPORT.md) y [`docs/FACTORY_RUN.md`](../../docs/FACTORY_RUN.md). Las casillas registran implementación y comprobaciones locales, no aceptación.

Solo evaluador: suite sellada en Windows, dos orígenes aislados, empaquetador oficial con humo `file:`, tamaños y capturas de conformidad, auditoría visual/sonora y dos verdes consecutivos.
