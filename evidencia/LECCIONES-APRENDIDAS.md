# Lecciones aprendidas · Programa de fábricas autónomas de IA (2–4 dic 2026)

Documento vivo. Reúne lo aprendido construyendo 7 productos con 8 fábricas autónomas y comparando modelos de 3 casas
(Anthropic, OpenAI y Google). Las entradas con su evidencia y la hora están en `fabricas/BITACORA.md`. Las cifras salen de
`pilotos/ANALITICA-FABRICAS.xlsx` (generado por `fabricas/analitica.py`) y de los informes de cada PRD.

## 1. Cómo se trabajó (el proceso que quedó estable)

| Paso | Regla | Por qué |
|---|---|---|
| PRD | Se escribe desde `docs/PRD/PLANTILLA.md`, con un contrato exacto: semilla `?seed=`, `data-testid`, textos byte a byte y un ejemplo numérico verificado | Con un PRD exacto se llegó a 8/8 o 10/10 en el primer candidato (02, 04, 05a); con ambigüedad, 5/8 |
| Sello | Lleva referencia propia, 12 mutantes y una suite independiente; queda sellado solo si la referencia pasa, el build vacío falla y todos los mutantes se detectan; antes, 2 auditorías independientes | En el PRD 01 el sellado atrapó 5 defectos de la suite antes de que una fábrica pagara por ellos |
| Suite congelada | No se cambia una suite mientras se sella ni durante una fase | PRD 04: tocarla a mitad del sello lo invalidó entero |
| Cola | Turnos acotados (3 en fábricas, 2 Copilot en la fase F), guarda de memoria ≥ 2,5 GB y una suite Windows a la vez | 7 carriles en paralelo tumbaron WSL en la fase 1 |
| Aceptación | Gate (`npm install && tsc && build`), suite verde **2 veces seguidas sobre el mismo código** y revisión visual | Evita aceptar por un verde casual |
| Ante un fallo | **Se coteja contra el PRD antes de dejar reparar.** Si es una falsa negativa: matar el carril, restaurar el código, invalidar la evidencia, corregir la prueba y resellar solo ese mutante | 2 falsas negativas en 65 construcciones, revertidas sin reparaciones inútiles |
| Revisión visual | Se rechaza solo lo que el PRD exige. Lo demás se aprueba con observación y pasa como lección a la plantilla | Es justo con la fábrica y convierte cada hallazgo en mejora del PRD |
| Cierre | Telemetría real (`factory-replay/2`), medición, informe, HTML único verificado desde `file://`, informes detallado y ejecutivo | Cada producto queda auditable y jugable sin red |
| Mejora continua | Cada incidente es una entrada en la BITACORA, un cambio en el orquestador, la suite o la plantilla, y un efecto medido en la fase siguiente | Bajaron los rechazos visuales de 8 a ≤ 1 por fase y las reparaciones de 13 a 0–3 |

## 2. Lecciones de PRD y especificación

1. **Lo exacto se cumple; lo ambiguo se repite.** "Ancho CSS" produjo el mismo fallo de nitidez en 2 fábricas (05b). Hay
   que nombrar la propiedad exacta (`clientWidth`).
2. **El plegado móvil se escribe fila por fila.** Sin eso, 8/8 fábricas plegaron mal la barra (PRD 03); con eso, 0.
3. **Letra mínima.** Sin mínimo explícito, 5/8 rutas Sonnet dejaron 8 a 11 px en móvil (05a). Con 12 px en el tema, las
   rutas de la fase F lo cumplieron.
4. **La referencia también se equivoca en lo emergente.** En el 05b las fusiones expulsan piezas fuera del frasco, y la
   referencia también lo hace. Hay que probar una partida larga antes de sellar, no solo casos cortos.
5. **"Libertad visual" con un solo modelo produce monocultivo.** las 8 fábricas con Sonnet hicieron casi el mismo runner. Si se quiere
   diversidad, hay que variar el modelo o fijar un tema.
6. **Un tema fijo y detallado (TEMA.md) iguala lo visual.** Las casas convergen y la comparación queda en arquitectura,
   técnica, costo y tiempo.

## 3. Lecciones del orquestador (defectos propios encontrados y corregidos)

| Defecto | Efecto | Corrección |
|---|---|---|
| 7 carriles en paralelo | WSL caído | Cola con turnos y guarda de memoria |
| Pausa por "no convergencia" ante una regresión | Una fábrica pausada sin motivo | Función pura `decidir` y 13 pruebas en seco |
| BMAD re-ejecutaba historias ya hechas | Tiempo y tokens perdidos | `cerrar_historias_previas` |
| El verify de BMAD heredaba `scripts/prepare_data.py` de otro piloto (03v2–05b) | BMAD inventaba el script o se bloqueaba; parte de su sobrecosto | El verify es el gate del PRD |
| Telemetría que no leía argumentos de GPT en texto | Réplicas incompletas | Parseo tolerante |
| `html_unico` rechazaba `data:` | Cierre abortado | Las referencias `data:` se dejan |
| Arquitecto fallido → se evaluaba un producto vacío y se "reparaba" sin arquitecto | Rompía el diseño del experimento | No se evalúa: se aparta, se reintenta (máx. 3) y luego pausa |
| Respuestas largas del arquitecto cortadas por el servidor | 30 min perdidos | Un artefacto por llamada, ampliación por partes, nota de REANUDACIÓN y límite de 40 min |
| Desperdicio no medido | Costo oculto | La analítica cuenta las sesiones apartadas como "USD desperdiciado" |

