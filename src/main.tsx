import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/700.css';
import './styles/index.css';
import Konva from 'konva';
import App from './App';
import { initPwa } from './pwa/pwa';

initPwa();
// روی گوشی‌ها وضوح ۳برابر رسم را بی‌دلیل سنگین می‌کند
Konva.pixelRatio = Math.min(2, window.devicePixelRatio || 1);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
