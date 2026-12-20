import { useEffect, useRef } from 'react'
import { bucle } from '../lib/bucle.js'
import { isMotionPaused } from '../lib/motion.js'

// Cohetes de pólvora que salen de detrás del personaje y explotan. Dibuja sólo mientras la pantalla
// del personaje está visible y con un tope de partículas, para no pesar.
const COLORES = ['#7ccbff', '#ffd27a', '#ff8fb1', '#b9f2c9', '#d8c4ff', '#ffffff']
const TOPE = 520
const rnd = (a, b) => a + Math.random() * (b - a)

export default function Fuegos({ personaje }) {
  const ref = useRef(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    let W = 0, H = 0, dpr = 1
    let ultimo = 0, proximo = 0.4
    let cohetes = [], chispas = []

    const medir = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.25)
      W = cv.clientWidth; H = cv.clientHeight
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const lanzar = () => {
      const p = personaje.current?.getBoundingClientRect()
      const r = cv.getBoundingClientRect()
      // sale de detrás de los hombros del personaje, a los lados de su cabeza
      const cx = p ? p.left + p.width / 2 - r.left : W * 0.68
      const ancho = p ? p.width : W * 0.3
      const lado = Math.random() < 0.5 ? -1 : 1
      const x = cx + lado * rnd(0.3, 0.85) * ancho
      const y = p ? p.top - r.top + p.height * rnd(0.5, 0.75) : H * 0.7
      const alto = rnd(0.14, 0.5) * H
      cohetes.push({
        x, y, vx: lado * rnd(8, 40), vy: -rnd(H * 0.55, H * 0.8),
        meta: alto, color: COLORES[(Math.random() * COLORES.length) | 0], estela: [],
      })
    }

    const explotar = (c) => {
      const n = Math.min(rnd(70, 110) | 0, TOPE - chispas.length)
      const doble = Math.random() < 0.3
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05)
        const v = rnd(110, 330) * (doble && i % 2 ? 0.5 : 1)
        chispas.push({
          x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          vida: rnd(1.1, 2), t: 0, color: doble && i % 2 ? '#ffffff' : c.color, tam: rnd(1.8, 3.4),
        })
      }
      // destello breve en el punto de la explosión
      chispas.push({ x: c.x, y: c.y, vx: 0, vy: 0, vida: 0.22, t: 0, color: '#ffffff', tam: 46, flash: true })
    }

    const b = bucle((ts) => {
      const dt = Math.min(0.05, (ts - ultimo) / 1000 || 0.016)
      ultimo = ts
      ctx.clearRect(0, 0, W, H)

      proximo -= dt
      if (proximo <= 0 && cohetes.length < 4) { lanzar(); proximo = rnd(0.6, 1.3) }

      ctx.globalCompositeOperation = 'lighter'
      cohetes = cohetes.filter((c) => {
        c.vy += 150 * dt // frena al subir
        c.x += c.vx * dt; c.y += c.vy * dt
        c.estela.push([c.x, c.y]); if (c.estela.length > 14) c.estela.shift()
        if (c.vy > -40 || c.y < c.meta) { explotar(c); return false }
        for (let i = 0; i < c.estela.length; i++) {
          const k = i / c.estela.length
          ctx.globalAlpha = k * 0.8
          ctx.fillStyle = i > c.estela.length - 3 ? '#fff' : '#ffb56b'
          ctx.fillRect(c.estela[i][0] - 1.5, c.estela[i][1] - 1.5, 3.4, 3.4)
        }
        return true
      })

      chispas = chispas.filter((s) => {
        s.t += dt
        if (s.t >= s.vida) return false
        const k = s.t / s.vida
        if (s.flash) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.tam * (1 + k * 2))
          g.addColorStop(0, `rgba(255,255,255,${0.7 * (1 - k)})`); g.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.globalAlpha = 1; ctx.fillStyle = g
          ctx.fillRect(s.x - 140, s.y - 140, 280, 280)
          return true
        }
        s.vx *= 1 - 1.6 * dt; s.vy = s.vy * (1 - 1.6 * dt) + 95 * dt
        s.x += s.vx * dt; s.y += s.vy * dt
        ctx.globalAlpha = Math.min(1, (1 - k) * 1.5)
        ctx.fillStyle = s.color
        ctx.beginPath(); ctx.arc(s.x, s.y, s.tam * (1 - k * 0.5), 0, 6.283); ctx.fill()
        return true
      })
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    })

    const arrancar = () => { if (b.activo || isMotionPaused()) return; ultimo = performance.now(); b.correr() }
    const parar = () => { b.parar(); cohetes = []; chispas = []; ctx.clearRect(0, 0, W, H) }

    medir()
    const ro = new ResizeObserver(medir); ro.observe(cv)
    const io = new IntersectionObserver((es) => { es.some((e) => e.intersectionRatio >= 0.3) ? arrancar() : parar() }, { threshold: [0, 0.3] })
    io.observe(cv)
    return () => { io.disconnect(); ro.disconnect(); parar() }
  }, [personaje])

  return <canvas className="story-fuegos" ref={ref} aria-hidden="true" />
}
