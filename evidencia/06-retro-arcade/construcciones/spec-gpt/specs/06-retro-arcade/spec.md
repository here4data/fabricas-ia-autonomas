# Especificación — Retro Arcade 06

Fuentes congeladas: `PRD-06.md` v1.2 (prevalece) y `ACEPTACION.md` (interfaz observable). Usuario casual de escritorio o móvil: elegir, entender, jugar, guardar su récord y volver. Entrega local sin publicación.

| Área | Requisitos | Criterios trazables |
|---|---|---|
| Hub | HUB-01–06, HUB-08–10, HUB-13 | Menú CRT, tres entradas por teclado/clic/tap; Menú/ESC desde cualquier fase; pausa, ayuda, reinicio; reloj único y limpieza de entradas; récords aislados con fallback; U mute, M solo Pinball. E2E-02–07, 19, 21, 27–29. |
| Vista y entrega | HUB-07, HUB-11–12; NFR-01–09, NFR-11–12; UX-01–03 | 800×600 lógico, canvas 4:3; controles visibles con foco; audio tras gesto; destello reducido por defecto; archivo autónomo, ninguna red ni recursos de terceros. E2E-01, 05–07, 17–20, 23, 27–29. |
| Circo | CIR-01–08 | Dos acróbatas 16×16 intercambian roles; contacto descendente con extremo libre, impulso creciente y ángulo variable; giro con enfriamiento; tres filas 10/5/2, roja da una vida hasta 9; cinco caídas iniciales; reposición y avance. E2E-08–10, 26. |
| Pinball | PIN-01–09 | Una bola, cuatro subpasos, g=0.25 por tick, émbolo variable, dos flippers móviles simultáneos, tres bumpers +100, slingshots, rampa y A/B/C para x2; tres drenajes; tilt 2 s, enfriamiento 5 s. E2E-11–14, 25. |
| Galería | DUCK-01–10 | Bruma presenta y recoge; una o dos aves por oleada, tres balas y tiempo limitado; caída, huida y reacciones secuenciales; 10 aves por nivel, umbrales 6/7/8/9; +100 por ave; destello dos ticks. E2E-15–18, 24. |
| Observabilidad | ACEPTACION §§1–9 | `window.__arcade`, nombres/estados exactos, fixtures de posición, PRNG semillado, avance acumulativo fijo y bindings DOM exactos. |
| Calidad opcional | CIR-09, PIN-10, DUCK-11, NFR-10, UX-04 | Progresión acotada, reducción de movimiento, evaluación de ideas reversibles; no se amplía la mecánica obligatoria. E2E-22 no bloqueante. |

Se excluyen servicios, cuentas, telemetría, assets externos, motores, imitaciones y cambios al contrato. Playtests, red/consola, emulación táctil y aceptación sobre el paquete congelado no se sustituyen por fixtures locales.
