# Diseño Visual · Sin Conexión ("Invernadero de día")

## Concepto en una frase
Un invernadero botánico a media mañana donde **Brote** corre por un bancal luminoso esquivando macetas, regaderas y abejorros hasta que vuelve la conexión.

## Aplicación de `TEMA.md` sobre `PRD-04.md`
El proyecto aplica íntegramente el tema fijo **Invernadero de día** (`TEMA.md`) subordinado a los contratos mecánicos, textos literales, proporciones `3:1` del lienzo y cajas de colisión de `PRD-04.md`:
- **Personaje original ("Brote"):** un pequeño brote verde con dos hojas curvas y cuerpo de maceta de barro con ojos de punto. De pie se inscribe en la caja `44 × 60 u` (`x ∈ [80, 124]`, `y ∈ [y, y + 60]`); al agacharse pliega sus hojas horizontalmente dentro de `44 × 30 u` (`y ∈ [y, y + 30]`).
- **Obstáculos originales:** en suelo, **macetas apiladas** (`26 × 40 u` y `43 × 48 u`) y **regaderas** (`60 × 56 u`); en aire, **abejorros** (`46 × 24 u` en `base = 38 u`) que sobrevuelan a Brote cuando está agachado y lo golpean si permanece de pie. Todos los trazos respetan el margen máximo de `≤ 4 u` respecto a las cajas AABB de `PRD-04` §4.4.
- **Escenario y tipografía:** degradado de cielo `#DDEFE6` a `#F4EFE3`, estructura acristalada `#9CC5B4`/`#5E8F7C` con paralaje lento, plantas lejanas `#BFD8C2` y bancal con gotas de riego. Títulos en `Georgia, "Times New Roman", serif` e interfaz en `system-ui, -apple-system, "Segoe UI", sans-serif`, con esquinas redondeadas de `10–12 px`, bordes de `2 px` y sin recursos externos.
- **Plegado móvil (`390 × 844`) y tarjeta PNG (`1080 × 1080`):** en `390 px` el `<canvas>` ocupa `390 × 130 px` CSS exactos con `touch-action: none`, textos medidos con `measureText` y botones apilados uno por fila con fuente mínima `≥ 12 px`. La tarjeta `sin-conexion-<puntaje>.png` reproduce la ilustración de Brote con los textos obligatorios de `PRD-04` §6.
- **Sonido procedural:** síntesis opcional con Web Audio API (salto, agache y choque suave) sin archivos externos, controlada por el botón `Silenciar`.

## Paleta de colores (`#RRGGBB`)
| Uso | Color | Aplicación |
|---|---|---|
| Fondo de página | `#F4EFE3` | Crema papel general y base de la tarjeta PNG |
| Superficie / tarjetas | `#FFFDF7` | Panel HUD, etiquetas de fase y texto sobre botón primario |
| Texto principal | `#24352B` | Títulos, marcadores, franjas de abejorro y ojos (contraste > 10:1) |
| Texto secundario | `#5E6F62` | Subtítulos, leyenda de controles y semilla |
| Acento primario | `#2F7D4F` | Hojas de Brote, botón `Nueva partida` y foco visible |
| Acento secundario | `#C8693B` | Macetas de barro y contorno de botones secundarios |
| Peligro / derrota | `#B8432F` | Texto `Sin conexión` en fase `fin` |
| Vidrio (marcos) | `#9CC5B4` | Estructura del invernadero y borde del panel |
| Borde de vidrio | `#5E8F7C` | Marco del `<canvas>` y etiquetas de jardín |
| Cielo del lienzo | `#DDEFE6` | Parte superior del fondo del invernadero |
| Plantas lejanas | `#BFD8C2` | Siluetas botánicas de fondo |
| Polen (abejorro) | `#E9C46A` | Cuerpo del abejorro y rosetón de la regadera |
| Menta (regadera) | `#3FA7A0` | Cuerpo y pico de las regaderas de suelo |
