import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadThemeChoice } from './theme/useTheme';
import { useBoard } from './store/board';
// Fonts are bundled with the app, so they also work offline and on school networks.
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/dm-sans/opsz.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import './theme/tokens.css';
import './ui/ui.css';
import './ui/home.css';
import './ui/landing.css';

useBoard.getState().setTheme(loadThemeChoice());

// Dev-only handles for poking the store and pipeline from the browser console.
if (import.meta.env.DEV) {
  void import('./store/pipeline').then(({ pipeline }) => {
    Object.assign(window, { __board: useBoard, __pipeline: pipeline });
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
