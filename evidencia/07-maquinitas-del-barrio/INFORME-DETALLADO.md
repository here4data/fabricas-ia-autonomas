# PRD 07 · Las Maquinitas del Barrio · informe detallado (9 dic 2026)

## 1. Qué se construyó

Una consola de 8 bits ficticia en un solo `index.html` offline:
- **Carcasa:** con el nombre visible, pantalla 320×240 a escala entera, CRT, cruceta, A, B, START y SONIDO.
- **Tres cartuchos originales de género:**
  - **CALLE BRAVO:** pelea lateral por tramos, 1J y 2J cooperativo.
  - **ACRO-POP:** acróbata en lona y globos que suben y se escapan, con cuota y público.
  - **CANICAZO:** canicas en un círculo de tiza.
- **2 jugadores** con teclas separadas.
- **Reto por enlace o código** (60 s con la misma semilla y código de resultado).
- **Look & feel medible:** paleta BARRIO-16, fuente bitmap, 4 voces de audio y sin `fillText`.

Stack TS + Vite sin runtime; el orquestador empaqueta el HTML único.

## 2. Proceso

| Etapa | Qué pasó | Resultado |
|---|---|---|
| PRD | Del original "MICROFERIA 16" a la v2 «Las Maquinitas del Barrio» | `base/PRD-07.md`, `base/ACEPTACION.md`; original intacto |
| Revisión adversarial del PRD | 7 rondas de Codex hasta *approve* | `REVISION-CODEX.md`; cambios en §16 del PRD |
| Referencia | Codex en 4 pasadas | 99/99 e2e y 9/9 unit |
| Suite | Un agente Claude, sin ver la referencia (106 pruebas iniciales) | 4 defectos propios corregidos contra la referencia antes de sellar |
| Revisión adversarial del evaluador | 2 rondas, el máximo pedido | Ronda A: 6 hallazgos (anuncio de resultados, marco de pantalla, reloj del reto en la derrota y otros). Ronda B: prueba de paso fijo y mutante `paso-un-tick` |
| Sellado | Referencia, vacío y 16 mutantes | Válido; resellado `--solo` tras el defecto 13 |
| Construcción | 4 configuraciones, 2 en paralelo | 4/4 aceptadas |

**Hallazgos de Codex sobre el PRD que cambiaron el producto:**
1. PASO LOCO reproducía la estructura de un juego de cruce concreto. Se reemplazó por CANICAZO.
2. El duelo en vivo podía desincronizarse y no era jugable con dos ventanas en un mismo equipo. Se reemplazó por un reto
   asíncrono con códigos base 31 y verificador, que coincide con la intención original ("pasarle el enlace a un amigo").
3. La marca seguía siendo MICROFERIA. Se renombró y se agregó un AC sobre el nombre visible.
4. 2J no tenía controles independientes. Ahora hay una tabla de teclas por jugador y un AC.
5. El enlace no servía para un amigo remoto. Quedan dos vías: el código vale en cualquier copia de la consola y el enlace
   solo cuando la página se sirve por http(s).
6. Resultados guardados y caducidad.
7. La suite verificaba `dist/` y no el HTML final. Se agregó un humo obligatorio bajo `file:`.
8. Faltaban reglas de 2J (vidas, turnos y fin) para los tres cartuchos.
9. ACRO-POP reproducía la estructura de un juego de circo concreto. Se rediseñó.

## 3. Resultados

| Configuración | Candidatos | Curva de fallos | Reparaciones | Min. construcción | Min. activos | USD | Tokens | Interv. |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| Spec Kit · GPT-6.2 Sol | 3 | 3 → 0 → 0 | 1 | 10,6 | 26,8 | 1,22 | 2,57 M | 0 |
| Dark Factory · GPT-6.2 Sol | 6 | 1 → 1 → 1 → 1 → 0 → 0 | 3 | 11,7 | 57,6 | 1,22 | 2,55 M | 2 (ambas por el evaluador) |
| Spec Kit · OpenAI (Astra → Sol) | 3 | 1 → 0 → 0 | 1 | 15,5 | 31,4 | 2,10 | 2,24 M | 0 |
| Spec Kit · Google (Carbon → Neon) | 4 | 4 → 1 → 0 → 0 | 2 | 53,3 | 79,8 | 8,13 | 7,22 M | 0 |

Total: USD 12,67 de referencia y 14,6 M tokens. Mediana de construcción: 13,6 min. Rechazos visuales: 0.

Fallos por criterio (los reales, sin contar el defecto 13):
- **Spec Kit · GPT, candidato 1:** AC03, AC05 y AC09.
- **Google:** candidato 1 con AC05, AC07, AC08 y AC10; candidato 2 con AC08.
- **OpenAI:** candidato 1 con AC07.

Cada fábrica corrigió sus fallos en el candidato siguiente. Ninguna salió verde en el candidato 1: el PRD es el más
exigente del programa.

## 4. Rúbrica §9.2 (100)

| Configuración | Conformidad (35) | Estabilidad (20) | Autonomía (15) | Look & feel (20) | Evidencia (5) | Creatividad (5) | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| Spec Kit · GPT | 35 | 20 | 15 | 18 | 5 | 3 | **96** |
| Dark Factory · GPT | 35 | 20 | 15* | 17 | 4 | 3 | **94** |
| Spec Kit · OpenAI | 35 | 20 | 15 | 15 | 4 | 3 | **92** |
| Spec Kit · Google | 35 | 20 | 15 | 14 | 3 | 1 | **88** |

