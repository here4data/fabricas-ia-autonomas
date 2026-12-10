import { createRoot } from 'react-dom/client';
import App from './App';
import './estilos.css';
import { Controlador, leerRecord } from './game/controlador';
import { leerSemilla } from './engine/runner';

const params = new URLSearchParams(window.location.search);
const manual = params.get('manual') === '1';
const controlador = new Controlador(leerSemilla(window.location.search), leerRecord(), manual);

declare global { interface Window { __juego: unknown } }
window.__juego = manual
  ? {
      estado: () => controlador.estado(),
      paso: (ms: number, entrada?: { saltar?: boolean; agachar?: boolean }) => controlador.avanzar(ms, entrada ?? {}),
      tecla: (nombre: string) => {
        if (nombre === 'saltar') controlador.saltar();
        else if (nombre === 'pausa') controlador.alternarPausa();
      },
    }
  : {
      estado: () => controlador.estado(),
      paso: () => {},
      tecla: () => {},
    };

createRoot(document.getElementById('root')!).render(<App c={controlador} />);
