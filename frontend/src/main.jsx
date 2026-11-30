import ErrorBoundary from './component/ErrorBoundary';
import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css';
import App from './App';
import './responsive.css';
import './fluid-layouts.css';
import './screen-layouts.css';
import './component/navigation/Navigation.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </React.StrictMode>,
)

// Fall back locally when old catalog image hosts remove or block an asset.
document.addEventListener('error', event => {
  const target = event.target;
  if (target instanceof HTMLImageElement && !target.dataset.fallback) {
    target.dataset.fallback = 'true';
    target.src = '/image-placeholder.svg';
  }
}, true);
