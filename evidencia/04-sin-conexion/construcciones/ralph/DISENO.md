# Diseño — Sin Conexión

**Concepto:** un enchufe con patas corre de noche por un mundo sin señal, buscando una toma de corriente antes de que la interferencia lo alcance.

## Personaje y obstáculos
- **Enchufe (jugador):** cuerpo redondeado amarillo con dos clavijas arriba, un ojo y dos patas que alternan al correr. Al agacharse se aplana. Se dibuja 2 u más pequeño que su caja de colisión por lado.
- **Bloques de ruido (suelo):** columnas rojo coral con bandas oscuras, en tres tamaños.
- **Estática (aire):** una nube de barras verde menta que tiembla; vuela a media altura, así que se esquiva agachándose.

## Paleta
| Uso | Color |
|---|---|
| Cielo nocturno | `#0B1020` |
| Cielo cercano al horizonte | `#1B2A55` |
| Estrellas y texto secundario | `#8FA3D9` |
| Suelo | `#1E2A4A` |
| Línea del suelo | `#4C64A8` |
| Enchufe y récord | `#FFD23F` |
| Sombra del enchufe | `#C9A100` |
| Bloques de ruido | `#FF4D6D` |
| Estática | `#7AE7C7` |
| Texto principal | `#E6ECFF` |

## Por qué
Un fondo oscuro y frío transmite el aislamiento de estar desconectado; el amarillo cálido del enchufe destaca como lo único vivo. El rojo avisa peligro en el suelo y el verde menta distingue de un vistazo el obstáculo aéreo. Todo se dibuja con código en el canvas: sin imágenes ni fuentes externas, así funciona sin red.
