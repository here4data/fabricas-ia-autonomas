# Fábricas de software con IA · mismo encargo, mismas reglas

Un experimento personal, contado en público: varias **fábricas autónomas de software con IA** reciben exactamente el mismo
requerimiento y se evalúan con una suite de pruebas que no pueden ver.

> ### 📦 Entrega 1 · El encargo y las reglas
>
> | # | Qué hay | Dónde |
> |---|---|---|
> | 1 | **Las 3 fábricas a probar** y su enfoque | `fabricas/` y [Las fábricas](#las-fábricas) |
> | 2 | **El requerimiento**: 2 PRD idénticos para todas | `prd/02-simulador-caos/`, `prd/03v2-mission-control/` |
> | 3 | **Las reglas de evaluación** | [`REGLAS.md`](REGLAS.md) |
> | 4 | **La huella de las pruebas**, publicada antes de los resultados | [`SELLOS.md`](SELLOS.md) |
>
> Los productos y los resultados se publican en las próximas entregas: ver [Calendario](#calendario).

## Propósito

**¿Se puede confiar en un agente de IA para construir un producto completo a partir de una especificación, sin que nadie
revise el código línea por línea?**

Para responderlo con evidencia, y no con demos, se mide lo mismo en todas las fábricas:

1. **Qué funciona:** ¿el producto pasa una prueba que la fábrica no puede ver ni tocar?
2. **Qué falla:** ¿dónde se rompe, cuántos reintentos necesita y por qué?
3. **Cuánto cuesta:** tiempo, tokens y costo de referencia.
4. **Cuánta intervención humana necesita.**

## Las fábricas

| Fábrica | Enfoque | En una línea |
|---|---|---|
| **Dark Factory** | Agente mínimo en bucle | Una sola sesión autónoma que construye y se corrige contra un objetivo |
| **Spec Kit** | Guiado por especificación | Primero especificación, plan y tareas; después el código |
| **BMAD** | Equipo ágil de agentes | Agentes con roles que planifican historias, las implementan y las revisan |

**Motor:** las tres corren con **Claude Sonnet 5.5, ejecutado desde GitHub Copilot CLI** con suscripción de usuario (sin API
keys). Cada una trabaja en un carril aislado, con el mismo PRD y el mismo tiempo máximo.

## El requerimiento

| PRD | Qué hay que construir |
|---|---|
| [`02-simulador-caos`](prd/02-simulador-caos/) | Un simulador de partículas en canvas con controles, determinismo por semilla y tarjeta para compartir |
| [`03v2-mission-control`](prd/03v2-mission-control/) | Un visor que reproduce, paso a paso, cómo trabajaron fábricas reales (sus datos vienen en el PRD) |

Cada PRD trae su contrato de pruebas (`ACEPTACION.md`): qué se observa y con qué criterio se acepta.

## Cómo se evalúa

Resumen de [`REGLAS.md`](REGLAS.md):

- **Suite independiente y sellada.** Antes de correr cualquier fábrica, la suite debe pasar con una implementación de
  referencia, fallar con un producto vacío y detectar cada versión saboteada a propósito (mutante). Si no detecta un
  sabotaje, no se usa.
- **La fábrica no ve la suite.** Solo recibe el PRD y, si falla, el mensaje exacto del criterio que falló.
- **Aceptación:** verde dos veces seguidas sobre el mismo código, más una revisión visual que solo rechaza lo que el PRD exige.
- **Se mide todo:** minutos activos, tokens, costo de referencia, reintentos, reparaciones e intervenciones humanas.

## Calendario

| Entrega | Fecha | Qué agrega |
|---|---|---|
| 1 · El encargo y las reglas | disponible | Las 3 fábricas, los 2 PRD, las reglas y los sellos de las pruebas |
| 2 · Resultados | jueves 10 de diciembre | Las 8 fábricas en los 2 encargos, el runner con libertad creativa y las suites reveladas |
| 3 · Prueba final | jueves 17 de diciembre | Tres juegos retro en un solo HTML con 4 configuraciones de fábrica y modelo, bitácora y lecciones |

## Límites

- **n chico:** una corrida por fábrica y producto; son indicios, no estadística.
- **Costos de referencia:** los que informa cada cliente (créditos de Copilot y `total_cost_usd` de Claude Code), no facturas.
- **Revisión visual:** la hace un agente de IA con un criterio explícito: solo se rechaza lo que exige el PRD.
- **Qué hicieron las personas:** el autor dirigió el programa y entregó los primeros PRD; los siguientes, el orquestador y las
  suites los escribió Claude bajo su dirección. Nadie escribió código de producto.

## Licencia

MIT. Ver `LICENSE`.
