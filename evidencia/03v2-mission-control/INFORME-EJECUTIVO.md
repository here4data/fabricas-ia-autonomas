# PRD 03 v2 · Mission Control — Cómo trabaja cada fábrica · informe ejecutivo

**Las 8 fábricas construyeron el visor de sus propios pasos reales y las 8 quedaron aceptadas, sin ningún rechazo
visual y con 3 reparaciones (frente a 8 rechazos y 13 reparaciones en la v1).** Fue el 3 de diciembre de 2026, en
62 minutos de reloj, sin API keys.

## Cifras

| | v2 (esta fase) | v1 (PRD 03) |
|---|---|---|
| Aceptadas | **8 / 8** | 8 / 8 |
| Verdes en el primer candidato | 5 / 8 | 5 / 8 |
| Rechazos visuales | **0** | 8 |
| Reparaciones | **3** | 13 |
| Mediana de construcción | **6,2 min** | 9,4 min |
| Costo (7 fábricas con precio) | **USD 5,46** | USD 7,15 |
| Defectos de la suite | 1 (detectado y revertido) | 0 |
| Código del operador | 0 líneas | 0 líneas |

## Qué produjo la mejora

- **Escribir el plegado móvil fila por fila y medirlo automáticamente** eliminó la clase de defecto que más costó en
  la v1: ninguna fábrica falló el móvil.
- **La telemetría real** convierte el producto en un instrumento: se ve que Spec Kit escribe spec, plan y tasks antes
  de implementar, que BMAD pasa por 4 revisores y 22 verificaciones, y que mini-SWE-agent resuelve todo en 18 pasos.
- **Los 3 turnos** mantuvieron 3 fábricas en paralelo sin problemas de memoria.

## Lo que aún falla

- **Reglas de estado al cargar** (el enlace compartible): 3 fábricas reiniciaron el tiempo al aplicar la URL. Hay que
  escribirlas en el PRD con su caso contrario y un ejemplo.
- **La suite también se equivoca:** una falsa negativa (un ítem oculto en una lista desplazable contado como
  superpuesto). Se detuvo la reparación, se restauró el código y se corrigió el chequeo en minutos.

## Ranking de esta fase

1. **Dark, Spec Kit, Ralph y mini-SWE-agent:** sin reparaciones, entre 4,0 y 5,7 min.
2. **cc-sdd:** sin reparaciones, 11 min.
3. **OpenSpec y OpenHands:** una reparación del enlace cada una.
4. **BMAD:** 35 min y 7,6 M tokens; una reparación de 23 min.
