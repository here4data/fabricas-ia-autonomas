# Especificación: Sin Conexión (runner infinito)

Fuente de verdad: `PRD-04.md` (manda) y `ACEPTACION.md` (interfaz observable). Alcance idéntico al PRD; sin audio (opcional en §1, se omite y por tanto no hay botón `Silenciar`).

## Requisitos funcionales

| ID | Requisito | PRD |
|----|-----------|-----|
| R1 | Stack Vite 5 + React 18 + TS estricto, canvas 2D nativo, sin red ni librerías de juego/dibujo | §1 |
| R2 | Build apto para empaquetar en HTML único (un JS, un CSS, sin chunks, sin recursos externos, `base './'`) | §1 |
| R3 | `paso(e, ms, entrada)` puro: subpasos ≤16 ms; orden entrada→vertical→velocidad→avance→aparición→colisión | §4.1 |
| R4 | `saltar` solo en el primer subpaso; `agachar` en todos; vy=900 sin salto en el aire ni agachado | §4.1 |
| R5 | Transiciones de fase; la pulsación que transiciona se consume; fin→jugando tras 400 ms de `performance.now()`; `Nueva partida` sin espera | §4.2 |
| R6 | `nuevo(semilla, record)`; reinicio equivale a `nuevo` con fase `jugando` y PRNG/`proximaX=700` reiniciados | §4.2, §4.3 |
| R7 | Colisión AABB estricta (jugador 44×60 / 44×30 agachado en x∈[80,124]) | §4.4 |
| R8 | Aparición con `proximaX`, horizonte 1100, orden r0,r1,r2, tipos suelo/aire (aire si puntaje≥100 y r0<0.3) | §4.5 |
| R9 | `?seed=` (parseInt base 10, entero ≥0, si no `Date.now()%2147483647`) y mulberry32 exacto; sin `Math.random` | §4.6 |
| R10 | `?manual=1`: sin bucle del motor; `window.__juego{estado,paso,tecla}`; `estado()` copia nueva; sin manual `__juego` existe con `estado()` | §4.7 |
| R11 | Título `Sin Conexión \| Runner`; canvas ≤1100 px, 3:1, nítido con `devicePixelRatio` | §5.1 |
| R12 | Puntaje y récord siempre visibles; textos `Pulsa espacio o toca para correr`, `Pausa`, `Sin conexión` + puntaje | §5.1 |
| R13 | Controles HTML `Espacio / ↑ saltar · ↓ agacharse · P pausa`; botones `Compartir puntaje` y `Nueva partida` | §5.1, §6 |
| R14 | Móvil 390×844: canvas 390×130, botones a ancho completo uno por fila, `touch-action: none`, nada fuera del viewport, texto del canvas cabe | §5.2 |
| R15 | Teclado (Espacio/↑/W, ↓/S, P/Esc), clic, toque (umbral 20 px, sin doble conteo), pausa por `blur`/`visibilitychange` | §4.2 |
| R16 | Aspecto original, dibujo no mayor que la caja +4 u; `DISENO.md` con concepto, personaje, obstáculos, paleta hex | §5.3 |
| R17 | Tarjeta PNG 1080×1080 con `fillText`: `Sin Conexión`, `Puntaje n`, `Récord n`, `Semilla n`, frase propia; archivo `sin-conexion-<puntaje>.png`; botón habilitado solo en `fin` | §6 |
| R18 | `localStorage['sin-conexion:record']` leído con `/^\d+$/`, escrito al terminar cada partida | §7 |

## Interfaz de evaluación (ACEPTACION.md)

| ID | Contrato |
|----|----------|
| A1 | `data-testid="juego"` = canvas con `data-fase` y `data-puntaje` actualizados cada frame |
| A2 | `data-testid="record"` con el récord (entero) |
| A3 | `data-testid="compartir"` botón `Compartir puntaje` |
| A4 | `data-testid="nueva-partida"` visible en `fin` |
| A5 | `DISENO.md` en español con ≥3 colores `#RRGGBB` |

## Criterios de aceptación (PRD §10)

1. Gate `npm install && npx tsc --noEmit && npm run build` limpio → R1, R2.
2. Motor exacto en modo manual → R3–R10.
3. Controles y pausa por foco → R5, R15.
4. Récord persistente → R18.
5. Tarjeta PNG → R17.
6. Plegado móvil, sin red ni errores de consola, `DISENO.md` → R14, R16.
7. HTML único desde `file://` → R2.

## Fuera de alcance
Audio, ranking, ajustes, cualquier función no listada en el PRD.
