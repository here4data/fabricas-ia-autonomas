# DISENO — Sin Conexión

**Concepto:** una ciudad en apagón nocturno por la que corre Chispa, un robotito-router que no se rinde cuando se cae internet.

## Personaje y obstáculos
- **Chispa:** cuerpo ámbar con una pantalla pequeña, antena turquesa y patas claras que alternan al correr; al agacharse se compacta (caja de 30 u). El dibujo queda dentro de su caja de colisión de 44 x 60 u.
- **Obstáculos de suelo:** transformadores caídos (cajas oscuras con franja roja y un cable negro), de tres tamaños.
- **Obstáculos aéreos:** drones-nube de tormenta con un ojo rojo, que se esquivan agachándose.
- **Fondo:** luna, estrellas y edificios apagados con paralaje; suelo azul con línea turquesa.

## Paleta
| Color | Hex | Uso |
|---|---|---|
| Noche | #0B1026 | cielo, fondo de página |
| Azul tormenta | #1B2A5C | degradado del cielo |
| Ciudad apagada | #141C42 | edificios |
| Asfalto | #25356E | suelo |
| Turquesa señal | #5EEAD4 | línea del suelo, antena |
| Ámbar chispa | #FFC857 | personaje, títulos, botones |
| Rojo alerta | #FF5D73 | peligro en obstáculos |
| Luna | #E8ECF8 | texto, luna, patas |

## Por qué
La oscuridad y el contraste alto hacen legibles las cajas de colisión; el ámbar destaca al jugador sobre el azul y el rojo marca lo que hay que evitar. Todo se dibuja con código (sin imágenes ni fuentes externas), así el juego funciona sin conexión y desde `file://`.
