# Plan técnico — Retro Arcade 06

1. Preflight: confirmar escritura, Node/npm y restricciones de navegador. Tomar los antecedentes y licencias del PRD como material documental, sin reutilizar código/activos. Chromium Windows y suite independiente quedan fuera de WSL para esta ejecución.
2. Implementar shell HTML/CSS, Canvas 2D, audio por gesto, récords con fallback y enrutador único de teclado/puntero/touch. Acumulador de 60 Hz independiente del render, con límite para frames reales y limpieza de pulsaciones al cambiar de estado/foco.
3. Implementar módulos aislados: circo (balancín, globos y vidas), pinball (segmentos, círculos, cuatro subpasos y objetivos), galería (máquina de estados de oleadas). API observable como proyección del mismo estado; fixtures posicionan objetos.
4. Integrar TypeScript estricto y Vite 5. Empaquetar el JS/CSS de salida dentro de `dist/index.html`; ningún otro archivo requerido. No publicar.
5. Ejecutar pruebas propias de simulación, revisión adversarial local, gate solicitado y auditoría estática de la salida. Registrar comandos, estados y pendientes de Chromium en `docs/`.

Las etapas tienen un responsable único (Copilot CLI); no representan revisiones humanas o independientes. Riesgos prioritarios: cruces de superficie discretos, energía y contacto sostenido, pulsaciones breves, zoom responsive, tiempo/foco, permisos de audio y storage.
