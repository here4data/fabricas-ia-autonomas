import { Hub } from './core/hub.ts';
import './style.css';

window.__arcade = new Hub(new URLSearchParams(location.search)).observable();
