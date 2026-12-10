# PRD 04 · Sin Conexión (runner) · informe ejecutivo

**10 de 10 construcciones aceptadas al primer intento: 0 fallos de suite, 0 reparaciones y 0 rechazos visuales.** Fue el 3 de
diciembre de 2026, en 41 minutos de reloj, sin API keys. Ocho fábricas usaron Claude Sonnet 5.5, y dos (Dark y Spec Kit)
se repitieron con gpt-6.2-sol para separar el efecto de la fábrica del efecto del modelo.

## Cifras

| | PRD 04 | PRD 03 v2 |
|---|---|---|
| Aceptadas | **10 / 10** | 8 / 8 |
| Verdes en el primer candidato | **10 / 10** | 5 / 8 |
| Reparaciones | **0** | 3 |
| Rechazos visuales | 0 | 0 |
| Mediana de construcción | 6,2 min | 6,2 min |
| Costo (con precio) | USD 6,31 (9 rutas) | USD 5,46 (7 rutas) |

## El hallazgo: el modelo decide la estética y la fábrica decide el proceso

- Las 8 rutas con Sonnet, de 8 fábricas distintas, hicieron casi el mismo juego: noche urbana de apagón y personaje amarillo
  (7/8), con el mismo azul de cielo en 6/8. "Chispa" aparece 3 veces y el enchufe con patas otras 3.
- Las 2 rutas con GPT, de fábricas distintas, coincidieron entre sí: mar, faro, robot farero y página editorial.
- La fábrica sí cambia el cómo: etapas, revisiones y tokens. BMAD usó 3,3 M tokens; mini-SWE y Dark, entre 0,3 y 0,6 M.
- GPT tardó el doble (7,5 frente a 4 min), costó algo menos y dio la misma calidad medida.

Con dos rutas por celda es un indicio fuerte, no una prueba. Para confirmarlo basta una tercera fábrica con GPT.

## Qué produjo el 10/10

Un PRD con el motor del juego especificado al detalle (azar con semilla, física y aparición de obstáculos), con un
ejemplo numérico comprobado. Además, la suite se auditó y se selló antes de lanzar, y el responsivo se midió automáticamente.

## Lo que aún falla

- Si se pide libertad visual con un solo modelo, no se obtiene diversidad.
- Las variantes GPT quedaron en serie al final y alargaron la fase 18 min.
