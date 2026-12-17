# Programa de fábricas autónomas de IA · informe de mejora continua (PRD 01 a 05 + fase F)

**65 construcciones, 65 aceptadas** (58 en las fases 1–D y 7 en la fase F, de casas de modelos). Ocho fábricas (Dark, Spec Kit, BMAD, OpenSpec, cc-sdd, Ralph, OpenHands y
mini-SWE-agent) construyeron 7 productos entre el 2 y el 3 de diciembre de 2026. En el PRD 04 se sumaron 2 variantes con
otro modelo. Nunca se usaron API keys: Claude y Copilot corrieron con el login del usuario. Cada producto tiene su informe
detallado y su informe ejecutivo en `pilotos/<prd>/`. Los incidentes con su causa están en `fabricas/BITACORA.md`.

## 1. Evolución por fase

| Fase | Producto | Aceptadas | Verdes en 1.er candidato | Rechazos visuales | Reparaciones | Mediana constr. | USD ref.* |
|---|---|---|---|---:|---:|---:|---:|
| 1 | 01 Sobrevive al Comité (juego de cartas) | 8/8 | 6/8 | 0 | 3 | 5,7 min | 3,45 |
| 2 | 02 Simulador de Caos (canvas) | 8/8 | 8/8 | 4 | 4 | 4,3 min | 3,86 |
| 3 | 03 Mission Control (visor) | 8/8 | 5/8 | **8** | **13** | 9,4 min | 7,15 |
| B | 03 v2 Mission Control real | 8/8 | 5/8 | 0 | 3 | 6,2 min | 5,46 |
| C | 04 Sin Conexión (runner) + brazo GPT | 10/10 | **10/10** | 0 | **0** | 6,2 min | 6,31 |
| D | 05a Cuatro en Común (puzzle diario) | 8/8 | **8/8** | 1 | 1 | **3,3 min** | 4,14 |
| D | 05b Escalera de Ideas (fusión con física) | 8/8 | 5/8 | 0 | 3 | 7,1 min | 6,60 |
| F | 04 · 05a · 05b con Spec Kit y 3 casas (OpenAI Astra→Sol, Google Carbon→Neon/Hydrogen) | 7/7 | 6/7 | 0 | 1 | — | 14,6 |
| | **Total** | **65/65** | 53/65 | 13 | 28 | | **≈ 52** |

\* USD de referencia de las rutas que reportan precio. BMAD vía Copilot no lo reporta.

**Lectura:**
- El pico de costo fue el PRD 03: 8 rechazos y 13 reparaciones, todos por el plegado móvil de una barra.
- Después de aplicar sus lecciones, ninguna fase volvió a tener más de 1 rechazo visual. Las reparaciones bajaron de 13 a entre 0 y 3.
- Las fases con 8/8 o 10/10 en el primer candidato (02, 04 y 05a) tienen algo en común: el PRD fijaba el contrato exacto
  (motor, semilla, textos byte a byte) con un ejemplo verificado.

## 2. Lección → cambio aplicado → efecto medido

