import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Route relative /api/* calls to VITE_API_URL in production (Vercel)
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
if (API_BASE_URL) {
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === 'string' && input.startsWith('/api')) {
      return originalFetch(`${API_BASE_URL}${input}`, init);
    }
    if (input instanceof Request && input.url) {
      const originPrefix = `${window.location.origin}/api`;
      if (input.url.startsWith(originPrefix)) {
        const rewrittenUrl = `${API_BASE_URL}${input.url.slice(window.location.origin.length)}`;
        return originalFetch(new Request(rewrittenUrl, input), init);
      }
    }
    return originalFetch(input, init);
  };
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
