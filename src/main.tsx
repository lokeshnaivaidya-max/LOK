import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// No background data caching. Register only from the public, query-free home.
if (location.pathname === '/' && !location.search && location.origin === 'https://lok-snowy.vercel.app' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(() => {});
  }, {once:true});
}
