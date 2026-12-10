# DISENO.md — Sin Conexión

**Concepto:** una noche en la que se cayó la red y un pequeño robot repetidor, *Ping*, corre por un páramo de torres de señal apagadas esquivando el cableado caído.

## Personaje y obstáculos
- **Ping:** robot repetidor amarillo, con una antena que parpadea en rojo y un ojo-visor. Corre con las piernas alternadas, las pliega al saltar y se compacta al agacharse. Al chocar, la antena se apaga y el ojo pierde la pupila.
- **Carrete de cable (suelo):** bloque verde con bandas oscuras; hay tres tamaños (26, 43 y 60 u de ancho).
- **Dron de señal rota (aire):** dron violeta con dos rotores y una luz roja; vuela a 38 u del suelo, así que se esquiva agachándose.
- Todo se dibuja con código dentro de las cajas de colisión de §4.4 (nunca más grande que la caja).

## Paleta
| Uso | Color |
|---|---|
| Cielo (arriba) | `#0B1020` |
| Cielo (abajo) | `#1B2347` |
| Torres lejanas | `#141C38` |
| Suelo | `#1E2A4A` |
| Cable del suelo | `#3A4A7A` |
| Ping (cuerpo) | `#FFD166` |
| Ping (sombra) | `#C99A2E` |
| Antena / luz de alerta | `#EF476F` |
| Carrete de cable | `#06D6A0` |
| Dron | `#8E7DFF` |
| Texto y luna | `#E8ECFF` / `#F4F1DE` |

## Por qué
- Un cielo azul noche casi negro transmite «sin señal» y deja que el amarillo de Ping destaque como único punto cálido.
- Verde y violeta se distinguen a simple vista de los obstáculos del suelo y del aire, y ambos contrastan con el fondo oscuro.
- El rojo se reserva para alertas (antena, luces), de modo que el choque se lee de inmediato cuando se apaga.
- Sin fuentes ni imágenes externas: tipografía del sistema y dibujo por código, para que el juego funcione sin red y desde `file://`.
