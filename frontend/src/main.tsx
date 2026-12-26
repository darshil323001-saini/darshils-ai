import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { App } from './App';
import { ErrorBoundary, SilentBoundary } from './components/ErrorBoundary';
import './index.css';

declare global {
  interface Window {
    __AUREVIA_MOUNTED__?: boolean;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
        <SilentBoundary name="analytics">
          <Analytics />
        </SilentBoundary>
      </ErrorBoundary>
    </StrictMode>,
  );
  window.__AUREVIA_MOUNTED__ = true;
}
