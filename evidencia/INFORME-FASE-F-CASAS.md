# Fase F · Misma fábrica, mismo problema, tres casas de modelos · informe

**Pregunta:** con la misma fábrica (Spec Kit vía Copilot CLI), el mismo PRD y el mismo tema visual, ¿cómo cambian la
arquitectura, la técnica, el costo y el tiempo según la casa del modelo?
**Fecha:** 4 de diciembre de 2026, de 09:18 a 12:15. Sin API keys.
**PRD:** 04 Sin Conexión (runner), 05a Cuatro en Común (puzzle diario) y 05b Escalera de Ideas (fusión con física).

## Configuraciones

| Casa | Arquitecto (spec, plan, tasks) | Constructor (implementa y repara) | Notas |
|---|---|---|---|
| OpenAI | `gpt-6.2-astra` | `gpt-6.2-sol` | Tema fijo `TEMA.md` (invernadero de día) |
| Google | `gemini-4-carbon` | `gemini-4-neon` | El constructor pasó de Hydrogen a Neon según la tabla de modelos del usuario. `gemini-4-gold` no está disponible en el plan |
| Google (dato extra, solo 04) | `gemini-4-carbon` | `gemini-4-hydrogen` | El mismo diseño de Carbon que usó Neon en el 04 |
| Anthropic (base, reutilizada) | Sonnet 5.5, una sola sesión | Sonnet 5.5 | Corridas previas con tema libre: comparables en proceso, costo y tiempo, no en aspecto |

## Resultado (3 PRD por casa)

| | Anthropic | OpenAI | Google |
|---|---|---|---|
| Aceptadas | 3/3 | 3/3 | 3/3 |
| Verdes al primer candidato | 2/3 | 2/3 | **3/3** |
| Reparaciones | 1 (05b: nitidez) | 1 (04: "Nueva partida") | **0** |
| Minutos activos (suma) | **20,1** | 44,1 | 93,0 |
| — del arquitecto | — | 12,0 | 88,5 |
| — del constructor | 12,6 | 25,4 | 22,0 |
| USD de referencia | **1,65** | 3,48 | 8,93 |
| USD desperdiciado (intentos cortados) | 0 | 0 | 2,25 |
| Tokens | 2,8 M | 3,8 M | 5,2 M |
| Cortes del servidor ("Response was interrupted…") | 0 | 0 | **25** en 6 sesiones de arquitecto |
| Líneas de diseño (promedio) | 75 | 122 | **682** |
| Líneas de código (promedio) | 684 | 958 | **1.872** |

Por producto (minutos activos / USD):

| PRD | Anthropic | OpenAI | Google |
|---|---|---|---|
| 04 | 6,5 / 0,57 | 16,4 / 1,13 | 9,5 / 2,75 (diseño reutilizado: 23,6 min de Carbon aparte) |
| 05a | 4,9 / 0,34 | 13,2 / 1,07 | 34,2 / 2,54 (+19,5 min cortados) |
| 05b | 8,7 / 0,74 | 14,5 / 1,28 | 49,3 / 3,64 |

## Hallazgos

1. **Calidad: empate, con ventaja leve de Google.** Las 9 construcciones fueron aceptadas. Google no necesitó ninguna
   reparación. OpenAI y Anthropic, una cada una.
2. **Estilo de arquitectura muy distinto.** Carbon escribe diseños exhaustivos, 5,6 veces más largos que los de Astra (561 a
   810 líneas frente a 108 a 138), con matrices de trazabilidad, cálculo de contrastes y verificación de los vectores del
   PRD. Sus constructores escriben el doble de código. Astra diseña corto y deja más decisiones al constructor.
3. **El arquitecto fija la estructura; el constructor, el acabado.** Con el mismo diseño de Carbon (PRD 04), Hydrogen y
   Neon produjeron la misma página (cabecera, tarjeta de estado, sonido con botón Silenciar). Solo cambió el detalle del
   dibujo. Neon tardó más (7,4 frente a 4,5 min) con un acabado más trabajado.
4. **Velocidad y costo: Anthropic < OpenAI < Google.** Separar arquitecto y constructor duplicó el tiempo frente a una sola
   sesión Sonnet, sin mejorar la tasa de aceptación. Google costó 2,6 veces lo de OpenAI y 5,4 lo de Anthropic.
5. **La disponibilidad del proveedor fue el problema principal de Google.** Hubo 25 cortes por error de servidor, todos en
   el arquitecto: un intento invalidado (04) y uno apartado (05a). OpenAI y Anthropic no tuvieron ninguno. Es un eje
   distinto de la calidad del modelo, pero en producción cuesta tiempo real.
6. **Un tema fijo y detallado iguala lo visual.** Con TEMA.md, OpenAI y Google convergieron (gotas de riego como errores en
   el 05a; un icono botánico por nivel en lugar de números en el 05b). Las dos cumplieron la letra mínima de 12 px. La
   diferencia quedó en el proceso.
7. **El mejor resultado visual fue de OpenAI** (05b: cuaderno de cultivo, guía de crecimiento con etiquetas de jardín) y
   **el diseño más robusto, de Google** (0 fallos de suite).

## Recomendación

- **Por defecto: una sola sesión con un modelo de desarrollo fuerte** (Sonnet o Sol), con un PRD exacto. Es lo más rápido
  y barato, con la misma tasa de aceptación.
- **Arquitecto separado OpenAI (Astra → Sol)** cuando importe la calidad del producto final y el costo deba seguir bajo.
- **Arquitecto Google (Carbon)** cuando el diseño exhaustivo valga más que el tiempo, por ejemplo en especificaciones
  críticas o para generar la documentación de diseño. Hay que dar margen de tiempo (≥ 40 min) y reintentos.

## Cambios al orquestador que dejó esta fase

- Workflow Spec Kit en dos pasos (architecture e implement), con modelo propio por paso (`comun.ARQUITECTO`).
- Si el arquitecto falla, no se evalúa: se aparta el intento, se reintenta con una nota de REANUDACIÓN y a la 3.ª falla se pausa.
- El arquitecto escribe un artefacto por llamada y amplía por partes los largos. Límite de 40 min.
- `reusar_arquitectura` en `fabrica.json`: el mismo diseño con otro constructor.
- `cola.py --turnos-copilot N`, para correr las casas en paralelo.
- `historial_valido` excluye los intentos del arquitecto apartados, que la analítica cuenta como desperdicio.
- Detalle por sesión, costo y desperdicio en `pilotos/ANALITICA-FABRICAS.xlsx`, hojas "Casas (fase F)" y "Sesiones".
