# Reglas del experimento

Fijadas antes de correr cualquier fábrica. Valen igual para todas.

## 1. Mismo encargo
- Cada fábrica recibe el mismo PRD y su contrato de pruebas (`ACEPTACION.md`), sin pistas adicionales.
- Mismo stack obligatorio, mismo gate de compilación (`npm install && npx tsc --noEmit && npm run build`) y mismo tiempo máximo
  por sesión.
- Cada fábrica trabaja en un carril aislado: su propia carpeta, sin acceso a lo que hicieron las demás.

## 2. Una prueba que la fábrica no ve
- La suite de aceptación vive fuera del carril de la fábrica y se ejecuta sobre el paquete congelado, en un navegador fijado
  (Chromium en 1440×900 y 390×844), con la red externa bloqueada.
- **Sello previo:** la suite solo se usa si (a) una implementación de referencia pasa todos los criterios, (b) un producto
  vacío falla todos y (c) cada versión saboteada a propósito (mutante, una por criterio importante) hace fallar al menos uno.
- La huella de cada suite sellada se publica antes de los resultados (`SELLOS.md`).

## 3. Cómo se acepta
- **Verde dos veces seguidas** sobre exactamente el mismo código (se compara la huella del árbol del producto).
- **Revisión visual** de escritorio y móvil: solo rechaza lo que el PRD exige; lo demás queda como observación.
- Si falla, la fábrica recibe el mensaje exacto del criterio fallido y repara. Nunca recibe la suite.
- **Antes de dejar reparar, el fallo se coteja contra el PRD.** Si la prueba estaba mal (falsa alarma), se invalida esa
  evaluación, se corrige la suite, se vuelve a sellar y se registra en la bitácora.

## 4. Qué se mide
| Métrica | Fuente |
|---|---|
| Aceptada, intento en que pasó, reparaciones | historial del carril (`estado.json`) |
| Minutos activos (sin contar espera humana) | marcas de tiempo de cada sesión |
| Tokens y costo de referencia | lo que informa cada cliente (Copilot o Claude Code) |
| Intervenciones humanas | registro del operador, con motivo |
| Reintentos, rechazos visuales y fallas | evaluaciones y revisiones por candidato |

## 5. Qué no se hace
- No se cambia el PRD ni la suite con un experimento en curso; las lecciones van al siguiente PRD.
- No se usan API keys: todo corre con suscripciones de usuario.
- Nadie escribe código de producto a mano.
