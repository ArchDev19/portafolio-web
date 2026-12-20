import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { perfil } from '../content.js'
import { useIdioma, useTextos } from '../lib/idioma.js'
import { isMotionPaused, useAutoMotion, useMotionPaused } from '../lib/motion.js'
import { introFuera, piezaLista, turnoCarnet } from '../lib/intro.js'
import { ruta } from '../lib/ruta.js'

const Lanyard = lazy(() => turnoCarnet.then(() => import('./Lanyard.jsx')))

// Si el navegador no puede crear WebGL, el carnet 3D desaparece y el resto de la página sigue en pie.
class SinWebGL extends Component {
  state = { roto: false }
  static getDerivedStateFromError() { return { roto: true } }
  componentDidCatch() { piezaLista('carnet') }
  render() { return this.state.roto ? null : this.props.children }
}

// Fondo del hero: el efecto que repartió la skill de taste (effects.mjs pick → painterly-landscape),
// montado con su propio fx.js desde public/assets/kit, como pide la skill.
const FX_URL = ruta('assets/kit/effects/fx.js')
const FX_SEED = 156778
const FX_PARAMS = { horizon: 0.56, side: 1, hillY: 0.14, blur: 0.72, brush: 0.62, grain: 0.035, drift: 0.09, calm: 0.62, calmX: 0.28, calmY: 0.46 }

function HeroGround() {
  const ref = useRef(null)
  const ctl = useRef(null)
  const paused = useMotionPaused()

  useEffect(() => {
    let dead = false
    let phoneTimer = 0
    import(/* @vite-ignore */ new URL(FX_URL, location.origin).href)
      .then(async (mod) => {
        const fx = mod.default ?? mod
        if (dead || !ref.current) return
        const c = await fx.mount(ref.current, 'painterly-landscape', { seed: FX_SEED, params: FX_PARAMS })
        if (dead) return c.destroy()
        ctl.current = c
        if (isMotionPaused()) c.pause()
        // En un teléfono el efecto queda quieto después del primer cuadro (perf.md de la skill).
        if (matchMedia('(max-width: 819px)').matches) phoneTimer = setTimeout(() => c.pause(), 1200)
      })
      .catch(() => { /* sin efecto: queda el degradado CSS de .hero */ })
      .finally(() => piezaLista('fondo'))
    return () => {
      dead = true
      clearTimeout(phoneTimer)
      ctl.current?.destroy()
      ctl.current = null
    }
  }, [])

  useEffect(() => {
    const c = ctl.current
    if (!c || matchMedia('(max-width: 819px)').matches) return
    if (paused) c.pause()
    else c.resume()
  }, [paused])

  return <div className="hero-ground" ref={ref} aria-hidden="true" />
}

// "Archye" con colores líquidos: cada letra comparte un mismo degradado animado
// (se mide su posición para que el color fluya continuo de una letra a otra).
function LiquidName({ text }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    const measure = () => {
      el.style.setProperty('--W', `${el.offsetWidth}px`)
      el.querySelectorAll('.ltr').forEach((l) => l.style.setProperty('--x', `${l.offsetLeft}px`))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [])
  return (
    <span className="hero-name" ref={ref} aria-hidden="true">
      {[...text].map((ch, i) => (
        <span className="ltr" key={i} style={{ '--i': i }}>{ch}</span>
      ))}
    </span>
  )
}

