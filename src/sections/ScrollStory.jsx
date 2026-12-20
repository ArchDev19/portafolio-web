import { useCallback, useEffect, useRef } from 'react'
import { secuencia } from '../content.js'
import Fuegos from './Fuegos.jsx'
import { bucle } from '../lib/bucle.js'
import { enCola } from '../lib/cola.js'
import { introCerrada, redLibre } from '../lib/intro.js'
import { useTextos } from '../lib/idioma.js'
import { useScrollProgress } from '../lib/useScrollProgress.js'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => t * t * (3 - 2 * t)
const range = (p, a, b) => clamp((p - a) / (b - a))

const nombre = (i) => `${secuencia.dir}f${String(i).padStart(3, '0')}.webp`
const QUITADOS = new Set(secuencia.quitados)
const ULTIMO = secuencia.total - 1
const VENTANA = 16 // cuadros que se mantienen decodificados alrededor del actual

// Parada del scroll por pantallas: cuando cada frase ya entró completa. Hay una frase por parada.
const N = secuencia.paradas.length
const stops = secuencia.paradas.map((_, k) => (k === N - 1 ? 1 : 0.03 + (0.94 / N) * (k + 0.74)))
const paradas = stops.map((v) => v.toFixed(4)).join(',')

// Avance del scroll -> cuadro del video. Cada parada cae en un cuadro limpio y entre paradas es lineal,
// así el personaje siempre se está moviendo en vez de quedarse pegado a un cuadro.
const puntos = [[0.02, 0], ...stops.map((v, k) => [v, secuencia.paradas[k]]), [1, ULTIMO]]
function cuadroDe(p) {
  if (p <= puntos[0][0]) return 0
  for (let k = 1; k < puntos.length; k++) {
    if (p <= puntos[k][0]) {
      const [p0, c0] = puntos[k - 1], [p1, c1] = puntos[k]
      return c0 + ((p - p0) / (p1 - p0 || 1)) * (c1 - c0)
    }
  }
  return ULTIMO
}

// Los cuadros no se piden hasta que la presentación cierra: antes, la red es para la portada.
let abierta = false
introCerrada.then(() => { abierta = true })

