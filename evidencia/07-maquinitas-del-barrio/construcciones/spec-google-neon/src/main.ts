import './estilos/consola.css';
import type { MaquinitasAPI } from './nucleo/tipos';
import { ConsolaApp } from './consola/app';

declare global {
  interface Window {
    __maquinitas: MaquinitasAPI;
  }
}

const app = new ConsolaApp();
window.__maquinitas = app.crearApi();
