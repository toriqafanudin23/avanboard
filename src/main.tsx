import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/tokens.css';
import './ui/base.css';
import { App } from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('Elemen root tidak ditemukan di index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
