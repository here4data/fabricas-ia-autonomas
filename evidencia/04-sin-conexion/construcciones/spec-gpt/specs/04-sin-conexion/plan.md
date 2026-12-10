# Sin Conexión — plan de implementación

1. **Base (R01):** Vite con rutas relativas y sin precarga de módulos; entrada React única, CSS local, compilación TypeScript estricta.
2. **Simulación (R02–R03):** `runner.ts` conserva estado público y datos internos inmutables de aparición; `random.ts` avanza mulberry32 sin mutación externa. Cubrir la simulación con pruebas propias ejecutadas desde Node, sin dependencias de prueba.
3. **Integración (R04–R05, R08):** controlador de fases y reloj con un avance compartido por `requestAnimationFrame` y la API manual; separación del estado de pulsaciones, presentación y almacenamiento. Limpiar entradas en cambios de fase y gestos cancelados.
4. **Presentación (R06–R07):** paisaje y figuras dibujados por código en canvas, HUD y mensajes en HTML, composición móvil en filas, tarjeta PNG independiente con texto local. Documentar la propuesta visual.
5. **Entrega:** ejecutar desde la raíz el gate exacto, pruebas propias y comprobaciones de forma del build; distinguir esas evidencias de la aceptación independiente en Chromium Windows y el empaquetado oficial.
