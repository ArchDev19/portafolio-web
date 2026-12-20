import { useCallback, useEffect, useRef } from 'react'
import { bucle } from '../lib/bucle.js'
import { useIdioma, useTextos } from '../lib/idioma.js'
import Cielo from './Cielo.jsx'
import { useScrollProgress } from '../lib/useScrollProgress.js'
import { isMotionPaused, prefersReducedMotion } from '../lib/motion.js'

// Línea de tiempo en forma de rayo. Cada entrada de `bitacora` (src/textos) es un
// nodo: al bajar, la descarga salta al siguiente, cada vez con más voltaje, y las
// letras reciben un corrientazo antes de quedarse quietas. Agregar entradas alarga
// la sección y el rayo solo.
const PASO = 80 // vh de scroll por entrada

const azar = (semilla) => () => {
  semilla = (semilla * 16807) % 2147483647
  return (semilla - 1) / 2147483646
}

// Desplazamiento de punto medio: la forma quebrada de un rayo entre a y b.
function quebrar(a, b, caos, r, nivel = 6) {
  let pts = [a, b]
  for (let i = 0; i < nivel; i++) {
    const nuevo = [pts[0]]
    for (let j = 1; j < pts.length; j++) {
      const p = pts[j - 1], q = pts[j]
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1
      const d = (r() - 0.5) * caos
      nuevo.push([(p[0] + q[0]) / 2 - (dy / len) * d, (p[1] + q[1]) / 2 + (dx / len) * d], q)
    }
    pts = nuevo
    caos *= 0.54
  }
  return pts
}

// Cada letra en su propio span para que el corrientazo las mueva por separado.
function Letras({ texto }) {
  const r = azar(texto.length * 97 + 13)
  return (
    <>
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true">
        {texto.split(' ').map((palabra, i) => (
          <span key={i}>
            <span className="pal">
              {[...palabra].map((c, j) => (
                <span className="l" key={j} style={{ '--x': (r() - 0.5) * 9, '--y': (r() - 0.5) * 11, '--d': Math.round(r() * 90) }}>{c}</span>
              ))}
            </span>{' '}
          </span>
        ))}
      </span>
    </>
  )
}

