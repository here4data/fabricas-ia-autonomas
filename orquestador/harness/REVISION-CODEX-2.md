**Veredicto:** la criba seguida de confirmación conserva la búsqueda de Harness² y permite una comparación disciplinada. La aceptaría como **piloto exploratorio**, con el evaluador corregido y congelado antes de generar candidatos. Los editores INV y DOM reciben solo categorías generales de AC.

1. **Criba:** generar 2 candidatos INV y 2 DOM; ejecutar cada uno una vez en spec-gpt y compararlo con una base nueva de esa configuración. Preregistrar generación, límites y desempate. Cada corrida comprende la trayectoria completa hasta el primer verde o el límite fijado.

2. **Composición:** si al menos un INV y un DOM superan la base de criba, componer el mejor de cada tipo mediante una regla fija y congelar el resultado como finalista. Si solo mejora un tipo, usar su mejor candidato; si ninguno mejora, `KEEP_BASE`. La confirmación probará la composición completa, incluidas posibles interacciones.

3. **Métrica primaria:** para cada trayectoria verde, calcular el **costo de llegar al primer verde**:
   \[
   C=N+R+F+M/30+D/10
   \]
   donde \(N\) es el número de candidatos probados, \(R\) las reparaciones, \(F\) los fallos acumulados de la suite a lo largo de la curva, \(M\) los minutos activos y \(D\) el costo en USD. Son pesos operativos que deben congelarse antes de la criba; registrar también tokens y cada componente por separado. Una trayectoria que no llega a verde dentro de los límites no puede ganar ni promoverse.

4. **Umbral de adopción provisional:** en confirmación, el finalista debe reducir \(C\) medio al menos **20 %** frente a la base, promediando por igual las mejoras relativas de spec-gpt y dark-gpt; además, no debe empeorar el \(C\) medio en ninguna configuración. Todas las corridas deben llegar a verde, la rúbrica §9.2 media del finalista no puede caer más de 5 puntos en ninguna configuración y no debe haber regresión visual o de seguridad. En otro caso, `KEEP_BASE`. Con dos réplicas por celda, esto es un criterio operativo, no una demostración estadística.

5. **Confirmación:** ejecutar, por separado en spec-gpt y dark-gpt, 2 bases nuevas y 2 finalistas, independientes, con orden aleatorizado e intercalado, mismos límites y protocolo. **No reutilizar la base de criba:** influyó en la selección y condicionaría la comparación confirmatoria. El plan completo requiere 5 + 8 = **13 corridas**, además de generación, composición y revisión.

6. **Productos históricos:** reevaluarlos con la suite corregida sirve como diagnóstico barato, pero no como base de criba comparable: sus trayectorias y reparaciones fueron afectadas por la suite anterior, y la reevaluación final no reconstruye las métricas de búsqueda. Si se usan para orientar la criba por falta de presupuesto, declarar esa etapa como exploración sesgada y mantener bases nuevas e independientes para confirmación.

**Presupuesto:** contar editores, corridas y revisión dentro de las 10 h; fijar antes de empezar un límite por corrida y una reserva para análisis. Tras cada etapa, estimar con los tiempos observados si cabe completar el siguiente bloque equilibrado. Si no cabe, detenerse, publicar lo obtenido y conservar `KEEP_BASE`; no presentar una confirmación parcial como cumplida. Informar también el costo total de búsqueda y composición, pues la métrica primaria mide cada trayectoria y no amortiza ese gasto.

**Descripción pública:** “Pusimos a prueba el ciclo Harness² de proponer, probar y componer ediciones INV y DOM: cribamos cuatro propuestas y contrastamos el finalista congelado con bases nuevas en dos configuraciones. Los resultados son exploratorios para este PRD y estas configuraciones”. Publicar protocolo, trayectorias, costos, exclusiones y resultados por configuración; no generalizar a toda la fábrica.