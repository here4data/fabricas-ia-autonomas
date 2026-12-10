import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Controlador } from './game/controlador.ts';
import './estilos.css';

const ctl = new Controlador(new URLSearchParams(window.location.search));
ctl.instalarApi();

createRoot(document.getElementById('root') as HTMLElement).render(<App ctl={ctl} />);
