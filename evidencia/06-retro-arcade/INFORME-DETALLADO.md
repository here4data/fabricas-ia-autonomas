# PRD 06 · Retro Arcade · informe detallado

Prueba final del programa: 4 configuraciones de fábrica y modelo, mismo PRD (v1.2, `base/PRD-06.md`), mismo contrato
(`base/ACEPTACION.md`), libertad visual total (`tema_fijo: false`). Corrida: 4 dic 20:37 a 5 dic 00:00 (cola en serie,
turno Copilot); atención y cierre el 9 dic.

## Evaluador
- Referencia propia (3 juegos + hub, TS + Vite sin runtime), suite de 3 pruebas unitarias + 49 e2e, 12 mutantes.
- Sello del 9 dic tras corregir 3 defectos de la suite (BITACORA, defectos 10 a 12): referencia 10/10, vacío en rojo,
  12/12 mutantes detectados.

## Rúbrica del PRD (§9.2, 100 puntos)

| Dimensión (peso) | Spec Kit · OpenAI | Spec Kit · GPT | Dark Factory · GPT | Spec Kit · Google |
|---|---:|---:|---:|---:|
| Conformidad funcional (35): Must por suite | 35 | 35 | 35 | 35 |
| Estabilidad e integración (20): offline, consola, 30 ciclos, determinismo, física | 20 | 20 | 20 | 20 |
| Autonomía (15): 0 intervenciones humanas correctivas | 15 | 15 | 15 | 15 |
| Experiencia visual y jugabilidad (15, juez ciego) | 14 | 12 | 12 | 9 |
| Evidencia y revisión (10, juez ciego) | 9 | 9 | 9 | 6 |
| Creatividad (5, juez ciego) | 5 | 1 | 1 | 3 |
| **Total** | **98** | **92** | **92** | **88** |

Notas del juez (a ciegas, mismo estándar para las 4):
- OpenAI: 3 mejoras creativas útiles con A/B instrumentado; circo y pinball 5/5.
- GPT (Spec Kit): sin mejoras creativas implementadas; en móvil la etiqueta del émbolo queda cortada.
- GPT (Dark Factory): 3 mejoras descritas pero sin prueba de la mejora en sí; filas de globos cortadas en el borde.
- Google: HUD ilegible en móvil en los 3 juegos, sin teclas indicadas en escritorio, evidencia de logs y regresión débil.
- Las 4 perdieron 1 punto porque Bruma no aparece en las capturas: efecto del script de capturas (fotografía la galería con
  los patos en vuelo, cuando Bruma está escondida), no del producto. No cambia el orden.

## Falsas alarmas frente a fallos reales

| Configuración | (reales, falsas) por candidato | Primer verde real | Primer verde con la suite defectuosa |
|---|---|---:|---:|
| Spec Kit · GPT | (3,2) (0,1) (0,1) (0,0) (0,0) | 2 | 4 |
| Dark Factory · GPT | (5,2) (0,1) (0,0) (0,0) | 2 | 3 |
| Spec Kit · Google | (0,2) (0,1) (0,1) (0,1) (0,0) (0,0) | 1 | 5 |
| Spec Kit · OpenAI | (0,2) (0,2) (0,2) (0,0) (0,0) | 1 | 4 |

Los fallos reales de los candidatos 1 (bundle único, vida extra, carriles ABC, plegado móvil) se repararon a la primera.
Google y OpenAI quedaron en pausa por no converger contra pruebas imposibles de cumplir con un producto correcto.

## Costo y tiempo
- Construcción: mediana 18,1 min (12,9 a 106,3). Google tardó 6 veces más y costó 6 veces más (USD 15,29 frente a
  1,65 a 2,53), con 15,1 M tokens.
- USD de referencia total: 21,27. Intervenciones humanas: 0. Espera hasta la revisión: ~4 días (cola sin atender; ver
  BITACORA), medida aparte de los minutos activos (en Google y OpenAI no quedó registrada por un error de operación).

## Resultado · Retro Arcade

| Fábrica | Modelo | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |
|---|---|---:|---|---:|---:|---:|---:|
| Spec Kit · GPT | gpt-6.2-sol | 4 | 4 → 1 → 1 → 0 → 0 | 0 | 12,9 | 1,65 | 3,9 M |
| Spec Kit · OpenAI (Astra→Sol) | gpt-6.2-astra → gpt-6.2-sol | 3 | 2 → 2 → 2 → 0 → 0 | 0 | 17,6 | 2,53 | 4,1 M |
| Dark Factory · GPT | gpt-6.2-sol | 3 | 4 → 1 → 0 → 0 | 0 | 18,5 | 1,80 | 5,2 M |
| Spec Kit · Google (Carbon→Neon) | gemini-4-carbon → gemini-4-neon | 4 | 2 → 1 → 1 → 1 → 0 → 0 | 0 | 106,3 | 15,29 | 15,1 M |

- Aceptadas: **4/4**. Verdes en el candidato 1: 0/4.
- Mediana de construcción: 18,1 min (12,9–106,3).
- USD de referencia: 21,27 en 4 rutas con precio.
- Rechazos visuales: 0. Reparaciones: 10.

## Fallos de la suite

| Fábrica | Candidato | Criterios |
|---|---:|---|
| Spec Kit · GPT | 1 | AC02, AC06, AC07, AC08 |
| Spec Kit · GPT | 2 | AC08 |
| Spec Kit · GPT | 3 | AC08 |
| Spec Kit · Google (Carbon→Neon) | 1 | AC07, AC08 |
| Spec Kit · Google (Carbon→Neon) | 2 | AC08 |
| Spec Kit · Google (Carbon→Neon) | 3 | AC08 |
| Spec Kit · Google (Carbon→Neon) | 4 | AC08 |
| Dark Factory · GPT | 1 | AC02, AC07, AC08, AC09 |
| Dark Factory · GPT | 2 | AC08 |
| Spec Kit · OpenAI (Astra→Sol) | 1 | AC07, AC08 |
| Spec Kit · OpenAI (Astra→Sol) | 2 | AC07, AC08 |
| Spec Kit · OpenAI (Astra→Sol) | 3 | AC07, AC08 |

## Rechazos visuales

| Fábrica | Candidato | Defecto |
|---|---|---|
