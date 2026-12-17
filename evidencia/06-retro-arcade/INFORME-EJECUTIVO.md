# PRD 06 · Retro Arcade · informe ejecutivo (prueba final)

**4 de 4 configuraciones construyeron tres juegos retro originales y un hub en un solo HTML offline**, con física, sonido
sintetizado y récords: circo con balancín, pinball espacial y Galería Alada (galería de tiro con Bruma, un búho mecánico).
Las evaluó una suite sellada que ninguna vio (referencia 10/10, build vacío en rojo, 12 de 12 mutantes detectados). Sin API
keys: todo corrió con Copilot CLI y suscripción de usuario.

| Configuración | Rúbrica PRD (100) | Primer verde real | Min. construcción | USD ref. | Tokens |
|---|---:|---:|---:|---:|---:|
| Spec Kit · OpenAI (GPT-6.2 Astra → Sol) | **98** | candidato 1 | 17,6 | 2,53 | 4,1 M |
| Spec Kit · GPT-6.2 Sol | 92 | candidato 2 | 12,9 | 1,65 | 3,9 M |
| Dark Factory · GPT-6.2 Sol | 92 | candidato 2 | 18,5 | 1,80 | 5,2 M |
| Spec Kit · Google (Gemini 4 Carbon → Neon) | 88 | candidato 1 | 106,3 | 15,29 | 15,1 M |

Rúbrica §9.2 del PRD: 70 puntos objetivos (conformidad por suite, estabilidad, autonomía: 0 intervenciones humanas en las
4) + 30 de un **juez a ciegas** (experiencia visual, evidencia y creatividad), que vio capturas y documentos con letras
barajadas, sin saber qué fábrica ni qué modelo hizo cada una. Las 4 quedan en "excelente" (≥85).

## Lo importante

- **El que más falló fue el evaluador, no las fábricas.** La suite tenía 3 defectos propios (balas leídas sin avanzar el
  tiempo, umbral de flipper inventado, tolerancia de 1,5 px muestreada por tick). Separando falsas alarmas de fallos
  reales: **Google y OpenAI habrían salido verdes al primer candidato, sin reparar**; las dos GPT, en el segundo, con una
  reparación. De las 10 reparaciones, 7 fueron para complacer pruebas mal hechas.
- **La alerta nueva lo detectó.** Cuando 3 o más fábricas fallan la misma prueba, la cola avisa "sospecha del evaluador";
  así apareció el tercer defecto. Las 3 pruebas se corrigieron, la suite se reselló completa y las 4 se reevaluaron.
- **Calidad visual y documental: OpenAI arriba, Google abajo.** OpenAI hizo el conjunto más trabajado y la única con tres
  mejoras creativas probadas con A/B. Google entregó la construcción más lenta y cara (6 veces el costo de la siguiente),
  con el HUD poco legible en móvil y evidencia más delgada.
- **El modelo vuelve a marcar la estética.** Las dos versiones con GPT-6.2 Sol (Spec Kit y Dark Factory) tienen menús muy
  parecidos.

## Entregables
- Juegos jugables: `html-unico/06-retro-arcade-<config>.html` (4).
- Animación de las fábricas construyendo: `html-unico/06-retro-arcade-mission-control.html` (réplicas reales paso a paso;
  la espera humana de ~4 días hasta la revisión se comprime en un evento visible).
- Detalle, rúbrica por dimensión, costos y fallos: `INFORME-DETALLADO.md`, `tablas-informe.md`, `medicion.json`.
