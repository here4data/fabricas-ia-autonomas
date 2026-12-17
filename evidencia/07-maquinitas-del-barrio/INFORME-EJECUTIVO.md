# PRD 07 · Las Maquinitas del Barrio · informe ejecutivo

**Las 4 configuraciones de fábrica construyeron la consola de 8 bits con sus tres cartuchos originales, en un solo HTML
offline, y las 4 quedaron aceptadas.** Los cartuchos son CALLE BRAVO (pelea por tramos), ACRO-POP (globos que suben) y
CANICAZO (canicas en un círculo de tiza), con 2 jugadores en el mismo teclado y un reto por enlace. Las evaluó una suite
sellada que ninguna vio: 99 pruebas e2e y 9 unitarias; la referencia pasa todo, el build vacío falla todo y los 16
mutantes quedan detectados. Sin API keys: todo corrió con Copilot CLI y suscripción de usuario.

| Configuración | Rúbrica (100) | Primer verde | Reparaciones | Min. construcción | USD ref. | Tokens |
|---|---:|---:|---:|---:|---:|---:|
| Spec Kit · GPT-6.2 Sol | **96** | candidato 2 | 1 | 10,6 | 1,22 | 2,6 M |
| Dark Factory · GPT-6.2 Sol | 94 | candidato 5 (2 sin el defecto 13) | 3 | 11,7 | 1,22 | 2,5 M |
| Spec Kit · OpenAI (Astra → Sol) | 92 | candidato 2 | 1 | 15,5 | 2,10 | 2,2 M |
| Spec Kit · Google (Carbon → Neon) | 88 | candidato 3 | 2 | 53,3 | 8,13 | 7,2 M |

Rúbrica §9.2: 70 puntos objetivos y 30 de un **juez a ciegas** que vio capturas y documentos con letras barajadas.
- **Objetivos (70):** conformidad 35, estabilidad 20 y autonomía 15. Las 4 tienen los 70.
- **Juez a ciegas (30):** look & feel 20, evidencia 5 y creatividad 5.

## Lo importante

- **El PRD pasó por 7 rondas adversariales de Codex antes de construir, y valió la pena.** Las rondas sacaron:
  - un cartucho que reproducía la estructura de un juego de cruce concreto, reemplazado por CANICAZO;
  - ACRO-POP con filas de globos de un juego de circo concreto, rediseñado con globos que suben, cuota y público;
  - un duelo en vivo imposible de jugar con dos ventanas, reemplazado por un reto asíncrono por enlace o código;
  - 2 jugadores sin controles separados;
  - un look & feel que no se podía medir. Ahora hay paleta de 16 colores, escala entera, fuente bitmap y 4 voces.
- **El evaluador volvió a ser el punto débil, y esta vez lo atrapó la alarma.** Una prueba que agregué tras la revisión
  adversarial (defecto 13) exigía algo que el contrato no fija. Falló en 3 fábricas y la alarma de sospecha la marcó.
  - Le costó a Dark Factory 2 reparaciones, una pausa y una regresión inducida.
  - Con la suite corregida, su candidato 2 pasa las 99 pruebas; se restauró como producto.
- **Calidad visual: Spec Kit con GPT arriba, Google abajo.** Spec Kit y Dark Factory con GPT hicieron las carcasas más
  creíbles. Google entregó el mejor CALLE BRAVO, pero la peor consola (controles fuera del marco) y otra vez fue la
  construcción más lenta y cara: 5 veces el tiempo y 7 veces el costo de la más rápida.
- **Errores míos, declarados:**
  - un ajuste mal puesto (`tema_fijo`) le inyectó el tema "invernadero" a Google y a OpenAI;
  - PowerShell se colgó en Windows y se perdieron 75 min sin aviso.

  Los dos quedaron corregidos con controles nuevos: aviso de tema en la cola y vigía de avance.

## Entregables

- Juegos jugables: `html-unico/07-maquinitas-del-barrio-<config>.html` (4) y la referencia.
- Animación de las fábricas construyendo: `html-unico/07-maquinitas-del-barrio-mission-control.html`, con las réplicas
  reales paso a paso.
- Detalle, rúbrica, costos, incidentes y lecciones: `INFORME-DETALLADO.md`, `tablas-informe.md`, `medicion.json`,
  `REVISION-CODEX.md`.
