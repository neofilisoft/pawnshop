import { createRoot } from 'react-dom/client';
import App from './App';
import './style.css';
import { installUiSfx } from './audio';
installUiSfx();
createRoot(document.getElementById('root')!).render(<App />);
