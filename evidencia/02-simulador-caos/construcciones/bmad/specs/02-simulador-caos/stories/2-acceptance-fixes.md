---
title: 'Acceptance fixes 1'
type: 'bugfix'
status: 'ready-for-dev'
baseline_revision: '499724d76fa79dd5057413f9446c4e55192a99be'
followup_review_recommended: false
context: ['{project-root}/PRD-02.md', '{project-root}/ACEPTACION.md']
---
<intent-contract>

## Intent

Reintento de Simulador de Caos: Datos vs. IA. Tu entrega anterior se empaquetó como ZIP y se probó en una copia limpia con la suite independiente. Sigue valiendo todo el encargo original, PRD-02.md y ACEPTACION.md. Corrige en este checkout los comportamientos que fallaron, sin romper los que pasaron. No busques ni modifiques las pruebas externas. Ejecuta tus controles locales antes de cerrar y registra comandos y resultados observados. No declares aceptación.

La revisión visual de las capturas encontró:
Escritorio (1440): título del PRD y subtítulo, canvas con nodo emisor, barrera y nodo de negocio con etiquetas completas, partículas en los tres colores; en ROOT la barrera se ilumina y las sanas convergen al nodo de negocio. KPIs con sus colores, régimen y diagnóstico, presets, sliders con valor y botón de descarga. Fondo #09090B, paneles #18181B, bordes #27272A.

Defecto: en móvil (390 px, devicePixelRatio 2) la etiqueta del nodo de negocio queda cortada por el borde derecho del canvas: se lee "IMPACTO EN NEGOCIO (I" en lugar de "IMPACTO EN NEGOCIO (ROI)". El texto, centrado en el nodo cerca del borde derecho, es más ancho que el margen disponible. La etiqueta debe verse completa a 390 px (por ejemplo, alineándola para que no salga del canvas, partiéndola en dos líneas o reduciendo su tamaño en anchos chicos), sin mover el nodo.

Estos criterios ya pasan y deben seguir pasando: AC01, AC02, AC03, AC04, AC05, AC06, AC07, AC08, AC09.

</intent-contract>

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 13 hallazgos — high 0, medium 0, low 0, false 12, maybe-false 0 (1 deferido)
- findings:
  - `[false]` `[reject]` Recorte vertical de la etiqueta — la posición Y no cambió respecto de la línea base; no es causado por este cambio.
  - `[false]` `[reject]` `measureText` depende de font/textAlign (blind, edge, gap, intent; 4 hallazgos) — `ctx.textAlign='center'` (línea 89) y `ctx.font` (línea 91) se fijan al inicio de cada frame, antes del cálculo.
  - `[false]` `[reject]` Etiqueta más ancha que el canvas — a 390 px fs=9 px y el texto mide ~140 px; sobra margen.
  - `[false]` `[reject]` `width` vs. DPR — `ctx.setTransform(dpr…)` y `width = w` en px CSS (líneas 70, 79); coherente.
  - `[false]` `[reject]` Constante mágica / `measureText` por frame / margen 4 px / i18n — costo despreciable, sin daño real.
  - `[false]` `[reject]` Otras etiquetas con el mismo desborde — fuera de lo reportado; no demostrado.
  - `[false]` `[reject]` Etiqueta desplazada respecto del nodo — es lo que el brief permite explícitamente.
  - `[false]` `[reject]` Sin prueba automatizada — el repositorio no tiene runner de pruebas; la brecha se registra como diferida.
  - `[false]` `[reject]` Lectura C/D de la auditoría de intención (superficie de verificación) — descriptivo, no es un defecto.
