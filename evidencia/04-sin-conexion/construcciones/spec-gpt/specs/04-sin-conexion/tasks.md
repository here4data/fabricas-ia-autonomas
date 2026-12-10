# Sin Conexión — tareas y verificación

| Estado | Tarea | Evidencia |
| --- | --- | --- |
| [x] | T01 Base compilable y salida relativa (R01). | Gate con código 0 y comprobación estática de `dist/`. |
| [x] | T02 Motor, semilla, aparición y colisión (R02–R03). | `npm test`: determinismo, subpasos, geometría, velocidad y aparición. |
| [x] | T03 Fases, entradas, modo manual y récord (R04–R05, R08). | `npm test`: transiciones consumidas, copias, reloj de reinicio y almacenamiento simulado. |
| [x] | T04 Dibujo, interfaz móvil y tarjeta (R06–R07). | `DISENO.md`, CSS y selectores del contrato; `npm test` comprueba la llamada de descarga con un canvas simulado. |
| [x] | T05 Verificar entrega (R01–R08). | Resultados locales y límites de verificación registrados a continuación. |

## Comandos ejecutados desde la raíz

1. `npm install && npx tsc --noEmit && npm run build` → código 0 en WSL. TypeScript no emitió errores. npm informó `up to date, audited 21 packages`, dos avisos de auditoría (`1 moderate, 1 high`) y un aviso de política sobre el script de esbuild. No se usó `npm audit fix --force` para no cambiar el stack fijado. Salida de Vite:

   ```text
   vite v5.4.21 building for production...
   ✓ 35 modules transformed.
   dist/index.html                   0.72 kB │ gzip:  0.47 kB
   dist/assets/index-6aeY1QrS.css    3.56 kB │ gzip:  1.41 kB
   dist/assets/index-BcAYSN-z.js   154.18 kB │ gzip: 50.53 kB
   ✓ built in 943ms
   ```

2. `npm test` → código 0: `tests 8`, `pass 8`, `fail 0`. Estas pruebas propias no usan el navegador ni la suite independiente.
3. `node --input-type=module` (comprobación estática por stdin con `node:vm` y el AST de TypeScript) → código 0:

   ```text
   dist/: index.html, assets/index-BcAYSN-z.js y assets/index-6aeY1QrS.css
   Rutas relativas, sin imports dinámicos; JS y CSS aptos para incrustar según comprobación estática.
   ```

## Pendiente del evaluador independiente

Comparación del motor a través de `window.__juego`; selectores y datos en DOM dibujado; teclado, clic, tacto y pausa por foco/visibilidad; persistencia y descarga PNG reales; plegado y DPR en las dimensiones fijadas; ausencia de solicitudes externas y errores de consola; apertura desde `file://` del HTML único generado por el orquestador. No se ejecutó el navegador de Windows ni se consultó su suite.
