# Pautas para escribir una suite (nacidas de defectos reales)

Cada pauta tiene su caso. Léelas antes de escribir la suite de un PRD nuevo y antes de sellarla.

1. **Lee el estado como lo fija el contrato.** Si el contrato dice que una acción se resuelve en el tick siguiente, avanza
   un tick antes de leer, siempre, también en la última acción (PRD 06, defecto n.º 10: el tercer disparo se leía sin
   tick y las 4 fábricas, fieles al contrato, fallaron).
2. **Ningún umbral sin fuente.** Cada número de una aserción sale del PRD o del contrato, o es relativo (antes frente a
   después, activo frente a reposo). Un umbral absoluto inventado es una regla nueva que la fábrica no conoce (PRD 06,
   defecto n.º 11: flipper con < −3 px/tick).
3. **Reinicia el estado entre intentos.** Una prueba que recorre varios puntos o casos abre el juego o la vista de nuevo en
   cada uno; un intento previo puede dejar la partida en otro estado (PRD 06, defecto n.º 11).
4. **Las verificaciones del montaje tienen la tolerancia del muestreo.** Si una medida se toma una vez por tick, la
   tolerancia cubre lo que el objeto avanza en un tick (PRD 06, defecto n.º 12: 1,5 px cuando la bola avanzaba 4).
5. **Cada precisión que se agregue al contrato después de escribir la suite se coteja contra la suite** antes de sellar
   (PRD 06: la §9 de ACEPTACION contradecía una prueba ya escrita).
6. **Si 3 o más fábricas fallan la misma prueba, sospecha primero del evaluador.** `cola.py` lo anota como
   "SOSPECHA DE EVALUADOR"; coteja contra el PRD antes de dejar reparar.
7. **Deja capturas para la revisión visual** o declara `capturas_visual` en `fabrica.json` (PRD 06: la revisión quedó sin
   material).
8. **Las rutas temporales van fuera del proyecto** (`/tmp` o el Temp de Windows): en el proyecto no siempre hay permiso para
   borrarlas.
9. **Una prueba nueva que sale de una revisión adversarial pasa la prueba de la fábrica literal** (PRD 07, defecto 13): si
   una fábrica que cumple el contrato al pie de la letra podría fallarla por una lectura válida distinta, no va. O se
   precisa el contrato antes de construir, o la prueba se queda fuera. Los efectos laterales de las fixtures casi nunca
   se pueden separar de las reglas normales del juego.
10. **Toda espera larga del operador lleva vigía** (`fabricas/vigia.py`): sin escrituras en 20 min o Windows sin responder
    → `ALERTA` en el registro. Un cuelgue silencioso costó 75 min el 9 dic.
