import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './estilos.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('No se encontró la raíz del juego.');

createRoot(raiz).render(<App />);
