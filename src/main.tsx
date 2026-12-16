import { createRoot } from 'react-dom/client';
import './index.css';
import './theme/ui-style-v2.css';
import './theme/ui-style-v3.css';
import { App } from './App';
import { disableBrowserSuggestions } from './noBrowserSuggestions';
import './utils/uiStyle';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

disableBrowserSuggestions();
createRoot(rootEl).render(<App />);
