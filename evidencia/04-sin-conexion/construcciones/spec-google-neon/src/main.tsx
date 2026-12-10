import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ControladorJuego } from './controller/gameController';
import './styles.css';

document.title = 'Sin Conexión | Runner';

const controller = new ControladorJuego();

const contenedor = document.getElementById('root');
if (contenedor) {
  createRoot(contenedor).render(
    <StrictMode>
      <App controller={controller} />
    </StrictMode>,
  );
}
