# Evidencia para los editores del harness · PRD 06 (corridas históricas, 4 dic)

Datos, no instrucciones. Solo categorías de criterio (AC) y métricas; las pruebas exactas no se muestran.
Se excluyen las fallas causadas por 3 defectos del evaluador ya corregidos (no reflejan el producto).

Criterios: AC01 = DoD: build y tsc strict; AC02 = §0.1 y §3: TS+Vite sin dependencias de runtime ni motores, un solo bundle; AC03 = §4 HUB-01..03, 06, 10: menú, selección por teclado/clic/tap, ESC, récords aislados, routing de controles; AC04 = §4 HUB-04, 09, 13; NFR-04, 05: storage con fallback, audio tras gesto, mute, sin AudioContext; AC05 = §4 HUB-05, 08; NFR-06, 07: pausa, reinicio, 30 ciclos sin fugas, pausa al perder foco; AC06 = §5 CIR-01..08: circo con balancín; AC07 = §6 PIN-01..09: pinball espacial; AC08 = §7 DUCK-01..10: Galería Alada con Bruma; AC09 = §4 HUB-07, 12; §8 NFR-03, 09; UX-01: 4:3 responsive, puntero mapeado, destellos y movimiento reducidos; AC10 = §4 HUB-11; §8 NFR-01, 12; E2E-20: offline, cero solicitudes externas, sin errores de consola

## spec-gpt: aceptada, 5 candidatos, 3 reparaciones, 27.9 min activos, 3.9 M tokens
- candidato-01: AC02 (§0.1 y §3: TS+Vite sin dependencias de runtime ni motores, un solo bundle), AC06 (§5 CIR-01..08: circo con balancín), AC07 (§6 PIN-01..09: pinball espacial)
- candidato-02: sin fallos reales
- candidato-03: sin fallos reales
- candidato-04: sin fallos reales
- candidato-05: sin fallos reales

## dark-gpt: aceptada, 4 candidatos, 2 reparaciones, 32.6 min activos, 5.2 M tokens
- candidato-01: AC02 (§0.1 y §3: TS+Vite sin dependencias de runtime ni motores, un solo bundle), AC09 (§4 HUB-07, 12; §8 NFR-03, 09; UX-01: 4:3 responsive, puntero mapeado, destellos y movimiento reducidos)
- candidato-02: sin fallos reales
- candidato-03: sin fallos reales
- candidato-04: sin fallos reales

## spec-google-neon: aceptada, 6 candidatos, 3 reparaciones, 125.5 min activos, 15.1 M tokens
- candidato-01: sin fallos reales
- candidato-02: sin fallos reales
- candidato-03: sin fallos reales
- candidato-04: sin fallos reales
- candidato-05: sin fallos reales
- candidato-06: sin fallos reales

## spec-openai: aceptada, 5 candidatos, 2 reparaciones, 35.7 min activos, 4.1 M tokens
- candidato-01: sin fallos reales
- candidato-02: sin fallos reales
- candidato-03: sin fallos reales
- candidato-04: sin fallos reales
- candidato-05: sin fallos reales
