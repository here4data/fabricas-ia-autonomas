# Sin Conexión — especificación

Fuente normativa: [PRD-04](../../PRD-04.md). Observación externa: [ACEPTACION](../../ACEPTACION.md). El PRD prevalece.

| ID | Requisito | Criterio observable |
| --- | --- | --- |
| R01 | Vite 5, React 18 y TypeScript 5 estricto; canvas 2D nativo; archivos mínimos del PRD §2. | Gate limpio desde la raíz; un JS y un CSS autocontenidos, aptos para el empaquetado del orquestador (§1, §2, §10.1/7). |
| R02 | Motor puro: estado inicial, paso semiimplícito con subpasos de hasta 16 ms, velocidad, distancia, puntaje y colisión estricta. | El estado sigue el orden y las constantes de §3 y §4.1/3/4; un choque actualiza el récord y congela la partida (§10.2). |
| R03 | Aparición por horizonte, tamaños y umbral de aire; semilla de URL y mulberry32 en el orden fijado. | Misma semilla y mismas entradas producen la misma secuencia; el ejemplo `seed=7`, `paso(16)` coincide (§4.5/6/7). |
| R04 | Iniciar, pausar, reanudar y reiniciar con los controles especificados; consumir las pulsaciones de transición. | Teclado, clic y gesto táctil por §4.2; desenfoque u ocultación pausan en modo real; el reinicio por salto respeta 400 ms de reloj real y `Nueva partida` no espera (§10.3). |
| R05 | Modo manual y API observable. | `__juego.estado()` devuelve copias profundas; en manual avanzan `paso` y `tecla`, sin bucle del motor ni pausa por foco; en modo normal se puede leer el estado (§4.7). `juego` refleja fase y puntaje. |
| R06 | Interfaz en español y dibujo original. | Título y textos literales de §5.1; puntaje y `record` siempre visibles; canvas 3:1 con DPR, hasta 1100 px y a ancho completo en 390 px, filas sin desbordes y gesto sin scroll (§5.2). Arte dentro de las cajas permitidas y `DISENO.md` en español (§5.3, §10.6). |
| R07 | Compartir y reiniciar desde fin. | `compartir` se habilita en fin y descarga `sin-conexion-<puntaje>.png`, 1080 × 1080, con los cuatro textos requeridos y una frase propia (§6, §10.5); `nueva-partida` es visible en fin. |
| R08 | Persistir el récord. | Leer solo texto decimal válido de `sin-conexion:record` y escribir al finalizar cada partida (§7, §10.4). |

Fuera de alcance: audio opcional, datos precargados, recursos remotos, dependencias de juego, empaquetador propio del producto y cambios al evaluador.
