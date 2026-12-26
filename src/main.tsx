import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __MERCHGRID_MOUNTED__?: boolean;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const msg =
      event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
    if (/dynamically imported module|chunkloaderror|resizeobserver/i.test(msg)) {
      console.warn('Recovered from transient async event:', msg);
    }
  });

  // Handle stale hashed chunks after a new deploy without leaving a blank white screen
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'merchgrid_chunk_reload_at';
      const prev = Number(sessionStorage.getItem(key) || '0');
      const now = Date.now();
      if (!prev || now - prev > 15000) {
        event.preventDefault();
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    } catch {
      // Fall through to ErrorBoundary recovery UI
    }
  });
}

const rootEl = document.getElementById('root');
if (rootEl) {
  window.__MERCHGRID_MOUNTED__ = true;
  createRoot(rootEl).render(
    <ErrorBoundary title="MERCHGRID Recovery">
      <App />
    </ErrorBoundary>
  );
}
