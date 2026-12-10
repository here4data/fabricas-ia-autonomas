# Diseño Visual · Sin Conexión (`Invernadero de día`)

## Concepto
Una carrera matinal tranquila por el pasillo acristalado de un invernadero botánico lleno de luz cálida, barro terracota y hojas verdes mientras vuelve la conexión.

## Personaje y obstáculos (fieles a `TEMA.md` y cajas AABB de `PRD-04` §4.4)
- **Personaje — "Brote":** un pequeño brote verde con dos hojas curvas sobre una maceta de barro terracota y ojos de punto.
  - **De pie (`44 × 60 u` en `x ∈ [80, 124]`, `y ∈ [y, y + 60]`):** maceta con dos pies animados según la distancia recorrida y tallo con dos hojas erguidas.
  - **Agachado (`44 × 30 u` en `x ∈ [80, 124]`, `y ∈ [y, y + 30]`):** la maceta se asienta baja y las dos hojas se pliegan horizontalmente sobre el borde superior, permitiendo pasar debajo de los abejorros.
- **Obstáculos de suelo (`base = 0`):**
  - **Macetas de barro apiladas** (`ancho` `26 u` × `alto` `40 u` y `43 u` × `48 u`), con etiqueta de jardín crema en el tamaño mediano.
  - **Regadera de jardín** (`ancho` `60 u` × `alto` `56 u`) en verde menta con alcachofa color polen.
- **Obstáculos de aire (`ancho = 46 u`, `alto = 24 u`, `base = 38 u`):**
  - **Abejorros** de cuerpo amarillo polen con franjas oscuras y alitas batientes traslúcidas.
- **Fidelidad geométrica:** todos los dibujos están trazados en unidades `"u"` del mundo (`1100 × 366.67 u`) y respetan la regla de `PRD-04` §5.3 sin sobresalir más de `4 u` por lado de su caja de colisión real.

## Paleta cromática (`TEMA.md`)
| Uso | Color hexadecimal | Contraste / Nota |
|---|---|---|
| Fondo de página | `#F4EFE3` | Crema papel cálido |
| Superficie / tarjetas / etiquetas | `#FFFDF7` | Contraste `12,75:1` con `#24352B` |
| Texto principal y contornos | `#24352B` | Verde bosque casi negro (`11,30:1` sobre `#F4EFE3`) |
| Texto secundario | `#5E6F62` | `4,66:1` sobre `#F4EFE3` y `5,26:1` sobre `#FFFDF7` |
| Acento primario (botones principales, hojas) | `#2F7D4F` | Verde hoja (`4,95:1` con texto `#FFFDF7`) |
| Acento secundario (macetas, borde secundario) | `#C8693B` | Terracota (borde con texto `#24352B` para mantener ≥ 4,5:1) |
| Peligro / fin de partida (`Sin conexión`) | `#B8432F` | `5,32:1` sobre tarjeta `#FFFDF7` |
| Vidrio del invernadero y marco | `#9CC5B4` / `#5E8F7C` | Arcos acristalados en paralaje y marco del `<canvas>` |
| Cielo del lienzo y plantas lejanas | `#DDEFE6` / `#BFD8C2` | Degradado matinal hacia `#F4EFE3` |
| Detalles botánicos (abejorro, regadera, hojas) | `#E9C46A` / `#3FA7A0` / `#6BAA5C` | Polen, menta y hoja clara |

## Aplicación de `TEMA.md` y decisiones técnicas
- **Tipografía y forma:** fuentes del sistema sin descargas (`Georgia, "Times New Roman", serif` para títulos y `system-ui, -apple-system, "Segoe UI", sans-serif` para la interfaz), esquinas redondeadas de `12–14 px`, bordes de `2 px` y sombra suave `rgba(36, 53, 43, 0.12)` sin brillos neón.
- **Canvas HiDPI y plegado móvil (`390 × 844`):** el `<canvas>` conserva proporción `3:1` con resolución física `anchoCss × devicePixelRatio` y `touch-action: none`. En `390 px` ocupa todo el ancho (`390 × 130` CSS px), los textos en canvas se ajustan dinámicamente con `measureText` para caber completos y debajo se apilan el marcador, la leyenda de controles y los botones a ancho completo uno por fila, con texto ≥ `13 px`.
- **Tarjeta PNG `1080 × 1080` y audio autónomo:** la tarjeta descargable (`sin-conexion-<puntaje>.png`) aplica el mismo encuadre de invernadero e ilustración de Brote con los textos exigidos por `PRD-04` §6; el sonido se sintetiza íntegramente con Web Audio API sin activos externos, garantizando operación 100 % sin red y empaquetado en un único HTML desde `file://`.
