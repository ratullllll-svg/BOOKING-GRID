import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const msg =
      event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
    if (/dynamically imported module|chunkloaderror|resizeobserver/i.test(msg)) {
      console.warn('Recovered from transient async event:', msg);
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary title="MERCHGRID Recovery">
    <App />
  </ErrorBoundary>
);
