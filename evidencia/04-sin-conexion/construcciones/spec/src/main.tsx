import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Controlador, type Juego } from './engine/controlador.ts';
import './index.css';

declare global {
  interface Window { __juego: Juego }
}

const controlador = new Controlador(window.location.search);
window.__juego = controlador.api();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App ctl={controlador} />
  </StrictMode>,
);
