import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { crearControlador, parseSemilla } from './game/controller.ts';
import type { Entrada, Estado } from './engine/runner.ts';
import { guardarRecord, leerRecord } from './game/storage.ts';
import './styles.css';

const params = new URLSearchParams(window.location.search);
const manual = params.get('manual') === '1';
const controlador = crearControlador({
  semilla: parseSemilla(window.location.search, Date.now()),
  manual,
  record: leerRecord(),
  persistir: guardarRecord,
});

declare global {
  interface Window {
    __juego: {
      estado(): Estado;
      paso(ms: number, entrada?: Entrada): void;
      tecla(nombre: string): void;
    };
  }
}

window.__juego = {
  estado: () => controlador.estado(),
  paso: (ms, entrada) => controlador.paso(ms, entrada),
  tecla: (nombre) => controlador.tecla(nombre),
};

createRoot(document.getElementById('root') as HTMLElement).render(<App controlador={controlador} />);
