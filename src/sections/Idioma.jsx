import { useRef } from 'react'
import { IDIOMAS, setIdioma, useIdioma, useTextos } from '../lib/idioma.js'

// Selector de idioma del menú: un botón con el idioma actual y un popover nativo con los tres.
export default function Idioma() {
  const t = useTextos()
  const actual = useIdioma()
  const lista = useRef(null)
  const elegir = (id) => {
    lista.current.hidePopover?.()
    setIdioma(id)
  }
  return (
    <div className="nav-idioma">
      <button className="nav-idioma-btn" type="button" popoverTarget="nav-idiomas" aria-label={`${t.nav.idioma}: ${IDIOMAS.find((i) => i.id === actual).nombre}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
          <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M3.5 12h17M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5S9.6 5.9 12 3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        </svg>
        <span aria-hidden="true">{IDIOMAS.find((i) => i.id === actual).corto}</span>
      </button>
      <ul id="nav-idiomas" className="nav-idiomas" popover="auto" ref={lista}>
        {IDIOMAS.map((i) => (
          <li key={i.id}>
            <button type="button" lang={i.html} aria-pressed={i.id === actual} onClick={() => elegir(i.id)}>{i.nombre}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
