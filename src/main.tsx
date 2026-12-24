import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// No background data caching. Register only from the public, query-free home.
if (location.pathname === '/' && !location.search && location.origin === 'https://lok-snowy.vercel.app' && 'serviceWorker' in navigator) {
  const register = () => { void navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(() => {}); };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, {once:true});
}
