import { useEffect, useRef, useState } from 'react'
import { lenguajes } from '../content.js'
import { bucle } from '../lib/bucle.js'
import { enCola } from '../lib/cola.js'
import { useTextos } from '../lib/idioma.js'
import { pintarLogo } from '../lib/logo3d.js'
import { isMotionPaused, onMotionChange } from '../lib/motion.js'
import { ruta } from '../lib/ruta.js'
import AgujeroNegro from './AgujeroNegro.jsx'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const N = lenguajes.length
const W_AUTO = 0.3 // rad/s: giro automático
const frameworksDe = (l) => l.frameworks.map((f) => f.nombre).join(', ')

function Logo3D({ it }) {
  const caja = useRef(null)
  useEffect(() => enCola(() => pintarLogo(caja.current, it)), [it])
  return <span className={`logo3d${it.wide ? ' logo3d--wide' : ''}`} ref={caja} aria-hidden="true" />
}

// Los lenguajes giran como un planeta alrededor del logo: sólo perspectiva, para que se sienta un cilindro.
// Giran solos; arrastrar o hacer clic en uno les da impulso y luego vuelven a su ritmo.
export default function Orbita() {
  const t = useTextos().stack
  const root = useRef(null)
  const items = useRef([])
  const [activo, setActivo] = useState(null)
  const est = useRef({ th: 0, w: W_AUTO, hover: -1, drag: null, vivo: false, R: 300 })

  useEffect(() => {
    const el = root.current
    const s = est.current
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches
    let ultimo = 0

    const colocar = () => {
      const R = s.R
      for (let i = 0; i < N; i++) {
        const li = items.current[i]
        if (!li) continue
        const a = s.th + (i * Math.PI * 2) / N
        const c = Math.cos(a), sn = Math.sin(a) // sn > 0: delante del logo
        const persp = 1 / (1 - sn * 0.27)
        const x = c * R * persp
        const y = sn * R * 0.26 * persp - R * 0.04
        const prof = (sn + 1) / 2
        li.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${persp.toFixed(3)})`
        li.style.opacity = (0.28 + 0.72 * prof).toFixed(3)
        const z = Math.round(prof * 100)
        if (li.z !== z) li.style.zIndex = li.z = z
        // de frente al centro, de canto en los lados: el giro de un cilindro
        li.firstElementChild.style.transform = `rotateY(${(-c * 62).toFixed(1)}deg)`
      }
    }

    const b = bucle((ts) => {
      const dt = Math.min(0.05, (ts - ultimo) / 1000 || 0.016)
      ultimo = ts
      if (!s.drag) {
        const dir = Math.sign(s.w) || 1
        const objetivo = (s.hover >= 0 ? 0.08 : W_AUTO) * dir
        // el impulso se apaga solo; al pasar el cursor por un lenguaje frena para poder leerlo
        s.w += (objetivo - s.w) * (1 - Math.exp(-dt * (s.hover >= 0 ? 2.6 : 0.75)))
        s.th += s.w * dt
      }
      colocar()
    })
    const sincronizar = () => {
      if (s.vivo && !reducir && !isMotionPaused()) { ultimo = performance.now(); b.correr() } else b.parar()
    }

    const io = new IntersectionObserver(
      ([e]) => {
        s.vivo = e.intersectionRatio >= 0.05
        sincronizar()
      },
      { threshold: [0, 0.05] },
    )
    io.observe(el)
    const ro = new ResizeObserver(([e]) => {
      const { width: W, height: H } = e.contentRect
      if (!W) return
      s.R = clamp(Math.min(W * 0.37, H * 0.5), 130, 520)
      colocar()
    })
    const soltar = onMotionChange(sincronizar)
    ro.observe(el)
    return () => { io.disconnect(); ro.disconnect(); soltar(); b.parar() }
  }, [])

  // impulso: hacia dónde empujar según el lado en que está el lenguaje
  const empujar = (i, fuerza = 4.4) => {
    const s = est.current
    const a = s.th + (i * Math.PI * 2) / N
    const lado = Math.cos(a) > 0.08 ? -1 : 1
    s.w = clamp(s.w + lado * fuerza, -11, 11)
  }

  const abajo = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    const s = est.current
    s.drag = { x: e.clientX, t: performance.now(), movido: 0, v: 0, objetivo: e.target.closest('[data-i]') }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const mueve = (e) => {
    const s = est.current, d = s.drag
    if (!d) return
    const dx = e.clientX - d.x
    const ahora = performance.now(), dt = Math.max(1, ahora - d.t) / 1000
    d.movido += Math.abs(dx)
    if (d.movido > 6) {
      const dth = (-dx / s.R) * 1.15
      s.th += dth
      d.v += (dth / dt - d.v) * 0.45
    }
    d.x = e.clientX; d.t = ahora
  }
  const arriba = () => {
    const s = est.current, d = s.drag
    if (!d) return
    s.drag = null
    if (d.movido > 6) s.w = clamp(d.v, -11, 11) // lo soltaron con velocidad: sigue girando
    else if (d.objetivo) empujar(Number(d.objetivo.dataset.i)) // un toque sobre un lenguaje: lo impulsa
  }

  const teclas = (e) => {
    if (e.key === 'ArrowRight') { est.current.w = clamp(est.current.w - 4, -11, 11); e.preventDefault() }
    if (e.key === 'ArrowLeft') { est.current.w = clamp(est.current.w + 4, -11, 11); e.preventDefault() }
  }

  return (
    <div className="orbita" ref={root}>
      <AgujeroNegro />
      <div className="orbita-escena" onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba}>
        <span className="orbita-logo"><img src={ruta('assets/logo/archdev-marca.svg')} alt="ArchDev" width="200" height="200" draggable="false" /></span>
        <ul className="orbita-anillo" aria-label={t.lenguajes} onKeyDown={teclas}>
          {lenguajes.map((l, i) => (
            <li
              key={l.lenguaje.nombre}
              className="orbita-item"
              data-i={i}
              ref={(el) => (items.current[i] = el)}
              tabIndex={0}
              aria-label={`${l.lenguaje.nombre}: ${frameworksDe(l)}`}
              onPointerEnter={() => { est.current.hover = i; setActivo(l) }}
              onPointerLeave={() => { if (est.current.hover === i) est.current.hover = -1; setActivo((a) => (a === l ? null : a)) }}
              onFocus={() => { est.current.hover = i; setActivo(l) }}
              onBlur={() => { est.current.hover = -1; setActivo(null) }}
            >
              <Logo3D it={l.lenguaje} />
              <span className="orbita-nombre" aria-hidden="true">{l.lenguaje.nombre}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="car-info" aria-live="polite">
        {activo && (
          <>
            <span className="car-info-name">{activo.lenguaje.nombre}</span>
            <ul className="car-fw">
              {activo.frameworks.map((f) => (
                <li key={f.nombre}>
                  {f.src && <img className={f.ink ? 'is-ink' : ''} src={f.src} alt="" width="20" height="20" />}
                  {!f.wordmark || !f.src ? f.nombre : <span className="sr-only">{f.nombre}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
