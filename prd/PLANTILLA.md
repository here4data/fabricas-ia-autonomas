# PRD NN FINAL: "<Nombre del producto>" (vN - Production Locked)

> Plantilla del programa de fábricas (desde el 3 dic 2026). Cada sección marcada **[obligatoria]** nació de un
> defecto real de una fase anterior. Si una sección no aplica, se escribe "No aplica" y la razón; no se borra.

## 1. Resumen ejecutivo y arquitectura [obligatoria]
- Qué es el producto, para quién y la acción principal en una frase.
- Stack exacto y fijado (versiones), sin dependencias de red en tiempo de ejecución.
- **Entrega como HTML único** [obligatoria]: el build debe poder empaquetarse en un solo HTML que funcione desde
  `file://` sin servidor (un solo bundle JS y un CSS, sin chunks por import dinámico, sin recursos externos; los JSON
  que la app lee por `fetch` viven en la raíz de `public/`). El orquestador empaqueta `dist/` y lo verifica
  (`fabricas/html_unico.py`); la fábrica no necesita plugins para eso.
  Si el producto no es web (backend, CLI, servicio local), se escribe "No aplica" y se declaran el comando de build y
  las carpetas que el producto crea al ejecutarse (por ejemplo, `data/`), que van en `runtime` de `fabrica.json`
  (PRD 06).
- **Hitos** [si el producto pasa de unos 25 criterios]: hitos entregables por separado, cada uno con sus criterios. La
  fábrica construye **un hito por corrida**; el PRD 06 (64 criterios) solo fue viable así.
- Si el stack fija un linter (por ejemplo `ruff==X`), el PRD fija también su configuración o acepta explícitamente
  las reglas por defecto de esa versión: ruff 0.17 trae activas UP, I, FURB, PLW, SIM y otras (PRD 06).

## 2. Estructura exacta de archivos
Árbol de `src/` con la responsabilidad de cada archivo.

## 3. Contratos de datos
Tipos TypeScript exactos. Validación de toda entrada externa (archivo cargado, `localStorage`, URL).

## 4. Motor determinista [obligatoria]
- Lógica pura separada de la vista (funciones sin efectos, testeables).
- **Semilla**: `?seed=<entero>` reemplaza todo azar de la app por un PRNG determinista (mulberry32). Sin `seed`, usa
  la semilla del día (`AAAAMMDD`) o `Math.random`, según el producto. La semilla vigente se expone en `data-seed`.
- Tiempo: todo lo que avance con el tiempo usa `requestAnimationFrame` con delta real y se puede pausar.

## 5. Especificación visual y UI/UX
- Paleta, tipografías y medidas que sí son requisito (o **Libertad visual**, ver §5.3).
- Textos literales de la interfaz (el evaluador los compara exactos).

### 5.1 Plegado móvil (390 x 844) [obligatoria]
Se escribe el orden de las filas, no "responsive". Ejemplo: "En < 768 px la barra se pliega en filas: (1) identidad
y fase; (2) transporte: play/pausa y velocidades; (3) scrubber a todo el ancho; (4) acción principal". Regla
verificable de la suite (criterio "Responsivo"): en 390 px ningún control visible sale del viewport ni de su
contenedor, ninguno se superpone con otro elemento con `data-testid` y ningún texto queda truncado. Los textos
dibujados en canvas caben completos en el canvas (medidos con `measureText`). PRD 02 y PRD 03 perdieron 12
reparaciones por no escribir esto.
Letra mínima: ningún texto de control baja de 12 px en 390 px. Si una palabra no cabe, se parte por sílabas
(`hyphens: auto` con `lang="es"`) antes de achicar la letra, y nunca deja una letra suelta en una línea. El PRD 05a
no lo decía: 5/8 rutas dejaron fichas de 8 a 11 px y una partió "contratació/n" en escritorio.

### 5.2 Escritorio (1440 x 900)
Distribución de columnas y alturas fijas que el evaluador mide.

### 5.3 Libertad visual (si aplica)
Qué decide la fábrica (personaje, tema, paleta, estilo, sonido) y qué no (contrato de pruebas, textos literales).
La fábrica documenta sus decisiones en `DISENO.md` (una página: concepto, paleta en hex, referencias propias).
Prohibido imitar marcas, personajes o el aspecto de un juego existente.

## 6. Artefacto para compartir [obligatoria]
- Imagen: PNG de tamaño exacto (p. ej. 1080 x 1080), nombre de archivo exacto, qué textos y valores lleva.
- Texto: formato exacto copiable al portapapeles (p. ej. grilla de emojis sin spoilers), con ejemplo literal.

## 7. Persistencia
Claves de `localStorage` exactas, formato y comportamiento si el valor guardado es inválido.

## 8. Datos precargados
Archivos en `public/` y su validación.

## 9. Contrato de pruebas (`ACEPTACION.md`) [obligatoria]
- Lista de `data-testid` y `data-*` observables con su significado exacto (estado, puntaje, velocidad…).
- Qué hace el evaluador: build con el gate, `dist/` servido en loopback sin red externa, Chromium en 1440x900 y
  390x844, criterios automáticos AC01…ACnn, revisión visual humana final.
- **Sin interfaz gráfica** (backend): `ACEPTACION.md` fija la interfaz mínima con la que el evaluador observa el
  producto: módulos y firmas que importa, cómo entra un dato y dónde queda la salida (tablas, archivos, formato JSON).
  Sin esa interfaz, los nombres internos "libres" del PRD hacen imposible una suite independiente (PRD 06, §3).

- **Cada regla de tiempo dice cuándo es observable** (p. ej. "la bala se descuenta al resolverse el disparo, en el tick
  siguiente"). Si el contrato se precisa después de escribir la suite, se vuelve a cotejar la suite (PRD 06).
- **Ningún criterio con números que el PRD no fije.** Si hace falta una magnitud (impulso, distancia), se escribe aquí con
  su unidad; si no, el criterio es relativo (PRD 06: umbral de flipper inventado por la suite).

## 10. Criterios de aceptación (Definition of Done)
Numerados, cada uno observable y con su forma de medirlo. Siempre incluye:
1. Gate `npm install && npx tsc --noEmit && npm run build` sin errores.
2. Sin solicitudes de red externas ni errores de consola.
3. Responsivo según §5.1.
4. Funciona como HTML único desde `file://`.
