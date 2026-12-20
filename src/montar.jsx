import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// Popover nativo desde 2025; en navegadores más viejos se carga el polyfill solo si hace falta.
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) import('@oddbird/popover-polyfill')

export const montar = () => createRoot(document.getElementById('root')).render(<App />)
