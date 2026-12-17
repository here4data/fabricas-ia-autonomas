# Mejora continua de la fábrica · método Harness² adaptado (propuesta v1)

Fuente: lectura del código de google-research/harness2 (commit 6868817; informe en `/tmp/h2notes/INFORME-HARNESS2.md`).
Se adopta el **método**, no el código (depende de Vertex/API keys y corre agentes sin sandbox).

## 1. Qué es el "harness" de la fábrica
Todo lo que rodea al modelo y que podemos cambiar sin tocar el modelo ni el PRD ni la suite:
- prompts del orquestador: `encargo`, `encargo_arquitecto`, `encargo_constructor`, `NOTA_ENTORNO`, `LECCIONES`,
  `TEMA_NOTA`/`LIBERTAD_NOTA` (`fabricas/carril.py`), y el prompt de reparación (`fabricas/retro.py`);
- conocimiento de dominio: `docs/PRD/PLANTILLA.md`, contrato `ACEPTACION.md` (solo entre PRD, nunca dentro de uno sellado);
- memoria: `fabricas/memoria-skill/reglas.md`, `BITACORA.md`;
- guardas y automatismos: hooks, scripts (`cola.py`, `sellar.py`), y la skill `<usuario>-fabrica-ia`.

## 2. Diferencia clave con Harness²
Harness² no tiene verdad de referencia y por eso decide con un LLM. **La fábrica sí la tiene: suite sellada con mutantes.**
Por lo tanto: la selección se hace con métricas objetivas de la suite; el LLM juez solo decide lo no medible (revisión
visual, alcance) y desempata, siempre a ciegas.

## 3. Ideas adoptadas (y cómo)
| Idea Harness² | Adaptación |
|---|---|
| Propose–Probe–Compose con 2k editores (k proceso "INV", k dominio "DOM") | K=2: 2 candidatos INV + 2 DOM editan el harness mirando trayectorias de la base (logs, réplicas, fallos de suite *por nombre de criterio*, nunca el código de la suite ni los mutantes) |
| Escala de costo: skill > script > subagente > hook > texto siempre en contexto; "si agregas texto siempre presente, recorta otro" | Tope duro de caracteres del encargo (medido hoy) que rechaza la propuesta si lo excede; preferir script/hook (p. ej. reglas de `reglas.md` que son comprobables pasan a código) |
| Validación previa del candidato | El editor entrega un diff; se valida antes de gastar una corrida: compila, `test_carril.py` verde, tope de texto, no toca suite/PRD; un reintento con el error literal; si falla, hereda la base |
| Evidencia = datos, no instrucciones | Bloque fijo en prompts de editor, compositor, reflector, revisor visual y reparador |
| Reglas de evidencia (divergencia entre réplicas; 1 de k es ruido; acuerdo no es prueba independiente) | En el prompt del compositor y del reflector |
| KEEP_BASE | Real: la base entra al grupo de selección; un candidato solo se adopta si supera a la base en la métrica objetiva |
| Selector anónimo con IDs barajados | Juez visual a ciegas: capturas de base y candidatos mezcladas, sin nombre de fábrica ni modelo |
| Reflector con veredictos helped/hurt/no effect/confounded y NO_ENTRY | Cada edición recibe veredicto; solo `helped` no confundido entra a la memoria; si agregas una lección, poda otra |
| Lecciones INV vs DOM | INV → orquestador/hook/script; DOM → PLANTILLA o harness por tipo de PRD (juego con física, interfaz, backend) |
| Contabilidad autoverificada | `medicion.py` compara corridas esperadas vs hechas y marca corridas a medias; costo de todas las corridas (incluidas las de prueba) |

## 4. No se copia
- Decidir por LLM cuando hay suite; selector que excluye la base; una sola corrida por finalista; fusión sin ablación;
  biblioteca que crece sin poda; agentes sin sandbox ni bloqueo real de la suite (la suite ya vive fuera del carril).

## 5. Métrica objetiva (lexicográfica)
1. Aceptada (suite completa + visual). 2. Menos reparaciones / primer candidato verde. 3. Menos fallos acumulados en la
curva de candidatos. 4. Minutos activos. 5. Tokens y USD. Desempate: rúbrica §9.2 y juez visual a ciegas.