// Máquina de escribir: escribe letra por letra con un fundido suave, sostiene la frase,
// la desvanece y pasa a la siguiente. Pausada o con movimiento reducido, deja la frase completa.
function Typewriter({ yo, frases, activo, delay = 1150 }) {
  const auto = useAutoMotion()
  const [started, setStarted] = useState(false)
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  const [fading, setFading] = useState(false)
  const full = frases[i]

  useEffect(() => {
    if (!auto || started) return
    let t, vivo = true
    introFuera.then(() => { if (vivo) t = setTimeout(() => setStarted(true), delay) })
    return () => { vivo = false; clearTimeout(t) }
  }, [auto, started, delay])

  useEffect(() => {
    if (!auto || !started || !activo) return
    let t
    if (fading) {
      t = setTimeout(() => {
        setFading(false)
        setN(0)
        setI((k) => (k + 1) % frases.length)
      }, 460)
    } else if (n < full.length) {
      t = setTimeout(() => setN(n + 1), n === 0 ? 240 : 34 + Math.random() * 48)
    } else {
      t = setTimeout(() => setFading(true), 2300)
    }
    return () => clearTimeout(t)
  }, [auto, started, activo, n, fading, full, frases.length])

  const shown = !auto ? full : started ? full.slice(0, n) : ''
  return (
    <p className="typer">
      <span className="sr-only">{yo} {frases.join(' ')}</span>
      <span className="typer-line enter" style={{ '--d': '760ms' }} aria-hidden="true">
        <span className="typer-yo">{yo}</span>{' '}
        <span className={`typer-text${fading ? ' is-fading' : ''}`}>
          {auto && started
            ? [...shown].map((c, k) => (
                <span className="ch" key={`${i}-${k}`}>{c}</span>
              ))
            : shown}
        </span>
        <span className="caret" />
      </span>
    </p>
  )
}

// El carnet 3D (WebGL y físicas) y las animaciones del texto solo trabajan mientras están en pantalla.
function useEnPantalla() {
  const ref = useRef(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.intersectionRatio >= 0.05), { threshold: [0, 0.05] })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return [ref, visible]
}

export default function Hero() {
  const t = useTextos(), p = t.portada
  const idioma = useIdioma()
  const [carnet, activo] = useEnPantalla()
  const [texto, textoVisible] = useEnPantalla()
  return (
    <section className="hero" id="inicio" data-pantalla tabIndex={-1} aria-labelledby="hero-h">
      <HeroGround />
      <div className={`hero-copy${textoVisible ? '' : ' is-fuera'}`} ref={texto}>
        <h1 id="hero-h" className="hero-title">
          <span className="sr-only">{p.hola} {perfil.nombre}</span>
          <span className="hero-hello enter" style={{ '--d': '80ms' }} aria-hidden="true">{p.hola}</span>
          <LiquidName text={perfil.nombre} />
        </h1>
        <Typewriter key={idioma} yo={p.yo} frases={p.maquina} activo={textoVisible} />
        <p className="hero-lead enter" style={{ '--d': '1080ms' }}>
          {p.entrada}
        </p>
        <pre className="term enter" style={{ '--d': '1140ms' }} aria-label={p.terminal}>
          <span className="term-p">$</span> whoami{'\n'}
          <span className="term-o">backend developer @ Jenny-Hires · {perfil.ubicacion}</span>
        </pre>
        <div className="hero-actions enter" style={{ '--d': '1200ms' }}>
          <a className="btn" href="#proyectos">{p.proyectos}</a>
          <ul className="hero-social" aria-label={p.perfiles}>
            <li>
              <a className="hero-ic" href={perfil.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn (${t.otraPestana})`}>
                <img src={ruta('assets/icons/linkedin-icon.svg')} alt="" width="22" height="22" />
              </a>
            </li>
            <li>
              <a className="hero-ic hero-ic--gh" href={perfil.github} target="_blank" rel="noopener noreferrer" aria-label={`GitHub (${t.otraPestana})`}>
                <img src={ruta('assets/icons/github.svg')} alt="" width="22" height="22" />
              </a>
            </li>
            <li>
              <a className="hero-ic hero-cv" href={perfil.cv} download>
                <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                  <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p.cv}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="hero-card" ref={carnet}>
        <SinWebGL>
          <Suspense fallback={null}>
            <Lanyard foto={ruta('assets/fotos/carnet.webp')} lineas={p.carnet} activo={activo} />
          </Suspense>
        </SinWebGL>
        <p className="hero-hint">{p.pista}</p>
      </div>
    </section>
  )
}
