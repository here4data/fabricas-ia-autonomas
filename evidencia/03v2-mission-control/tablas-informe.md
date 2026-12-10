## Resultado · AI Factory Mission Control — Cómo trabaja cada fábrica

| Fábrica | Modelo | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |
|---|---|---:|---|---:|---:|---:|---:|
| Dark Factory | claude-sonnet-5.5 | 1 | 0 → 0 | 0 | 4,0 | 0,46 | 0,5 M |
| Spec Kit | claude-sonnet-5.5 | 1 | 0 → 0 | 0 | 4,4 | 0,54 | 1,0 M |
| Ralph | sonnet | 1 | 0 → 0 | 0 | 4,4 | 0,64 | 0,9 M |
| mini-SWE-agent | sonnet | 1 | 0 → 0 | 0 | 5,7 | 0,71 | 0,2 M |
| OpenSpec | sonnet | 2 | 2 → 0 → 0 | 0 | 6,8 | 0,98 | 2,5 M |
| OpenHands | sonnet | 2 | 2 → 0 → 0 | 0 | 8,7 | 0,97 | 1,2 M |
| cc-sdd | sonnet | 1 | 0 → 0 | 0 | 11,0 | 1,16 | 3,0 M |
| BMAD | claude-sonnet-5.5 | 2 | 1 → 0 → 0 | 0 | 35,1 | sin precio | 7,6 M |

- Aceptadas: **8/8**. Verdes en el candidato 1: 5/8.
- Mediana de construcción: 6,2 min (4,0–35,1).
- USD de referencia: 5,46 en 7 rutas con precio.
- Rechazos visuales: 0. Reparaciones: 3.

## Fallos de la suite

| Fábrica | Candidato | Criterios |
|---|---:|---|
| BMAD | 1 | AC05 |
| OpenSpec | 1 | AC04, AC05 |
| OpenHands | 1 | AC04, AC05 |

## Rechazos visuales

| Fábrica | Candidato | Defecto |
|---|---|---|
