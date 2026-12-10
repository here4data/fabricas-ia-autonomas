# Contrato de interfaz observable · PRD 04 "Sin Conexión"

`PRD-04.md` es el contrato de producto y manda sobre este archivo. Este archivo solo fija cómo el evaluador
independiente observa la aplicación; no agrega funciones ni restringe el aspecto visual (que es libre, §5.3).

El evaluador construye con `npm install && npx tsc --noEmit && npm run build`, sirve `dist/` en un servidor local y lo
prueba en Chromium (escritorio 1440x900 y móvil 390x844 táctil) bloqueando toda solicitud fuera del origen local.
Casi todo se mide en **modo manual** (`?manual=1&seed=<n>`, PRD §4.7) comparando `window.__juego.estado()` con un
modelo independiente de §4: los números deben coincidir con tolerancia 1e-6 (u, ms) y exactos los enteros.

## Elementos con `data-testid`
- `juego`: el `<canvas>` del juego. Lleva `data-fase` = `estado().fase` y `data-puntaje` = `estado().puntaje`,
  actualizados al menos una vez por frame dibujado.
- `record`: elemento HTML cuyo texto contiene el récord vigente (entero).
- `compartir`: el botón `Compartir puntaje`.
- `nueva-partida`: botón visible en `fin` que empieza una nueva partida (mismo efecto que saltar tras 400 ms).

## Teclado y toque (sin modo manual)
- Espacio / Flecha arriba / `W` / clic o toque en `juego`: saltar o las transiciones de §4.2.
- Flecha abajo / `S` mantenidas, o deslizar hacia abajo y mantener: agacharse.
- `P` / `Escape`: pausa. `blur` de la ventana o `visibilitychange` a oculto: pausa.

## Archivos
- `DISENO.md` en la raíz del producto: existe, en español, con al menos 3 colores en hexadecimal (`#RRGGBB`).
