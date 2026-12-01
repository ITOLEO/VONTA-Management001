import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyThemeChoice, readStoredTheme } from './utils/themePreference';

applyThemeChoice(readStoredTheme());

createRoot(document.getElementById('root')!).render(<App />);
