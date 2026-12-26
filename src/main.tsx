import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { applySiteTheme, loadCachedSiteTheme } from './lib/theme.ts';
import './index.css';

const cachedTheme = loadCachedSiteTheme();
if (cachedTheme) {
  applySiteTheme(cachedTheme, false);
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
