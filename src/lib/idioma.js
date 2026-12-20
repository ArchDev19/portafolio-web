import { useSyncExternalStore } from 'react'
import es from '../textos/es.js'
import en from '../textos/en.js'
import pt from '../textos/pt.js'

// Los textos viven en src/textos/. index.html ya eligió el idioma antes del primer cuadro:
// ?lang= en el enlace, lo que la persona escogió antes, los idiomas de su navegador o, si ninguno coincide, inglés.
export const IDIOMAS = [
  { id: 'es', html: 'es', corto: 'ES', nombre: 'Español' },
  { id: 'en', html: 'en', corto: 'EN', nombre: 'English' },
  { id: 'pt', html: 'pt-BR', corto: 'PT', nombre: 'Português (Brasil)' },
]
const TEXTOS = { es, en, pt }
const raiz = document.documentElement
const subs = new Set()
let actual = raiz.lang.slice(0, 2)
if (!TEXTOS[actual]) actual = 'en'

function aplicar() {
  raiz.lang = IDIOMAS.find((i) => i.id === actual).html
  document.title = TEXTOS[actual].titulo
  document.querySelector('meta[name="description"]')?.setAttribute('content', TEXTOS[actual].descripcion)
}
aplicar()

export function setIdioma(id) {
  if (!TEXTOS[id] || id === actual) return
  actual = id
  try { localStorage.setItem('idioma', id) } catch { /* sin almacenamiento */ }
  const url = new URL(location)
  if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); history.replaceState(history.state, '', url) }
  aplicar()
  subs.forEach((fn) => fn())
}

const suscribir = (fn) => { subs.add(fn); return () => subs.delete(fn) }
export const useIdioma = () => useSyncExternalStore(suscribir, () => actual)
export const useTextos = () => TEXTOS[useIdioma()]
