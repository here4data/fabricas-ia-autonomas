**1. Recomendación.** Harness² completo no parece la mejor inversión para esta fábrica: su ciclo multiplica corridas caras y el PRD 06 ya mostró que el evaluador puede inducir reparaciones equivocadas. Tomaría de Harness² los diffs auditables, evidencia de trayectorias, aislamiento, `KEEP_BASE` y `NO_ENTRY`; combinaría eso con:

- **Evaluador primero:** corregir y probar los tres defectos, volver a evaluar los artefactos guardados y auditar también los mensajes de reparación. Referencia, build vacío y 12 mutantes son controles útiles, no prueba de cobertura ni de ausencia de falsos positivos.
- **Ablación dirigida por bitácora + A/B con réplicas:** elegir una intervención asociada a un fallo recurrente y contrastarla contra la base. Da una atribución más clara por hora.
- **Currículum de PRD:** explorar en tareas variadas y reservar PRD no usados para selección o promoción. Repetir solo el 06 enseña sobre ese PRD.
- **DSPy/OPRO/TextGrad:** candidatos para después, con un conjunto de entrenamiento y una métrica fiable; su búsqueda iterativa consumiría rápidamente esta cola y aumentaría el sobreajuste. [OPRO](https://proceedings.iclr.cc/paper_files/paper/2024/file/3339f19c5fcee3ad74502947a32be9e6-Paper-Conference.pdf#page=1), [TextGrad](https://arxiv.org/abs/2406.07496).
- **Reflexion:** útil para generar hipótesis a partir de fallos, no para demostrar que una lección funciona; validarla mediante contraste. [Artículo original](https://papers.neurips.cc/paper_files/paper/2023/hash/1b44b878bb782e6954cd888628510e90-Abstract-Conference.html).

**2. Cinco problemas graves y correcciones.**

1. **Diseño y evaluador:** las bases históricas sufrieron una suite defectuosa; pasarles la suite corregida no deshace las reparaciones inducidas. Reconstruir las bases desde cero con evaluador congelado; usar las anteriores solo como diagnóstico.
2. **n=1 y selección múltiple:** elegir entre cuatro candidatos ruidosos favorece al ganador por azar; dos verdes de aceptación no son dos corridas independientes. Reducir a un candidato predefinido, replicar base y candidato, y reservar la promoción para pruebas posteriores.
3. **Edición confundida con configuración/modelo:** diferencias entre Spec y Dark no identifican un efecto del modelo; arquitectura, herramientas y prompts también cambian. Comparar base/candidato *dentro* de cada configuración, fijando versión, presupuesto y entorno; no atribuir diferencias a GPT o Gemini sin un factorial que cambie solo el modelo.
4. **Fuga:** nombres de pruebas, mensajes literales y trazas de reparación pueden revelar casos sellados, incluso sin código. Entregar a editores solo categorías de AC amplias y redactadas; filtrar logs, restringir acceso y red a nivel de sistema, y reservar pruebas y PRD nunca consultados para evaluación final.
5. **Costo:** ocho pruebas más cuatro finales, ablación y réplicas no caben con seguridad en 10 h; 30 min por corrida es una suposición, no una garantía. Presupuestar tiempos observados, fijar límite de cola y cancelar etapas opcionales cuando se agote la reserva.

**3. Preguntas del §7.**

- **¿Repetir base y final?** Sí, pero dentro de un A/B predefinido: dos corridas independientes por variante y configuración como piloto, no como prueba concluyente.
- **¿Puede empeorar Gemini?** Sí. Medirlo antes de una adopción global; si no cabe en esta ventana, limitar el alcance y declarar que Gemini queda sin validar.
- **¿Nombres de pruebas o AC?** Solo categorías de AC suficientemente generales, sin nombres ni detalles que reconstruyan casos. El reparador puede recibir el mínimo mensaje accionable autorizado; eso también consume información de la suite y exige reservar otra evaluación.
- **¿~16 corridas adicionales?** No con un compromiso creíble de 10 h y duraciones de 25–120 min. Reducir alcance y ejecutar con un presupuesto y parada explícitos.

**4. Ciclo revisado para 10 h.**

- **Antes de gastar cola:** corregir/congelar el evaluador, verificar los tres casos y sus mensajes, y reevaluar artefactos existentes sin contarlos como bases nuevas. Elegir **una sola edición** a partir de la bitácora; el control sin esa edición es su ablación. Sin compositor ni mezcla de cambios.
- **Plan objetivo: 8 corridas nuevas:** en Spec-GPT y Dark-GPT, dos bases y dos candidatas por configuración. Orden aleatorizado e intercalado por configuración; registrar semilla si la CLI la admite, aunque no garantice reproducibilidad. Mismo PRD, suite, límites y protocolo de reparación.
- **Control de tiempo:** estimación optimista: 8 × 30 min = 4 h; peor caso: 16 h. Reservar tiempo para análisis y revisión visual; antes de lanzar cada corrida, comprobar el tiempo restante. Si no cabe la siguiente, terminar el bloque equilibrado posible y declarar el piloto incompleto. El trabajo de editores y la revisión también cuentan en las 10 h.
- **Regla preregistrada:** avanzar como *candidato provisional* solo si mejora la tasa de aceptación en **al menos 2 de 4 corridas agregadas** —50 puntos porcentuales—, sin deterioro observado en ninguna de las dos configuraciones, y sin regresión visual o de seguridad. En cualquier otro caso: `KEEP_BASE`. Este umbral es operativo y exigente, no significación estadística; incluso superarlo no autoriza promoción global.
- **Promoción posterior:** congelar el candidato y probarlo contra la base en PRD retenidos y en Gemini, con réplicas y criterio fijado antes de ver resultados. Si el presupuesto acaba antes, conservar `KEEP_BASE`.

**5. Antes/después defendible en público.** Publicar protocolo y cambios exactos, versiones de modelos/CLI y evaluador, PRD y criterios de selección, orden, límites, tiempos de cola y activos, costos observables y datos por corrida: primera entrega verde, reparaciones, aceptación final y revisión visual ciega con rúbrica. Informar fallos del evaluador, exclusiones y corridas incompletas con sus denominadores; distinguir fallos de producto de fallos de medición. Mostrar diferencias e intervalos de incertidumbre cuando haya muestra suficiente, además de resultados por configuración y PRD. Describir los resultados del PRD 06 como **exploratorios**, sin extrapolar una mejora general a toda la fábrica.