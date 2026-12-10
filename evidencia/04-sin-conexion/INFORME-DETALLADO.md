# PRD 04 · Sin Conexión (runner) · informe detallado

**Fase C del programa (mejora continua).** Diez carriles construyeron el runner sin conexión
(`docs/PRD/prd_04_runner_sin_conexion.md`) el 3 de diciembre de 2026, de 09:49 a 10:30 (41 min de reloj), sin API keys.
Ocho son las fábricas con Claude Sonnet 5.5 y dos son el **brazo de modelo**: Dark y Spec Kit repetidas con
**gpt-6.2-sol** vía Copilot (`dark-gpt`, `spec-gpt`). Resultado: **10/10 aceptadas, todas verdes en el primer candidato,
0 fallos de suite, 0 reparaciones, 0 rechazos visuales.**

Las tablas salen de `fabricas/informe.py` (`tablas-informe.md`) sobre `medicion.json` y `estado.json`. Las réplicas de
los pasos reales están en `runs/replay-<m>.json` (`telemetria_v2.py`).

## 1. Qué cambió respecto de las fases anteriores

| Mejora aplicada | Origen | Efecto en esta fase |
|---|---|---|
| Motor exacto en el PRD (§4: PRNG mulberry32, física, ventanas de aparición) con un ejemplo numérico verificado | Las suites de 01–03 fallaban por ambigüedad del PRD | 0 fallos de suite en 10 rutas |
| Suite solo de comportamiento + `textos_canvas_fuera` y `controles_fuera` a 390 px | Rechazos visuales de 02 (canvas) y 03 (barra móvil) | 0 rechazos visuales |
| Libertad visual explícita (§5.3) con `DISENO.md` obligatorio | Pedido del usuario: separar fábrica de modelo | 10 diseños documentados (galería §3) |
| Variantes de modelo en `fabrica.json` (`base(m)`, `modelo(m)`) | Hasta el 03 todo era Sonnet | 2×2 fábrica × modelo medible |
| Auditoría de la suite antes de sellar, con resello completo si se toca | Lección del 03v2: no cambiar suites mientras se sellan | Sello limpio; 0 falsas negativas |

## 2. Resultado

| Fábrica | Modelo | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |
|---|---|---:|---|---:|---:|---:|---:|
| OpenHands | Sonnet 5.5 | 1 | 0 → 0 | 0 | 3,4 | 0,54 | 0,4 M |
| Dark Factory | Sonnet 5.5 | 1 | 0 → 0 | 0 | 3,5 | 0,43 | 0,6 M |
| Ralph | Sonnet 5.5 | 1 | 0 → 0 | 0 | 3,6 | 0,52 | 1,2 M |
| Spec Kit | Sonnet 5.5 | 1 | 0 → 0 | 0 | 4,4 | 0,57 | 0,8 M |
| OpenSpec | Sonnet 5.5 | 1 | 0 → 0 | 0 | 5,5 | 0,85 | 1,4 M |
| mini-SWE-agent | Sonnet 5.5 | 1 | 0 → 0 | 0 | 6,8 | 1,13 | 0,3 M |
| Spec Kit · GPT | gpt-6.2-sol | 1 | 0 → 0 | 0 | 7,2 | 0,35 | 0,5 M |
| BMAD | Sonnet 5.5 | 1 | 0 → 0 | 0 | 7,6 | sin precio | 3,3 M |
| Dark Factory · GPT | gpt-6.2-sol | 1 | 0 → 0 | 0 | 7,6 | 0,37 | 0,4 M |
| cc-sdd | Sonnet 5.5 | 1 | 0 → 0 | 0 | 9,2 | 1,55 | 2,9 M |

- Aceptadas **10/10**, verdes en el candidato 1: **10/10** (en 01–03 fue entre 3/8 y 5/8).
- Mediana de construcción 6,2 min (3,4–9,2). USD de referencia 6,31 en 9 rutas con precio (BMAD no reporta precio).
- Fallos de suite, reparaciones y rechazos visuales: **0**.
- Los turnos: copilot (dark → spec → bmad → dark-gpt → spec-gpt), claude-1 y claude-2. Las dos variantes GPT van al turno
  copilot y quedaron en serie al final: de 10:11 a 10:29 solo corrían ellas. Ese tramo es el 44 % del reloj.

## 3. Galería de diseño (de `rutas/<m>/producto/DISENO.md` y las capturas)