| Lección (fase de origen) | Cambio | Efecto |
|---|---|---|
| 7 fábricas en paralelo tumbaron WSL (fase 1) | Cola con turnos (2 y luego 3), guarda de memoria ≥ 2,5 GB y candado de suite Windows | 0 caídas desde entonces; RAM libre ≥ 3,8 GB con 3 carriles |
| La suite puede estar mal: 5 defectos atrapados al sellar en 01 | Sello obligatorio: referencia en verde, build vacío en 0, todos los mutantes detectados, más 2 auditorías independientes | 2 falsas negativas en 58 construcciones (01 y 03v2), detectadas y revertidas antes de que la fábrica reparara en vano |
| Etiquetas de canvas cortadas, 4/8 (02) | `textos_canvas_fuera()` en la plantilla de suite | 0 textos cortados en 04, 05a y 05b |
| Barra móvil mal plegada, 8/8 (03) | Plegado móvil escrito fila por fila en el PRD, más `controles_fuera()` (viewport, solapes, truncado) | 0 rechazos por plegado en 03v2, 04 y 05b |
| 2 defectos del orquestador en caminos de reparación (03) | Función pura `decidir` y 13 pruebas en seco del carril | 0 defectos de decisión en las fases B–D |
| Telemetría sintética en el visor (03) | `telemetria_v2.py`: los pasos reales de cada fábrica (`factory-replay/2`) | 03v2 reproduce 24 corridas reales; cada fase siguiente tiene sus réplicas |
| Cambiar la suite mientras se sella invalida el sello (04) | Regla de operación: suite congelada al lanzar el sello | Sellos limpios en 05a y 05b |
| Letra de 8 a 11 px en móvil, 5/8 (05a) | Plantilla §5.1: mínimo 12 px; partir por sílabas antes de achicar | Pendiente de medir en el próximo PRD |
| Expulsión por fusión, también en la referencia (05b) | Lección documentada: tope de velocidad y prueba de partida larga antes de sellar | Pendiente: PRD 05b v2 |
| BMAD verificaba con un script de otro piloto (03v2–05b) | `carril.py` usa el gate del PRD como verify de BMAD | Pendiente de medir en el próximo PRD |

## 3. ¿Fábrica o modelo? (PRD 04, con evidencia adicional en 05a y 05b)

- **El modelo fija la estética.**
  - Con Sonnet, las 8 fábricas hicieron casi el mismo runner: noche de apagón, personaje amarillo (7/8) y el mismo azul
    de cielo (6/8).
  - Con gpt-6.2-sol, Dark y Spec Kit coincidieron entre sí (mar, faro, robot farero, página editorial) y se separaron de
    sus versiones Sonnet.
  - En 05a, 7/8 hicieron la misma maqueta clara; en 05b, 7/8 el mismo frasco oscuro.
- **La fábrica fija el proceso y el costo.**
  - Para el mismo resultado aceptado, BMAD gasta entre 2,2 y 6,5 M tokens y cc-sdd entre 2,9 y 3,3 M.
  - Dark, OpenHands y mini-SWE gastan entre 0,2 y 2 M.
  - En productos chicos y bien especificados, el proceso pesado no mejoró la calidad medida.
- **Evidencia:** n=2 por celda, un indicio fuerte, no una prueba. Para confirmarlo, el siguiente paso es una tercera fábrica con GPT.

## 3 bis. Casas de modelos con la misma fábrica (fase F)

Detalle en `pilotos/INFORME-FASE-F-CASAS.md`.
- **Calidad:** empate (9/9 aceptadas); Google tuvo 0 reparaciones.
- **Arquitectura:** Carbon diseña 5,6 veces más largo que Astra, y sus constructores escriben el doble de código.
- **Velocidad y costo:** Anthropic (una sola sesión) < OpenAI < Google: 20 / 44 / 93 min y USD 1,65 / 3,48 / 8,93.
- **Disponibilidad:** 25 cortes de servidor en Google, 0 en las otras dos casas.
- **Con el mismo diseño, el constructor solo cambia el acabado.**

## 4. Ranking del programa (7 productos)

1. **mini-SWE-agent y Dark:** siempre aceptadas, entre las más rápidas y baratas. mini-SWE fue el más barato en 05b
   (0,2 M tokens).
2. **OpenSpec, Spec Kit, Ralph y OpenHands:** sólidas; reparaciones puntuales de un detalle.
3. **cc-sdd:** proceso completo (requirements → design → tasks → impl → revisión), lento y caro, con calidad igual a la de
   las demás.
4. **BMAD:** la más cara y lenta en todas las fases. Parte del sobrecosto fue culpa del orquestador (el verify heredado),
   ya corregido.

## 5. Qué sigue

1. **PRD 05b v2** con tope de velocidad tras choques y prueba de partida larga; la referencia se corrige primero.
2. **Medir las dos últimas correcciones** (letra mínima y verify de BMAD) en el próximo PRD.
3. **Brazo de modelo ampliado:** una tercera fábrica con GPT y un segundo turno Copilot, para que las variantes no queden en serie al final.
4. **Detección automática:** una letra suelta en un control, letra menor a 12 px, y piezas fuera del lienzo en juegos con física.
