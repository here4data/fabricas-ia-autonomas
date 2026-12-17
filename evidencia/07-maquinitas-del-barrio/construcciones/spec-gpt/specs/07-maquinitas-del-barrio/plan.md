# Plan de implementación

1. Implementar el reloj fijo, el PRNG, la entrada lógica y la superficie bitmap. Montar la carcasa, el escalado y los estados de la consola.
2. Modelar cada cartucho con estado, simulación y fixtures independientes del DOM; conectar dibujo y eventos de audio.
3. Integrar teclado, táctil, pausa, ayuda, síntesis, opciones y persistencia. Implementar el reto como una sesión 1J y un formato portable, no como un transporte de red.
4. Verificar con el gate exacto desde la raíz y con comprobaciones propias sin dependencias adicionales. Registrar salidas y separar lo no comprobado de la validación local.

TS estricto y Vite 5; un punto de entrada y ninguna carga dinámica. Las decisiones sobre ambigüedades se registran en `docs/DECISIONS.md`.