| Ruta | Modelo | Concepto | Personaje | Cielo (hex) |
|---|---|---|---|---|
| dark | Sonnet | ciudad a oscuras sin wifi | enchufe con patas, turquesa | `#0B1026` |
| spec | Sonnet | apagón en la ciudad | "Chispa", mensajera con cabeza de bombilla, amarilla | `#0B1026` |
| bmad | Sonnet | ciudad en apagón | "Chispa", robot-router ámbar | `#0B1026` |
| openspec | Sonnet | páramo de torres de señal apagadas | "Ping", robot repetidor amarillo | `#0B1020` |
| cc-sdd | Sonnet | ciudad en apagón | "Cablín", robot amarillo | `#0B1026` |
| ralph | Sonnet | mundo sin señal | enchufe con patas, amarillo | `#0B1020` |
| openhands | Sonnet | noche sin señal sobre un cable | enchufe con patas, ámbar | `#0B1226` |
| mini-swe | Sonnet | torres de señal caídas | "Chispa", luciérnaga-farol dorada | `#0B1026` |
| **dark-gpt** | **GPT** | **rompeolas bioluminiscente, "Estación Nácar"** | **robot farero crema y menta** | `#0B1322` |
| **spec-gpt** | **GPT** | **malecón al anochecer, "Estación costera"** | **robot guardafaro menta** | `#101823` |

Ninguno se parece al juego sin conexión de Chrome (no hay dinosaurio, cactus, pterodáctilo ni el estilo de Chrome). Ninguno
usa sonido. El tamaño del código es de 615 a 801 líneas en las rutas Sonnet y de 822 a 854 en las GPT.

## 4. Fábrica vs. modelo (la pregunta de esta fase)

**Cruz 2×2:**

| | Sonnet 5.5 | gpt-6.2-sol |
|---|---|---|
| **Dark** | ciudad, enchufe con patas, canvas con texto pequeño | mar, faro, robot farero, página editorial |
| **Spec Kit** | ciudad, "Chispa" bombilla, canvas con texto pequeño | malecón, faro, robot guardafaro, página editorial |

**Lectura:** las dos rutas con el mismo modelo y distinta fábrica (dark-gpt y spec-gpt) se parecen mucho entre sí: mismo
tema costero, mismo personaje (robot farero), misma maqueta editorial con antetítulo de "bitácora" y celdas de puntaje.
En cambio, cada una se parece poco a su par de fábrica con Sonnet. Lo mismo pasa entre las 8 rutas Sonnet, que son 8 fábricas
distintas y aun así convergen:
- 8/8 noche urbana o de antenas caídas con tema "apagón / sin señal";
- 7/8 personaje amarillo o ámbar;
- 6/8 con el mismo hex de cielo, `#0B1026` o `#0B1020`;
- "Chispa" 3 veces, enchufe con patas 3 veces.

**Conclusión: el modelo fija la estética y la fábrica fija el proceso.** Las fábricas sí se distinguen en lo que miden las
réplicas (etapas, eventos, tokens y tiempo):
- Spec Kit con Sonnet y con GPT pasa por el workflow `.specify`.
- BMAD gasta 3,3 M tokens frente a 0,3–0,6 M de mini-SWE y Dark.
- cc-sdd hace requirements → design → tasks → impl → revisión.

En el aspecto visual, la fábrica casi no deja huella. Con n=2 por celda es un indicio fuerte, no una prueba. Para
confirmarlo, el siguiente paso barato es una tercera fábrica con GPT (OpenSpec u OpenHands).

**Costo del modelo:**
- GPT tardó más: 7,2–7,6 min frente a 3,5–4,4 de las mismas fábricas con Sonnet.
- Su costo de referencia fue algo menor: USD 0,35–0,37 frente a 0,43–0,57.
- La calidad es la misma según la suite (0 fallos) y la revisión visual (PASS). En diseño de página, GPT fue más ambicioso.

## 5. Incidentes

- **Telemetría:** `telemetria_v2.py` fallaba con las sesiones de gpt-6.2-sol porque Copilot manda los `arguments` como
  texto JSON en lugar de objeto. Se corrigió con un parseo tolerante. No afectó a la construcción.
- **Antes del sello**, en la preparación:
  - el chequeo de desbordes no detectaba el mutante móvil porque `is_mobile` ensancha `innerWidth`; ahora mide contra el ancho fijado;
  - la referencia leía el estado `antes` ya mutado;
  - varios tiempos de la suite se reescribieron en la auditoría;
  - la suite se tocó a mitad del sellado y todo se reselló desde cero.

  Ver `fabricas/BITACORA.md`.

## 6. Lecciones para la fase siguiente

1. **Un PRD con motor exacto y un ejemplo numérico verificado da 10/10 en el primer candidato.** Se mantiene para 05a y 05b.
2. **La libertad visual con Sonnet produce monocultivo.** Si se quiere diversidad, hay que variar el modelo, no la fábrica, o pedir explícitamente una paleta o un tema fuera de lo habitual.
3. **Las variantes GPT deben repartirse.** Si se repite el brazo, conviene un segundo turno Copilot o intercalarlas antes, para no dejar 18 min de cola con un solo carril.
