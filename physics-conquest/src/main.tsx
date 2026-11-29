import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/rajdhani/latin-500.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Dev-only hook for automated smoke tests.
if (import.meta.env.DEV) {
  void import('./game/store').then((m) => Object.assign(window, { __pc: m }));
  void import('./game/reducer').then((m) => Object.assign(window, { __pcr: m }));
}

// Offline support for the hosted build (service workers need http/https).
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