export default function Rayo() {
  const t = useTextos().sobreMi, { bitacora } = t
  const idioma = useIdioma()
  const n = bitacora.length
  const seccion = useRef(null)
  const lienzo = useRef(null)
  const mundo = useRef(null)
  const cabeza = useRef(null)
  const items = useRef([])
  const s = useRef(0) // cuántas entradas lleva recorridas (con decimales)

  useScrollProgress(seccion, useCallback((p) => { s.current = p * n }, [n]))

  useEffect(() => {
    const cv = lienzo.current, ctx = cv.getContext('2d')
    let W = 0, H = 0, dpr = 1, nodos = [], tramos = [], alcanzado = -1, golpe = -1e9, antes = -1
    let chispas = []

    const corrientazo = (i) => {
      const el = items.current[i]
      if (!el) return
      el.classList.remove('zap')
      void el.offsetWidth // reinicia la animación
      el.classList.add('zap')
    }

    const medir = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5)
      W = cv.clientWidth; H = cv.clientHeight
      cv.width = W * dpr; cv.height = H * dpr
      const movil = W < 820
      const ancho = movil ? W - 72 : Math.min(W * 0.3, 416)
      items.current.forEach((el) => { if (el) el.style.width = `${ancho}px` })
      const alto = Math.max(...items.current.map((el) => el?.offsetHeight ?? 0))
      const hueco = Math.max(H * 0.3, movil ? alto + 36 : alto * 0.75 + 36)
      const origen = [movil ? 28 : W / 2, cabeza.current.offsetTop + cabeza.current.offsetHeight + 16]
      nodos = [origen]
      for (let i = 0; i < n; i++) {
        const izq = i % 2 === 0
        const x = movil ? 28 + (izq ? -6 : 12) : W / 2 + (izq ? -1 : 1) * W * 0.07
        const y = origen[1] + (i + 0.55) * hueco
        nodos.push([x, y])
        const el = items.current[i]
        if (!el) continue
        const derecha = !movil && izq // texto a la izquierda del nodo
        el.style.left = `${movil ? 56 : derecha ? x - 44 - ancho : x + 44}px`
        el.style.top = `${y - 14}px`
        el.classList.toggle('a-la-izq', derecha)
      }
      // forma fija de cada tramo, con sus ramas
      tramos = nodos.slice(1).map((b, i) => {
        const a = nodos[i], r = azar(7919 * (i + 1)), v = n > 1 ? i / (n - 1) : 1
        const tronco = quebrar(a, b, Math.min(W * 0.14, 90) * (0.7 + v * 0.7), r)
        const ramas = Array.from({ length: 2 + Math.round(v * 5) }, () => {
          const k = 4 + Math.floor(r() * (tronco.length - 8))
          const p = tronco[k], lado = r() < 0.5 ? -1 : 1, largo = (movil ? 30 : 60) + r() * (movil ? 50 : 150) * (0.5 + v)
          const fin = [p[0] + lado * largo * (0.5 + r() * 0.5), p[1] + largo * (0.2 + r() * 0.7)]
          return { en: k / tronco.length, pts: quebrar(p, fin, largo * 0.4, r, 4) }
        })
        return { tronco, ramas, v }
      })
    }

    const trazo = (pts, color, grosor, alfa, temblor = 0) => {
      if (pts.length < 2) return
      ctx.strokeStyle = color
      ctx.lineWidth = grosor
      ctx.globalAlpha = alfa
      ctx.beginPath()
      pts.forEach(([x, y], i) => {
        const tx = temblor && i && i < pts.length - 1 ? (Math.random() - 0.5) * temblor : 0
        if (i) ctx.lineTo(x + tx, y); else ctx.moveTo(x, y)
      })
      ctx.stroke()
    }

    // Halo, cuerpo y núcleo blanco: así el rayo parece tener volumen.
    const descarga = (pts, v, fuerza, temblor) => {
      const color = v < 0.5 ? '#4aa8ff' : v < 0.8 ? '#7d7bff' : '#b06bff'
      trazo(pts, color, (18 + v * 22) * fuerza, 0.07, temblor)
      trazo(pts, color, (8 + v * 8) * fuerza, 0.18, temblor)
      trazo(pts, '#9fdcff', (3 + v * 3) * fuerza, 0.75, temblor)
      trazo(pts, '#ffffff', (1.1 + v * 1.4) * fuerza, 1, temblor)
    }

    const frame = (ahora) => {
      if (!nodos.length) return
      const quieto = prefersReducedMotion() || isMotionPaused()
      const paso = Math.max(0, Math.min(n, s.current))
      const i = Math.min(n - 1, Math.floor(paso)), f = paso - i
      const punta = f >= 1 ? nodos[n] : tramos[i].tronco[Math.floor(f * (tramos[i].tronco.length - 1))]
      const camara = Math.max(0, punta[1] - H * 0.56)
      mundo.current.style.transform = `translate3d(0, ${-camara}px, 0)`

      // entradas alcanzadas: al llegar (bajando o subiendo) reciben el corrientazo
      const llego = Math.floor(paso + 0.04) - 1
      if (llego !== alcanzado) {
        items.current.forEach((el, k) => el?.classList.toggle('on', k <= llego))
        if (llego >= 0 && !quieto) { corrientazo(llego); golpe = ahora }
        alcanzado = llego
      }
      const moviendo = Math.abs(paso - antes) > 0.002
      antes = paso

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const voltaje = paso / n
      // resplandor del último impacto: uno por nodo y tenue, sin parpadeos fuertes
      const destello = Math.max(0, 1 - (ahora - golpe) / 450)
      if (destello) {
        ctx.fillStyle = `rgba(150, 190, 255, ${destello * (0.04 + voltaje * 0.08)})`
        ctx.fillRect(0, 0, W, H)
      }
      ctx.translate(0, -camara)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = ctx.lineJoin = 'round'

      const temblor = quieto ? 0 : 1.2 + voltaje * 3 + (moviendo ? 3 : 0) + destello * 6
      tramos.forEach((t, k) => {
        const hecho = Math.max(0, Math.min(1, paso - k))
        if (!hecho) return
        if (t.tronco[0][1] > camara + H + 200 || t.tronco.at(-1)[1] < camara - 200) return
        const pts = t.tronco.slice(0, Math.floor(hecho * (t.tronco.length - 1)) + 1)
        // copia tenue y desplazada detrás: profundidad
        ctx.save(); ctx.translate(16, 10); trazo(pts, '#2b4fd0', 7 + t.v * 6, 0.16); ctx.restore()
        const vivo = hecho < 1 ? 1.25 : 1
        t.ramas.forEach((rama) => {
          if (rama.en > hecho) return
          // las ramas chisporrotean: a ratos se apagan
          if (!quieto && Math.random() < 0.12) return
          descarga(rama.pts, t.v, 0.4, temblor)
        })
        descarga(pts, t.v, vivo, temblor)
      })

      // nodos como esferas cargadas
      for (let k = 1; k <= n; k++) {
        const [x, y] = nodos[k], v = tramos[k - 1].v, on = paso + 0.04 >= k
        if (y < camara - 80 || y > camara + H + 80) continue
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
        const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 11)
        g.addColorStop(0, on ? '#fff' : '#5a6a9a'); g.addColorStop(0.5, on ? '#7ccbff' : '#1d2a55'); g.addColorStop(1, '#0e1533')
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(x, y, on ? 11 : 8, 0, Math.PI * 2); ctx.fill()
        if (!on) continue
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = '#7ccbff'; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.6
        ctx.beginPath(); ctx.ellipse(x, y, 20 + v * 8, 7 + v * 3, -0.25, 0, Math.PI * 2); ctx.stroke()
        // arcos sueltos alrededor: más voltaje, más arcos
        if (!quieto && Math.random() < 0.08 + v * 0.3) {
          const a = Math.random() * Math.PI * 2, l = 18 + Math.random() * (20 + v * 36)
          descarga(quebrar([x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l], l * 0.6, Math.random, 3), v, 0.3, 0)
        }
      }

      // destellos que buscan el siguiente nodo antes de que se siga bajando
      ctx.globalCompositeOperation = 'lighter'
      if (!quieto && paso < n - 0.01 && !moviendo) {
        const desde = punta, hacia = nodos[Math.floor(paso + 0.04) + 1]
        if (hacia && Math.random() < 0.55) {
          const d = Math.hypot(hacia[0] - desde[0], hacia[1] - desde[1]) || 1
          const vel = 1.5 + Math.random() * 3
          chispas.push({ x: desde[0], y: desde[1], vx: ((hacia[0] - desde[0]) / d) * vel + (Math.random() - 0.5) * 2.2, vy: ((hacia[1] - desde[1]) / d) * vel + (Math.random() - 0.5) * 2, vida: 1 })
        }
        if (hacia && Math.random() < 0.07) {
          const k = 0.2 + Math.random() * 0.35
          const fin = [desde[0] + (hacia[0] - desde[0]) * k, desde[1] + (hacia[1] - desde[1]) * k]
          descarga(quebrar(desde, fin, 34, Math.random, 4), voltaje, 0.35, 0)
        }
      }
      chispas = chispas.filter((c) => {
        c.x += c.vx; c.y += c.vy; c.vida -= 0.022
        if (c.vida <= 0) return false
        trazo([[c.x, c.y], [c.x - c.vx * 3, c.y - c.vy * 3]], '#bfe8ff', 2, c.vida)
        return true
      })
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    const b = bucle(frame)
    medir()
    const ro = new ResizeObserver(() => { medir(); alcanzado = -2 })
    ro.observe(cv)
    document.fonts?.ready.then(medir)
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.02) b.correr()
      else { b.parar(); chispas = [] }
    }, { threshold: 0.02 })
    io.observe(seccion.current)
    return () => { b.parar(); ro.disconnect(); io.disconnect() }
  }, [n, idioma])

  const paradas = Array.from({ length: n + 1 }, (_, i) => i / n).join(',')

  return (
    <div className="rayo" ref={seccion} data-paradas={paradas} style={{ height: `${n * PASO + 100}vh` }}>
      <div className="rayo-escena">
        <Cielo />
        <div className="rayo-capa">
          <canvas ref={lienzo} aria-hidden="true" />
          <div className="rayo-mundo" ref={mundo}>
            <div className="rayo-cabeza" ref={cabeza}>
              <h2 id="dos-h">{t.titulo}</h2>
              <p>{t.texto}</p>
            </div>
            <ol>
              {bitacora.map(([cuando, que], i) => (
                <li className="rayo-item" key={i} ref={(el) => (items.current[i] = el)}>
                  <p className="rayo-cuando"><Letras texto={cuando} /></p>
                  <p><Letras texto={que} /></p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
