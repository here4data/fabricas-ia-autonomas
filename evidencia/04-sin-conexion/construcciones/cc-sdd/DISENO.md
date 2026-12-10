# DISENO — Sin Conexión

**Concepto:** una ciudad en apagón nocturno por la que corre Cablín, un robot de cable suelto que busca señal y
esquiva el ruido que lo rodea.

## Personaje y obstáculos
- **Cablín:** robot rechoncho y amarillo con un ojo cuadrado oscuro y una antena rematada por un enchufe turquesa
  que no encuentra toma. Al agacharse se aplana. Se dibuja siempre dentro de su caja de colisión (44 × 60 u, o 44 × 30 u).
- **Cajas de cableado (suelo):** bloques rojizos con ranuras horizontales, en tres tamaños (26, 43 y 60 u de ancho).
- **Nubes de ruido (aire):** nubes turquesa de estática que flotan a media altura; se pasa por debajo agachado.
- **Fondo:** siluetas de edificios apagados con parallax lento y un suelo azul con marcas que se desplazan.

## Paleta
| Color | Hex | Uso |
|---|---|---|
| Noche | `#0B1026` | cielo y texto sobre botones |
| Cielo alto | `#161E45` | degradado superior |
| Ciudad | `#1B2A4A` | edificios apagados |
| Suelo | `#243B63` | pista |
| Línea de suelo | `#4F6D9F` | borde y marcas de pista |
| Ámbar Cablín | `#FFC857` | personaje y botones |
| Cable rojo | `#FF5D73` | obstáculos de suelo |
| Estática turquesa | `#7CE0D3` | obstáculos de aire, enchufe y frase |
| Hueso | `#F4F1DE` | textos |

## Por qué
Un fondo frío y oscuro evoca estar sin red y deja que el ámbar del personaje destaque al instante. El rojo marca
lo que se esquiva saltando y el turquesa lo que se esquiva agachándose, así el jugador distingue el tipo de
obstáculo por color antes de leer su forma. Todo se dibuja con código (sin imágenes ni fuentes externas) y es original:
no hay dinosaurios, cactus ni pterodáctilos.
