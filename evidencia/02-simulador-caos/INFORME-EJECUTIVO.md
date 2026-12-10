# PRD 02 · Simulador de Caos: Datos vs. IA · informe ejecutivo

**Ocho fábricas autónomas de IA construyeron el mismo simulador de partículas y las ocho lo entregaron funcionando.
Ninguna falló una prueba automática.** Fue el 2 de diciembre de 2026, sin API keys, con la suscripción del usuario.

## Cifras

| | |
|---|---|
| Fábricas aceptadas | **8 / 8** (9/9 criterios sellados, dos veces seguidas, y revisión visual) |
| Verdes en el primer candidato | **8 / 8** |
| Fallos de la suite automática | **0** (en el PRD 01 hubo 4 falsas negativas) |
| Reparaciones | 4, todas por revisión visual (una etiqueta cortada o abreviada en el canvas) |
| Código escrito por el operador | **0 líneas** |
| Construcción | **2,7 – 10,4 min** (mediana 4,3) |
| Costo por producto | **USD 0,27 – 1,05** (total USD 3,86 en siete fábricas; BMAD no informa precio) |
| Tiempo total de la fase | unos 55 min de reloj para las 8 |
| Jugable sin servidor | 8 HTML únicos de unos 161 KB, verificados desde disco |

## Ranking de esta fase

1. **OpenSpec, Spec Kit, mini-SWE-agent y cc-sdd.** Cerraron sin ninguna reparación. Spec Kit fue la más rápida
   (3,8 min) y mini-SWE-agent la más austera (0,1 M tokens).
2. **Dark Factory, Ralph y OpenHands.** Necesitaron una reparación visual de menos de 1 minuto. Dark fue la más barata
   del lote (USD 0,27).
3. **BMAD.** Necesitó una reparación visual de 4 min y fue la que más tokens usó (3,7 M). Su primer intento de
   reparación lo arruinó el orquestador, no la fábrica.

## Lo que aprendimos

- **Auditar la suite antes de lanzar fue lo que más rindió.** Revisar cada prueba contra el PRD eliminó 11 posibles
  falsas negativas, y el resultado fue cero rechazos injustos en la corrida.
- **Lo que la suite no mide, lo encuentra la revisión humana.** Cuatro de ocho fábricas dejaron una etiqueta cortada en
  el canvas; todas lo corrigieron con un solo mensaje.
- **El riesgo se movió al orquestador.** Dos defectos en caminos de reparación que el PRD 01 no había ejercitado. Se
  detectaron, se revirtieron y se corrigieron sin costo para las fábricas.

## Siguiente paso

PRD 03 (Mission Control): la suite ya está sellada y las 16 telemetrías reales de las fases 1 y 2 están cargadas como
datos del producto.