- **Conformidad y estabilidad:** salen de la suite sellada; las 4 pasan todos los Must, incluido el humo bajo `file:`.
- **Juez a ciegas (look & feel, evidencia y creatividad):** vio capturas y documentos con letras barajadas (D = Spec
  Kit · GPT, C = Dark Factory, A = OpenAI, B = Google).
- **\* Autonomía de Dark Factory:** sus 2 intervenciones (una aclaración tras la pausa y la restauración del candidato 2)
  las causó el defecto 13 del evaluador, no una dependencia de la fábrica. Con una lectura estricta bajaría.

Lo que dijo el juez:
- **Spec Kit · GPT (26/30):** consola creíble y móvil impecable. Tiene la mejor evidencia, con una prueba real en
  navegador bajo `file:` declarada con honestidad. Su HUD tiene bajo contraste en pantallas chicas.
- **Dark Factory (24/30):** la carcasa más creíble de las cuatro (ranura, rejilla, "Club de la esquina") y la escena de
  ACRO-POP más rica. Su CALLE BRAVO es simple y un rótulo de puesto se lee truncado ("GRA").
- **OpenAI (22/30):** la identidad temática más original, aunque viene del tema "invernadero" inyectado por error (§5).
  Su carcasa es un panel web y los sprites son chicos.
- **Google (18/30):** el CALLE BRAVO mejor resuelto (5/5), pero la peor consola: los controles quedan fuera del marco, el
  reto se abre en un modal y la etiqueta se corta en móvil. En 2J el HUD oculta al rival y la documentación hace
  afirmaciones absolutas.

## 5. Incidentes y defectos (todos en `fabricas/BITACORA.md`)

| Incidente | Causa | Costo | Arreglo |
|---|---|---|---|
| Defecto de suite n.º 13 | Una prueba nueva de la ronda A exigía que la fixture de bajas no hiciera aparecer al jefe; la regla normal del PRD admite que sí | Dark Factory: 2 reparaciones, una pausa por no convergencia y una regresión inducida (rompió la aparición real del jefe) | Prueba retirada, resello `--solo`, alarma de sospecha confirmada; se restauró su candidato 2 (99/99 con la suite corregida); pauta 9 en `PAUTAS.md` |
| PowerShell colgado en Windows | `powershell.exe` y `pwsh.exe` dejaron de responder; una comprobación sin timeout | 75 min de una etapa del piloto Harness² y una corrida de suite | `comun.win_python()` (python.exe directo), timeouts obligatorios y `fabricas/vigia.py` (alerta a los 20 min sin avance o si Windows no responde) |
| Tema fijo inyectado | Puse `"tema_fijo": true` pensando en "el tema lo fija el PRD"; en el orquestador significa inyectar el invernadero | Google y OpenAI construyeron con una restricción estética extra (OpenAI lo combinó con el barrio) | `false` en el 07; `cola.py` avisa AVISO TEMA FIJO al arrancar |
| Ejecución en serie | La cola tenía 1 turno Copilot y las 4 configuraciones son Copilot | Habrían corrido en serie | 2 turnos, con la guarda de memoria vigente; `--vigilar` para carriles ya en marcha |
| Faltaba el script de capturas del 07 | `fabrica.json` apuntaba a un `capturas.py` que no existía | La primera revisión visual quedó sin material | `evaluador/capturas.py` (selector, 3 cartuchos en 1J y 2J, reto y móvil) |

## 6. Piloto Harness² (en el PRD 06): KEEP_BASE

Detalle en `fabricas/harness/INFORME-HARNESS2.md` §10. Ninguno de los 4 candidatos (2 de proceso, 2 de dominio) superó
a la base en la métrica C. Los dos de dominio, con más texto siempre presente, ni llegaron a verde. Por la regla
preregistrada no se adopta un harness de prompts nuevo, y Las Maquinitas se construyó con el harness base.

Lo que sí se integra a la fábrica: `win_python`, el vigía de avance, el validador de candidatos, el conductor con
presupuesto, la métrica C, el aviso de tema fijo y `mission_control.py`.

La lección: un error que el agente no detecta solo (el empaquetado en el candidato 1) no se corrige con más texto. Se
corregiría con un chequeo automático en el gate de la fábrica; queda como próximo experimento.

## 7. Entregables

- `html-unico/07-maquinitas-del-barrio-{spec-gpt, dark-gpt, spec-openai, spec-google-neon}.html`: los 4 juegos,
  verificados offline sin red ni errores.
- `html-unico/07-maquinitas-del-barrio-referencia.html`: la implementación de referencia.
- `html-unico/07-maquinitas-del-barrio-mission-control.html`: animación de las 4 fábricas construyendo, con réplicas
  reales y esperas comprimidas.
- `medicion.json`, `tablas-informe.md`, `runs/replay-*.json`, `REVISION-CODEX.md`, `evaluador/` (referencia, suite,
  mutantes, `seal.json`).
- `pilotos/ANALITICA-FABRICAS.xlsx` regenerado: 73 corridas, con el 07 incluido.
