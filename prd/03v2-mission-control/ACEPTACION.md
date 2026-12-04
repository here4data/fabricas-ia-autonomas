# Contrato de interfaz observable · PRD 03 v2 "Mission Control — Cómo trabaja cada fábrica"

`PRD-03v2.md` es el contrato de producto y manda sobre este archivo. Este archivo solo fija cómo el evaluador
independiente observa la aplicación; no agrega funciones.

El evaluador construye con `npm install && npx tsc --noEmit && npm run build`, sirve `dist/` en un servidor local y lo
prueba en Chromium (escritorio 1440x900 y móvil 390x844) bloqueando toda solicitud fuera del origen local. Carga
réplicas propias con el selector de archivo y por arrastre, y usa el enlace compartible (§4.4) para fijar el estado.
`public/replays.json` es insumo: consérvalo sin cambios (el evaluador compara su contenido).

## Barra superior
- `data-testid="barra-superior"`.
- `data-testid="select-prd"`: `<select>`; `value` = `prd.id` elegido; una `<option>` por PRD del bundle.
- `data-testid="select-fabrica"`: `<select>`; `value` = `todas` o el `factory.id` elegido.
- `data-testid="btn-play"`: `data-estado="playing"` o `data-estado="paused"`.
- `data-testid="velocidad-1"`, `velocidad-2`, `velocidad-5`, `velocidad-10`: el activo con `aria-pressed="true"`, los
  demás `aria-pressed="false"`.
- `data-testid="scrubber"`: `<input type="range">` con `min=0`, `max=durationMs`, `step=1` y `value` = `timeMs`
  redondeado.
- `data-testid="reloj"`: su texto es solo `mm:ss` de `timeMs` (segundos truncados, minutos totales sin tope de 59).
- `data-testid="cargar-json"` (botón) e `data-testid="input-json"` (`<input type="file">`, puede estar oculto).
- `data-testid="alerta-json"`: un único elemento que existe solo mientras se muestra el banner de §3.3; contiene el
  mensaje exacto (puede tener además un botón de cerrar).
- `data-testid="copiar-enlace"` y `data-testid="descargar-recibo"`.

## Vista "todas" (`data-testid="vista-todas"`, existe solo en esa vista)
- `data-testid="carril-<factory.id>"` por réplica, en el orden de §4.3, con `data-etapa` = `activeStage` (vacío si
  `null`), `data-progreso` = `progreso` y `data-terminada="true|false"`. Clic abre la vista de esa fábrica.
- `data-testid="tabla-comparativa"` con `data-testid="fila-<factory.id>"`; cada fila tiene celdas
  `data-col="minutos|tokens|usd|curva|rechazos|resultado"` con el texto de §5.3 (solo el número; `curva` unida por
  ` → `).

## Vista de una fábrica (`data-testid="vista-fabrica"`, existe solo en esa vista)
- `data-testid="etapa-<stage.id>"` por etapa, con `data-estado="activa|hecha|pendiente"` y `data-cuenta` =
  `stageCounts[id]`; su texto contiene `stage.label` completo.
- `data-testid="paso-resumen"`, `paso-actor`, `paso-archivo` y `paso-comando`: existen siempre; su texto es
  exactamente `latest.summary`, `latest.actor`, `latest.filePath` y `latest.command` completos (vacío si no hay).
- KPIs con `data-valor` numérico exacto: `kpi-tokens` (entero), `kpi-usd` (2 decimales, punto), `kpi-archivos`,
  `kpi-reparaciones`, `kpi-fallos`, `kpi-rechazos`.
- `data-testid="log-eventos"` con un `data-testid="evento"` por elemento de `log`, en ese orden, con
  `data-evento-id` = `id`.
- `data-testid="resultado"`: texto `Aceptada` o `No aceptada`.
