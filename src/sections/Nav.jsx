import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { perfil } from '../content.js'
import { enCola } from '../lib/cola.js'
import { useTextos } from '../lib/idioma.js'
import { setMotionPaused, useMotionPaused } from '../lib/motion.js'
import Idioma from './Idioma.jsx'

// Sus nombres están en src/textos/ (secciones).
export const SECCIONES = ['sobre-mi', 'como-trabajo', 'stack', 'agentes', 'algoritmos', 'proyectos', 'curriculum']

// Mapa de desplazamiento para la refracción del vidrio: cerca del borde de la píldora
// el fondo se dobla hacia afuera, como el canto de un vidrio grueso. Rojo = x, verde = y.
// Es un degradado suave: se calcula a la mitad del tamaño y el filtro lo estira.
function refractionMap(w, h, edge) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const img = g.createImageData(w, h)
  const d = img.data
  const r = h / 2
  const core = Math.max(0, w / 2 - r)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2
      const py = y + 0.5 - h / 2
      let nx = px - Math.max(-core, Math.min(core, px))
      let ny = py
      const len = Math.hypot(nx, ny) || 1
      const t = Math.min(1, Math.max(0, 1 - (r - len) / edge))
      const s = t * t * (3 - 2 * t)
      nx /= len
      ny /= len
      const i = (y * w + x) * 4
      d[i] = 128 + nx * s * 127
      d[i + 1] = 128 + ny * s * 127
      d[i + 2] = 128
      d[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

// backdrop-filter: url() solo dibuja en Chromium; el resto se queda con el vidrio esmerilado.
const canRefract = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.userAgentData?.brands?.some((b) => /Chromium/i.test(b.brand)) &&
  CSS.supports('backdrop-filter', 'blur(1px)')

export default function Nav() {
  const t = useTextos()
  const header = useRef(null)
  const glass = useRef(null)
  const list = useRef(null)
  const paused = useMotionPaused()
  const [lens, setLens] = useState(null)

  // Ancho o angosto: se mide si la fila cabe, sin breakpoints fijos (guía navbar).
  useLayoutEffect(() => {
    const h = header.current, inner = glass.current, ul = list.current
    let wide = null
    let lastWidth = 0
    let ultimo = ''
    const sync = () => {
      const width = h.clientWidth
      if (wide === false && width <= lastWidth && ultimo === document.documentElement.lang) return
      ultimo = document.documentElement.lang
      lastWidth = width
      const wasOpen = ul.matches(':popover-open')
      h.classList.add('is-measuring', 'is-wide')
      const fits = inner.scrollWidth <= inner.clientWidth + 1
      h.classList.toggle('is-wide', fits)
      requestAnimationFrame(() => h.classList.remove('is-measuring'))
      if (fits === wide) return
      wide = fits
      if (fits) ul.removeAttribute('popover')
      else {
        ul.setAttribute('popover', 'auto')
        if (wasOpen) ul.showPopover()
      }
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(h)
    ro.observe(ul)
    document.fonts?.ready.then(sync)
    return () => ro.disconnect()
  }, [t])

  // Sección actual: CSS nativo (scroll-target-group) donde existe, IntersectionObserver si no.
  useEffect(() => {
    const ul = list.current
    const links = [...ul.querySelectorAll('a')]
    let last = -1
    const setCurrent = (id) => {
      links.forEach((a, i) => {
        const on = !!id && a.hash === `#${id}`
        a.classList.toggle('target-current', on)
        if (on) {
          a.setAttribute('aria-current', 'true')
          if (i !== last) {
            ul.dataset.dir = i > last ? 'fwd' : 'back'
            last = i
          }
        } else a.removeAttribute('aria-current')
      })
      if (!id) last = -1
    }

    if (CSS.supports('scroll-target-group: auto')) {
      let raf = 0
      const read = () => {
        raf = 0
        const cur = ul.querySelector('a:target-current')
        setCurrent(cur ? cur.hash.slice(1) : null)
      }
      const onScroll = () => { if (!raf) raf = requestAnimationFrame(read) }
      read()
      addEventListener('scroll', onScroll, { passive: true })
      addEventListener('scrollend', read)
      return () => {
        removeEventListener('scroll', onScroll)
        removeEventListener('scrollend', read)
        cancelAnimationFrame(raf)
      }
    }

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id === 'inicio' ? null : e.target.id)),
      { rootMargin: '-50% 0px -50% 0px' },
    )
    ;['inicio', ...SECCIONES].forEach((id) => {
      const s = document.getElementById(id)
      if (s) io.observe(s)
    })
    return () => io.disconnect()
  }, [])

  // Refracción del borde: se recalcula cuando cambia el tamaño de la píldora.
  useEffect(() => {
    if (!canRefract()) return
    const el = glass.current
    let espera = 0, hecho = ''
    const build = () => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight)
      if (!w || !h || hecho === `${w}x${h}`) return
      hecho = `${w}x${h}`
      setLens({ w, h, map: refractionMap(Math.round(w / 2), Math.round(h / 2), Math.min(22, h * 0.42) / 2) })
    }
    const ro = new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(build, 120) })
    const soltar = enCola(() => { build(); ro.observe(el) })
    return () => { soltar(); ro.disconnect(); clearTimeout(espera) }
  }, [])

  // Brillo especular que sigue al puntero (solo con mouse).
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return
    const el = glass.current
    const move = (e) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    el.addEventListener('pointermove', move)
    return () => el.removeEventListener('pointermove', move)
  }, [])

  const closeMenu = () => {
    const ul = list.current
    if (ul.matches(':popover-open')) ul.hidePopover()
  }

  return (
    <header className="nav" ref={header}>
      {lens && (
        <svg className="nav-defs" aria-hidden="true" width="0" height="0">
          <filter id="nav-lens" x="0" y="0" width={lens.w} height={lens.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={lens.map} x="0" y="0" width={lens.w} height={lens.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="-46" xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feGaussianBlur in="bent" stdDeviation="0.9" />
          </filter>
        </svg>
      )}
      <div className={`nav-glass${lens ? ' is-refracting' : ''}`} ref={glass}>
        <a className="nav-brand" href="#inicio">{perfil.nombre}</a>
        <nav className="nav-links" aria-label={t.nav.etiqueta}>
          <button className="nav-menu-btn" type="button" popoverTarget="nav-menu" aria-controls="nav-menu">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
              <path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>{t.nav.menu}</span>
          </button>
          <ul id="nav-menu" className="nav-menu" ref={list}>
            {SECCIONES.map((id) => (
              <li key={id}>
                <a href={`#${id}`} onClick={closeMenu}>{t.secciones[id]}</a>
              </li>
            ))}
          </ul>
        </nav>
        <Idioma />
        <button
          className="nav-motion" type="button" onClick={() => setMotionPaused(!paused)}
          aria-label={paused ? t.nav.reanudar : t.nav.pausar} title={paused ? t.nav.reanudar : t.nav.pausar}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
            {paused ? <path d="M8 5.5v13l11-6.5z" fill="currentColor" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />}
          </svg>
        </button>
      </div>
    </header>
  )
}
