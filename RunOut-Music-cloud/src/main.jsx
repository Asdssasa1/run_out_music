import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { ArchiveProvider } from './context/Archive.jsx';
import { PlayerProvider } from './context/Player.jsx';
import { SettingsProvider } from './context/Settings.jsx';
import { UIProvider } from './context/UI.jsx';
import './index.css';

// Routing lives in the URL hash (/#/release/ROM-0001), so Cloudflare Pages only ever serves
// index.html and no _redirects rule is needed. Old path-style links (/release/ROM-0001, e.g. from
// labels printed with the first demo version) are rewritten to the hash form before rendering.
if (window.location.pathname !== '/' && !window.location.pathname.endsWith('/index.html')) {
  const target = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.history.replaceState(null, '', `/#${target}`);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <SettingsProvider>
        <UIProvider>
          <ArchiveProvider>
            <PlayerProvider>
              <App />
            </PlayerProvider>
          </ArchiveProvider>
        </UIProvider>
      </SettingsProvider>
    </HashRouter>
  </React.StrictMode>,
);
