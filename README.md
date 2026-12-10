# Fábricas de software con IA · mismo encargo, mismas reglas

Un experimento personal, contado en público: varias **fábricas autónomas de software con IA** reciben exactamente el mismo
requerimiento y se evalúan con una suite de pruebas que no pueden ver.

> ### 📦 Entrega 2 · Las 8 fábricas y el runner con libertad creativa
>
> - **Resultados de los 2 encargos** con las 8 fábricas, jugables en la **[galería](https://here4data.github.io/fabricas-ia-autonomas/)**.
> - **Un producto nuevo:** el runner *Sin Conexión*, con libertad creativa, en 13 versiones (8 fábricas con Claude Sonnet,
>   2 con GPT y 3 con tema fijo de OpenAI y Google).
> - **Las suites reveladas** (`evaluador/`): su huella coincide con la publicada en `SELLOS.md` en la entrega 1.
> - **Réplicas paso a paso** de cada construcción (`evidencia/<prd>/replays/`).

## Propósito

**¿Se puede confiar en un agente de IA para construir un producto completo a partir de una especificación, sin que nadie
revise el código línea por línea?**

Para responderlo con evidencia, y no con demos, se mide lo mismo en todas las fábricas:

1. **Qué funciona:** ¿el producto pasa una prueba que la fábrica no puede ver ni tocar?
2. **Qué falla:** ¿dónde se rompe, cuántos reintentos necesita y por qué?
3. **Cuánto cuesta:** tiempo, tokens y costo de referencia.
4. **Cuánta intervención humana necesita.**

## Las fábricas

| Enfoque | Fábricas |
|---|---|
| Agente mínimo en bucle | Dark Factory, Ralph, OpenHands, mini-SWE-agent |
| Guiado por especificación | Spec Kit, OpenSpec, cc-sdd |
| Equipo ágil de agentes | BMAD |

**Motor:** Dark Factory, Spec Kit y BMAD corren desde GitHub Copilot CLI; OpenSpec, cc-sdd, Ralph, OpenHands y mini-SWE-agent
desde Claude Code. El modelo base es Claude Sonnet 5.5; las variantes del runner usan GPT-6.2 y Gemini 4. Todo con
suscripciones de usuario, sin API keys.

## El requerimiento

| PRD | Qué hay que construir |
|---|---|
| [`02-simulador-caos`](prd/02-simulador-caos/) | Un simulador de partículas en canvas con controles, determinismo por semilla y tarjeta para compartir |
| [`03v2-mission-control`](prd/03v2-mission-control/) | Un visor que reproduce, paso a paso, cómo trabajaron fábricas reales (sus datos vienen en el PRD) |
| [`04-sin-conexion`](prd/04-sin-conexion/) | Un runner sin conexión: personaje, tema y colores **a elección de la fábrica** |

Cada PRD trae su contrato de pruebas (`ACEPTACION.md`): qué se observa y con qué criterio se acepta.

## Cómo se evalúa

Resumen de [`REGLAS.md`](REGLAS.md):

- **Suite independiente y sellada.** Antes de correr cualquier fábrica, la suite debe pasar con una implementación de
  referencia, fallar con un producto vacío y detectar cada versión saboteada a propósito (mutante). Si no detecta un
  sabotaje, no se usa.
- **La fábrica no ve la suite.** Solo recibe el PRD y, si falla, el mensaje exacto del criterio que falló.
- **Aceptación:** verde dos veces seguidas sobre el mismo código, más una revisión visual que solo rechaza lo que el PRD exige.
- **Se mide todo:** minutos activos, tokens, costo de referencia, reintentos, reparaciones e intervenciones humanas.

## Resultados: los 2 encargos con las 8 fábricas

| PRD | Aceptadas | Verdes al 1.er intento | Reparaciones |
|---|---|---|---|
| 02 Simulador de Caos | 8/8 | 8/8 | 4 |
| 03v2 Mission Control | 8/8 | 5/8 | 3 |

- **Las tres fábricas de la entrega 1:** Dark Factory y Spec Kit pasaron ambos encargos al primer intento. BMAD también llegó,
  pero en el visor necesitó un segundo intento y fue la más cara: 7,6 M tokens frente a 0,5 M de Dark Factory.
- Detalle por fábrica: `evidencia/<prd>/INFORME-EJECUTIVO.md` y la [galería](https://here4data.github.io/fabricas-ia-autonomas/).

## El runner con libertad creativa

El PRD 04 dejó libres el personaje, el tema y los colores.

- **Las 8 fábricas con Claude Sonnet** eligieron una noche sin señal; 7 de 8 hicieron un personaje amarillo y tres lo
  llamaron "Chispa". Procesos muy distintos, el mismo modelo debajo: la estética la decidió el modelo.
- **Dos fábricas con GPT-6.2 Sol** (Dark Factory y Spec Kit) hicieron un robot farero junto al mar: se parecían entre sí, no a
  sus versiones con Sonnet.
- **Tres versiones con tema fijo** ("invernadero de día"), Spec Kit con arquitecto y constructor de dos casas: Google
  (Gemini 4 Carbon → Hydrogen, y → Neon con el mismo diseño) y OpenAI (GPT-6.2 Astra → Sol). Con el mismo tema, cada casa le
  dio su acabado: el mismo diseño de Google salió más simple con Hydrogen y más trabajado con Neon; OpenAI hizo la versión más
  editorial. Detalle en `evidencia/INFORME-FASE-F-CASAS.md`.

Las 13 versiones se juegan en la [galería](https://here4data.github.io/fabricas-ia-autonomas/).

## Calendario

| Entrega | Fecha | Qué agrega |
|---|---|---|
| 1 · El encargo y las reglas | disponible | Las 3 fábricas, los 2 PRD, las reglas y los sellos de las pruebas |
| 2 · Resultados | disponible | Las 8 fábricas en los 2 encargos, el runner con libertad creativa y las suites reveladas |
| 3 · Prueba final | jueves 17 de diciembre | Tres juegos retro en un solo HTML con 4 configuraciones de fábrica y modelo, bitácora y lecciones |

## Límites

- **n chico:** una corrida por fábrica y producto; son indicios, no estadística.
- **Costos de referencia:** los que informa cada cliente (créditos de Copilot y `total_cost_usd` de Claude Code), no facturas.
- **Revisión visual:** la hace un agente de IA con un criterio explícito: solo se rechaza lo que exige el PRD.
- **Qué hicieron las personas:** el autor dirigió el programa y entregó los primeros PRD; los siguientes, el orquestador y las
  suites los escribió Claude bajo su dirección. Nadie escribió código de producto.

## Licencia

MIT. Ver `LICENSE`.