## 4. Lecciones de fábricas y modelos

1. **El modelo fija la estética; la fábrica fija el proceso y el costo** (PRD 04, n=2 por celda).
2. **El proceso pesado no paga en productos chicos y bien especificados.** BMAD gastó de 2,2 a 6,5 M tokens y mini-SWE o
   Dark, de 0,2 a 2 M, para el mismo resultado aceptado.
3. **El arquitecto fija la estructura; el constructor, el acabado** (PRD 04: el mismo diseño de Carbon con Hydrogen y con
   Neon dio la misma página).
4. **OpenAI (Astra→Sol) fue la combinación más eficiente** de la fase F: diseños cortos (108 a 138 líneas), 13 a 17 min por
   producto y la mitad del costo de Google. Una sola reparación en 3 PRD.
5. **Google (Carbon→Neon/Hydrogen) diseña de forma exhaustiva** (561 a 810 líneas) y sus constructores no fallaron la suite,
   pero el arquitecto es lento (24 a 26 min) y **la disponibilidad del proveedor fue el problema principal**: cortes por
   error de servidor en todas sus corridas.
6. **Usar el mejor modelo de cada rol.** Según la tabla del usuario: Astra y Carbon para arquitectura, Sol y Neon para
   desarrollo. Hydrogen queda para lo rutinario.

## 5. Lecciones de operación (mías)

1. `cd X && cmd &` manda toda la cadena a segundo plano: lanzar con `( ... & )` en una línea aparte.
2. Nunca cambiar una suite mientras se sella.
3. Antes de declarar algo, leer el resultado real (la captura, el log, la suma) y cotejar la cifra con su fuente.
4. Reportar el desperdicio y los cortes del proveedor como un eje propio, sin mezclarlos con la calidad del modelo.
5. Nada destructivo ni público sin confirmación del usuario.

## 6. Decisiones del usuario que rigen el programa

- Sin API keys nunca: Claude y Copilot se usan con el login del usuario. No tocar build-cli.
- Fases en orden; tabla de avance cada 15 min; verificar cada fallo contra el PRD antes de reparar.
- Fase F: fábrica Spec Kit, tema visual fijo, Claude reutilizado como base, stack fijo y arquitectura libre; el mejor modelo
  por rol.
- Entregables finales: analítica profunda en Excel, posts de LinkedIn con hooks y un repo en GitHub que demuestre que es
  real. Se publica solo con confirmación.

## 7. Cierre del 9 dic: Las Maquinitas del Barrio y Harness²

1. **La revisión adversarial del PRD paga antes de construir.** 7 rondas de Codex sacaron dos cartuchos con la estructura
   de juegos concretos, un duelo en vivo imposible de jugar y un look & feel sin medida. Cada ronda encontró algo nuevo:
   conviene pedirle al revisor que mire todo el documento con el mismo criterio de una vez.
2. **La revisión adversarial del evaluador también paga, pero sus hallazgos pasan la prueba de la fábrica literal.** De
   7 hallazgos sobre la suite, 6 la mejoraron. El séptimo se convirtió en una prueba sobre algo que el contrato deja
   abierto (defecto 13), que hizo pausar a una fábrica y la empujó a romper una regla que cumplía.
3. **Si la falla vino del evaluador, se restaura el candidato que habría pasado.** Dejar reparar lo que estaba bien
   produce regresiones. El diagnóstico (correr la suite corregida sobre el candidato viejo) decide.
4. **Un cuelgue silencioso es el peor fallo del operador.** Desde ahora toda espera larga lleva vigía (20 min sin
   escrituras o Windows mudo → ALERTA) y toda llamada externa lleva timeout.
5. **Los interruptores de configuración se leen al revés.** `tema_fijo: true` no significa "el PRD fija el tema". La
   cola ahora anuncia lo que va a inyectar.
6. **Más texto en el prompt no arregla lo que el agente no ve.** El piloto Harness² terminó en KEEP_BASE: el fallo de
   empaquetado del candidato 1 sobrevivió a una lección explícita, y las ediciones con más contexto empeoraron la
   convergencia.
7. **El modelo sigue marcando la estética, y la fábrica, el costo.** Spec Kit y Dark Factory con GPT hicieron las
   consolas más creíbles por USD 1,22 cada una. Google volvió a ser la más lenta y cara (53 min, USD 8,13).
