# TEMA.md · Invernadero de día (tema visual fijo)

Este tema es obligatorio y común a todas las construcciones de esta comparación. Fija el aspecto para que las diferencias
entre productos vengan de la arquitectura y la técnica, no de la estética. **Donde el PRD fija algo explícito (textos,
colores de grupos, tamaños, proporciones), manda el PRD.** El tema cubre todo lo que el PRD deja libre.

## Concepto
Un invernadero botánico a media mañana: luz cálida y clara, vidrio, macetas de barro, hojas y etiquetas de jardín
escritas a mano. Tono tranquilo y amable. Tema **claro**, no oscuro.

## Paleta (hex exactos)
| Uso | Color |
|---|---|
| Fondo de página | `#F4EFE3` (crema papel) |
| Superficie / tarjetas | `#FFFDF7` |
| Texto principal | `#24352B` (verde bosque casi negro) |
| Texto secundario | `#5E6F62` |
| Acento primario (botón principal, foco) | `#2F7D4F` (verde hoja) |
| Acento secundario (botón secundario, bordes) | `#C8693B` (terracota) |
| Peligro / derrota / línea límite | `#B8432F` |
| Vidrio (marcos de lienzo o tablero) | `#9CC5B4` con borde `#5E8F7C` |
| Sombra suave | `rgba(36, 53, 43, 0.12)` |

Si un producto necesita una serie de colores por nivel o categoría y el PRD no la fija, usa en este orden:
`#E9C46A` (polen), `#F4A261` (naranja), `#E07A5F` (terracota claro), `#C77DBA` (orquídea), `#8E7CC3` (lavanda),
`#5A8FC9` (azul agua), `#3FA7A0` (menta), `#6BAA5C` (hoja), `#3E7C4A` (helecho), `#F7F3E8` con borde `#B9A98A`
(flor blanca).

## Tipografía y forma
- Fuentes del sistema, sin descargas: títulos `Georgia, "Times New Roman", serif`; interfaz
  `system-ui, -apple-system, "Segoe UI", sans-serif`.
- Esquinas redondeadas de 10 a 14 px en tarjetas y botones; bordes de 2 px; sombra suave, sin brillos neón.
- Botón principal relleno verde hoja con texto `#FFFDF7`; secundario con contorno terracota.

## Motivos (originales, dibujados con código: CSS, SVG en línea o canvas; sin imágenes ni fuentes externas)
- Hojas simples (dos curvas), macetas de barro, gotas de riego, etiquetas de jardín (rectángulo con punta).
- **Personaje, si el producto lo necesita:** "Brote", un pequeño brote verde con dos hojas y una maceta de barro como
  cuerpo, ojos de punto. Se agacha plegando las hojas.
- **Obstáculos de suelo, si aplica:** macetas apiladas o regaderas. **De aire:** abejorros (cuerpo amarillo con franjas
  `#24352B`).
- **Fondos de lienzo, si aplica:** cielo `#DDEFE6` a `#F4EFE3`, estructura del invernadero en líneas `#9CC5B4`, plantas
  lejanas en `#BFD8C2`.
- Ningún parecido con juegos o marcas existentes.

## Accesibilidad
Contraste de texto ≥ 4,5:1 sobre su fondo. Ningún texto de interfaz por debajo de 12 px en 390 px de ancho.
