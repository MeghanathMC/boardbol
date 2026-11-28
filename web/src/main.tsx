import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadThemeChoice } from './theme/useTheme';
import { useBoard } from './store/board';
import './theme/tokens.css';
import './ui/ui.css';

useBoard.getState().setTheme(loadThemeChoice());

// Dev-only handle for poking the store from the browser console.
if (import.meta.env.DEV) (window as unknown as { __board: typeof useBoard }).__board = useBoard;

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