## 6. Ciclo concreto sobre el PRD 06 (K=2), acotado a ~10 h de cola
- **Base:** las 4 corridas ya hechas (spec-gpt, spec-google-neon, dark-gpt, spec-openai) con la suite corregida.
- **Proponer:** 4 editores (2 INV, 2 DOM) → 4 harness candidatos (diffs sobre el harness común de la fábrica).
- **Probar:** cada candidato en 2 configuraciones rápidas (spec-gpt y dark-gpt, ~30 min c/u) → 8 corridas (~4 h).
- **Componer:** 1 compositor con la evidencia → harness final (o KEEP_BASE). **Ablación:** si el final combina varias
  ediciones, se prueba quitando la de mayor riesgo.
- **Medir:** harness final en las 4 configuraciones (~3,5 h; neon es la lenta) y comparación contra la base con la métrica
  del §5 + juez visual a ciegas.
- **Reflector:** veredictos por edición, lecciones podadas a la memoria; publicación del antes/después.

## 7. Riesgos y preguntas abiertas
- n=1 por celda: una mejora puede ser ruido. ¿Repetir la base y el final una vez más (2 corridas) en las configs rápidas?
- Las 4 configs comparten harness: ¿una mejora para GPT puede empeorar Gemini? (por eso se mide el final en las 4).
- ¿Los editores deben ver los fallos de suite por nombre de prueba (fuga de evaluación) o solo por criterio AC?
- Costo: ~16 corridas adicionales en Copilot.


---

# Versión 2 (tras 2 rondas de revisión con Codex, 9 dic) · diseño adoptado

Revisiones completas en `REVISION-CODEX-1.md` y `REVISION-CODEX-2.md`. Cambios respecto de la v1:

1. **Evaluador primero.** La suite se corrige y se congela antes de generar candidatos (defectos 10–12 ya corregidos;
   sello completo en curso). Los productos históricos se reevalúan solo como diagnóstico: **no son base**, porque sus
   trayectorias y reparaciones las torció la suite defectuosa.
2. **Editores con categorías AC amplias**, nunca nombres de pruebas, mensajes literales ni trazas de reparación (fuga de la
   suite). El reparador sigue recibiendo el mensaje mínimo accionable.
3. **Métrica primaria continua (la aceptación tiene techo: 65/65).** Costo de llegar al primer verde:
   `C = N + R + F + M/30 + D/10` (N candidatos probados, R reparaciones, F fallos acumulados de la suite en la curva,
   M minutos activos, D USD). Pesos congelados antes de la criba; se registran también tokens y cada componente. Una
   trayectoria que no llega a verde dentro del límite no puede ganar.
4. **Criba (Harness² proponer–probar):** 4 candidatos (2 INV, 2 DOM), una corrida cada uno en spec-gpt, contra **1 base
   nueva** en spec-gpt. Componer: si superan la base al menos un INV y un DOM, se compone el mejor de cada tipo con regla
   fija; si solo uno, ese; si ninguno, `KEEP_BASE`. El finalista se congela.
5. **Confirmación A/B:** en spec-gpt y dark-gpt por separado, **2 bases nuevas + 2 finalista**, orden aleatorizado e
   intercalado, mismos límites. La base de la criba **no se reutiliza** (influyó en la selección).
6. **Regla de adopción preregistrada:** el finalista reduce `C` medio **≥ 20 %** frente a la base (promedio de las mejoras
   relativas de las 2 configs), no empeora `C` en ninguna config, todas las corridas llegan a verde, rúbrica §9.2 media
   no cae más de 5 puntos en ninguna config, sin regresión visual ni de seguridad (juez visual a ciegas). Si no:
   `KEEP_BASE`. Es un criterio operativo con 2 réplicas, no una prueba estadística.
7. **Presupuesto:** 13 corridas (5 criba + 8 confirmación) más editores, composición y revisión; límite por corrida y
   reserva fijados antes de empezar; tras cada etapa se estima con tiempos observados si cabe el bloque siguiente. Si no
   cabe: parar, publicar lo obtenido y `KEEP_BASE`. Se informa también el costo de búsqueda y composición.
8. **Alcance honesto:** Gemini (spec-google-neon) y spec-openai **quedan sin validar** en este piloto; la promoción global
   exige probar después el finalista congelado en esas configs y en PRD retenidos.
9. **Descripción pública:** "Pusimos a prueba el ciclo Harness² de proponer, probar y componer ediciones INV y DOM:
   cribamos cuatro propuestas y contrastamos el finalista congelado con bases nuevas en dos configuraciones. Resultados
   exploratorios para este PRD y estas configuraciones." Con protocolo, trayectorias, costos y exclusiones.