export default function ScrollStory() {
  const t = useTextos().personaje
  const section = useRef(null)
  const canvas = useRef(null)
  const cache = useRef(new Map()) // cuadro -> Image, sólo los cercanos al actual
  const base = useRef(0) // cuadro que pide el scroll
  const ultimo = useRef(0) // avance del scroll, 0 a 1
  const mostrado = useRef(-1)
  const quieto = useRef({ p: -1, desde: 0 })
  const beats = useRef([])
  const bar = useRef(null)

  const imagen = (k) => {
    let im = cache.current.get(k)
    if (!im && !abierta) return null
    if (!im) {
      im = new Image()
      im.decoding = 'async'
      im.src = nombre(k)
      cache.current.set(k, im)
    }
    return im.complete && im.naturalWidth ? im : null
  }

  // Dibuja el cuadro en `pos` (fracción) mezclando con el vecino, sin tocar los cuadros borrosos quitados.
  const pintar = useCallback((pos) => {
    const cv = canvas.current
    if (!cv) return
    pos = clamp(pos, 0, ULTIMO)
    // mantiene en memoria sólo una ventana de cuadros alrededor del actual
    const c0 = Math.round(pos)
    for (const k of cache.current.keys()) if (Math.abs(k - c0) > VENTANA + 6) cache.current.delete(k)
    for (let k = Math.max(0, c0 - VENTANA); k <= Math.min(ULTIMO, c0 + VENTANA); k++) if (!QUITADOS.has(k)) imagen(k)

    let i = Math.floor(pos)
    while (i > 0 && QUITADOS.has(i)) i--
    let j = Math.min(ULTIMO, Math.floor(pos) + 1)
    while (j < ULTIMO && QUITADOS.has(j)) j++
    const a = imagen(i)
    if (!a) return
    const ctx = cv.getContext('2d')
    ctx.clearRect(0, 0, cv.width, cv.height)
    if (j - i > 2) {
      // hueco de cuadros quitados: salta al más cercano en vez de mezclar dos poses distintas
      const cerca = imagen(pos - i < j - pos ? i : j) || a
      ctx.drawImage(cerca, 0, 0, cv.width, cv.height)
      return
    }
    ctx.drawImage(a, 0, 0, cv.width, cv.height)
    const f = (pos - i) / (j - i || 1)
    const b = f > 0.03 && j !== i ? imagen(j) : null
    if (b) { ctx.globalAlpha = f; ctx.drawImage(b, 0, 0, cv.width, cv.height); ctx.globalAlpha = 1 }
    mostrado.current = pos
  }, [])

  const render = useCallback((p) => {
    ultimo.current = p
    const vw = innerWidth, vh = innerHeight
    const mobile = vw < 820
    const pos = cuadroDe(p)
    base.current = pos
    if (quieto.current.p !== p) quieto.current = { p, desde: performance.now() }

    // el video ya trae el zoom: sólo se coloca el lienzo (a la derecha en escritorio, centrado en móvil)
    const cv = canvas.current
    if (cv) {
      const h = vh * (mobile ? 0.62 : 0.94)
      const w = (h * secuencia.w) / secuencia.h
      cv.style.width = w + 'px'
      cv.style.height = h + 'px'
      cv.style.left = (mobile ? (vw - w) / 2 : vw * 0.68 - w / 2) + 'px'
      cv.style.top = (mobile ? vh * 0.04 : (vh - h) / 2) + 'px'
      pintar(pos)
    }

    // frases: cada una ocupa un tramo del recorrido y entra palabra por palabra
    const n = N
    const a = 0.03, b = 0.97, slot = (b - a) / n
    beats.current.forEach((el, k) => {
      if (!el) return
      const local = (p - (a + slot * k)) / slot // 0..1 dentro de su tramo
      const isLast = k === n - 1
      const out = isLast ? 0 : range(local, 0.82, 1)
      const on = local > -0.05 && local < 1.05
      const visible = on || (isLast && local >= 1)
      el.style.visibility = visible ? 'visible' : 'hidden'
      if (!visible) return
      el.style.opacity = 1 - out
      el.style.transform = `translateY(${-out * 30}px)`
      ;[...el.firstElementChild.children].forEach((wd, j) => {
        const t = smooth(range(local, 0.05 + j * 0.035, 0.22 + j * 0.035))
        if (wd.dataset.t === String(t)) return // ya está en su sitio
        wd.dataset.t = t
        wd.style.opacity = t
        wd.style.transform = `translateY(${(1 - t) * 0.6}em)`
        wd.style.filter = t < 1 ? `blur(${(1 - t) * 6}px)` : 'none'
      })
    })
    if (bar.current) bar.current.style.transform = `scaleY(${p})`
  }, [])

  useScrollProgress(section, render)
  useEffect(() => { Promise.all([introCerrada, redLibre]).then(() => pintar(base.current)) }, [pintar])

  // Mientras la pantalla está a la vista, el personaje "respira": cuando el scroll se detiene en una frase
  // se mece unos cuadros de ida y vuelta, así nunca parece una imagen congelada.
  useEffect(() => {
    const el = section.current
    const r = bucle((ahora) => {
      const quietoMs = ahora - quieto.current.desde
      const k = smooth(clamp((quietoMs - 180) / 700))
      const mece = k * 2.4 * Math.sin((ahora / 1000) * ((Math.PI * 2) / 2.8))
      const pos = clamp(base.current + mece, 0, ULTIMO)
      if (Math.abs(pos - mostrado.current) > 0.02) pintar(pos)
    })
    const io = new IntersectionObserver(
      (es) => {
        const ve = es.some((x) => x.isIntersecting)
        if (ve && !matchMedia('(prefers-reduced-motion: reduce)').matches) r.correr()
        else r.parar()
        if (ve) pintar(base.current)
      },
      { rootMargin: '10% 0px' },
    )
    io.observe(el)
    return () => { io.disconnect(); r.parar() }
  }, [pintar])

  // Baja los cuadros que faltan mientras la persona está arriba: con Internet lento el personaje no se queda atrás.
  useEffect(() => enCola(async (viva) => {
    if (navigator.connection?.saveData) return
    const faltan = Array.from({ length: secuencia.total }, (_, k) => k).filter((k) => !QUITADOS.has(k))
    const bajar = async () => { while (viva() && faltan.length) await fetch(nombre(faltan.shift()), { priority: 'low' }).then((r) => r.blob()).catch(() => {}) }
    redLibre.then(() => { bajar(); bajar(); bajar() }) // sin await: la cola sigue con las demás secciones
  }), [])

  // Al cambiar de idioma las palabras son otras: se colocan donde va el scroll.
  useEffect(() => { render(ultimo.current) }, [t, render])

  return (
    <section className="story g-live" id="como-trabajo" tabIndex={-1} ref={section} data-paradas={paradas} style={{ height: `${N * 85 + 100}vh` }}>
      <div className="story-stage">
        <div className="story-glow" />
        <Fuegos personaje={canvas} />
        <canvas ref={canvas} width={secuencia.w} height={secuencia.h} role="img" aria-label={t.alt} />
        <div className="story-text">
          {t.frases.map((frase, k) => (
            <div className="beat" key={frase} ref={(el) => (beats.current[k] = el)}>
              <p className="beat-texto">
                {frase.split(' ').map((word, j) => (
                  <span className="w" key={j}>{word} </span>
                ))}
              </p>
            </div>
          ))}
        </div>
        <div className="story-rail" aria-hidden="true"><span ref={bar} /></div>
      </div>
    </section>
  )
}
