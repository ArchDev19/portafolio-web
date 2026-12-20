import './fuentes.css'
import './styles.css'
import { abrirPagina, entradaLista } from './lib/intro.js'

// React, la página y las escenas 3D se descargan mientras el logo aparece (vite.config.js las anuncia en el HTML),
// pero se ejecutan después: cargar y animar a la vez era lo que congelaba la presentación.
entradaLista
  .then(() => import('./montar.jsx'))
  .then(({ montar }) => { montar(); return abrirPagina() })
