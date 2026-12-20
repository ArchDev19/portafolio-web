import { useEffect, useRef } from 'react'
import { bucle } from '../lib/bucle.js'
import { useTextos } from '../lib/idioma.js'
import { isMotionPaused, prefersReducedMotion } from '../lib/motion.js'

// Cielo de la línea de tiempo: estrellas, estrellas fugaces y meteoritos en llamas.
// Primer choque con el cursor: el meteorito se apaga y se va orbitando.
// Segundo choque: explota. Desde la 3.ª explosión seguida el cursor se prende y
// el combo suma; si se escapa un meteorito sin explotar, vuelve a cero.
const COMBO_FUEGO = 3
const TOPE_LLAMAS = 420 // límite de partículas vivas
const entre = (a, b) => a + Math.random() * (b - a)

// Manchas de luz prerenderizadas: dibujar miles de degradados por cuadro es caro.
function brillo(color) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, color)
  gr.addColorStop(0.35, color.replace(',1)', ',.55)'))
  gr.addColorStop(1, color.replace(',1)', ',0)'))
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 64)
  return c
}

export default function Cielo() {
  const { combo: tCombo, comboPerdido } = useTextos().sobreMi
  const textosCombo = useRef(null)
  useEffect(() => { textosCombo.current = { tCombo, comboPerdido } }, [tCombo, comboPerdido])
  const fondo = useRef(null)
  const frente = useRef(null)
  const marcador = useRef(null)

  useEffect(() => {
    const cv = fondo.current, cf = frente.current, hud = marcador.current
    const escena = cv.parentElement
    const ctx = cv.getContext('2d'), ftx = cf.getContext('2d')
    const amarillo = brillo('rgba(255,236,150,1)'), naranja = brillo('rgba(255,140,40,1)')
    const rojo = brillo('rgba(230,50,20,1)'), azul = brillo('rgba(90,190,255,1)'), humo = brillo('rgba(150,160,190,1)')
    let W = 0, H = 0, antes = 0, combo = 0, sigMeteoro = 600, sigFugaz = 300
    let estrellas = [], fugaces = [], meteoros = [], restos = [], llamas = [], chispero = [], textos = []
    const cursor = { x: 0, y: 0, dentro: false, hasta: Infinity }

    const medir = () => {
      // el fondo es difuso: con menos resolución se ve igual y pesa bastante menos
      W = escena.clientWidth; H = escena.clientHeight
      for (const [c, g, tope] of [[cv, ctx, 1.25], [cf, ftx, 1.5]]) {
        const dpr = Math.min(devicePixelRatio || 1, tope)
        c.width = W * dpr; c.height = H * dpr
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      estrellas = Array.from({ length: Math.round((W * H) / 5200) }, () => ({
        x: Math.random() * W, y: Math.random() * H, r: Math.random() ** 3 * 1.6 + 0.35, f: entre(0, 6.3), v: entre(0.4, 1.6),
      }))
    }

    const mota = (lista, x, y, vx, vy, tam, vida, img, freno = 1) => lista.push({ x, y, vx, vy, tam, vida, t: vida, img, freno })

    const nuevoMeteoro = () => {
      const dir = Math.random() < 0.5 ? 1 : -1
      const r = W < 820 ? entre(13, 18) : entre(17, 27)
      const vel = (W / entre(280, 420)) + 1.2 // cruza en 5 a 7 segundos
      meteoros.push({
        x: dir > 0 ? -60 : W + 60, y: entre(H * 0.14, H * 0.86), vx: vel * dir, vy: entre(-0.5, 0.8), r, dir,
        giro: entre(0, 6.3), vgiro: entre(-0.03, 0.03), encendido: true, armado: true,
        borde: Array.from({ length: 11 }, () => entre(0.78, 1.18)),
        crateres: Array.from({ length: 4 }, () => [entre(-0.5, 0.5), entre(-0.5, 0.5), entre(0.12, 0.26)]),
      })
    }

    // El combo salta junto al cursor: sube, frena y se desvanece al caer.
    const avisar = (texto, perdido = false) => {
      hud.textContent = texto // para lectores de pantalla
      const tam = perdido ? 17 : 24 + Math.min(combo, 12) * 1.6
      const ang = perdido ? -Math.PI / 2 : entre(-2.6, -0.55), lejos = entre(46, 70)
      const margen = perdido ? 120 : tam * 3.4
      textos.push({
        texto, tam, perdido, t: 0, vida: perdido ? 110 : 72,
        x: Math.max(margen, Math.min(W - margen, cursor.x + Math.cos(ang) * lejos * 1.3)),
        y: Math.max(120, Math.min(H - 40, cursor.y + Math.sin(ang) * lejos)),
        giro: perdido ? 0 : entre(-0.18, 0.18),
      })
      if (textos.length > 6) textos.shift()
    }

    const saltos = (dt) => {
      textos = textos.filter((c) => {
        c.t += dt
        const k = c.t / c.vida
        if (k >= 1) return false
        const sube = 0.45 // fracción del tiempo subiendo
        const dy = k < sube ? -46 * (1 - (1 - k / sube) ** 3) : -46 + 34 * ((k - sube) / (1 - sube)) ** 2
        const escala = k < 0.12 ? 0.5 + (k / 0.12) * 0.8 : k < 0.25 ? 1.3 - ((k - 0.12) / 0.13) * 0.3 : 1
        ftx.save()
        ftx.globalAlpha = k < sube ? 1 : 1 - (k - sube) / (1 - sube)
        ftx.translate(c.x, c.y + dy)
        ftx.rotate(c.giro)
        ftx.scale(escala, escala)
        ftx.font = `800 ${c.tam}px 'Unbounded', system-ui, sans-serif`
        ftx.textAlign = 'center'
        ftx.textBaseline = 'middle'
        ftx.lineJoin = 'round'
        ftx.lineWidth = c.tam * 0.22
        ftx.strokeStyle = c.perdido ? '#060a1c' : '#7a1c05'
        ftx.strokeText(c.texto, 0, 0)
        ftx.fillStyle = c.perdido ? '#c3cde8' : '#ffd36b'
        ftx.fillText(c.texto, 0, 0)
        ftx.restore()
        return true
      })
    }

    const apagar = (m) => {
      m.encendido = false
      m.armado = false
      // órbita: un centro que sigue avanzando despacio y la roca girando alrededor
      const radio = entre(34, 60), ang = entre(0, 6.3)
      m.orbita = { cx: m.x - Math.cos(ang) * radio, cy: m.y - Math.sin(ang) * radio, radio, ang, va: 0.035 * m.dir, vx: 0.85 * m.dir, vy: entre(-0.25, 0.25) }
      m.vgiro *= 2.5
      for (let i = 0; i < 18; i++) mota(restos, m.x, m.y, entre(-1.6, 1.6), entre(-2.2, 0.6), entre(14, 34), entre(30, 60), humo, 0.96)
    }

    const explotar = (m) => {
      // las partículas salen disparadas hacia los lados y se desvanecen
      for (let i = 0; i < 70; i++) {
        const a = entre(0, Math.PI * 2), v = entre(5, 15)
        mota(restos, m.x, m.y, Math.cos(a) * v, Math.sin(a) * v, entre(5, 17), entre(28, 60), [amarillo, naranja, rojo, humo][i % 4], 0.975)
      }
      mota(restos, m.x, m.y, 0, 0, m.r * 9, 12, amarillo)
      combo++
      if (combo >= COMBO_FUEGO) avisar(`${textosCombo.current.tCombo} ×${combo}`)
    }

    const tocar = () => {
      if (!cursor.dentro) return
      for (const m of meteoros) {
        const d = Math.hypot(m.x - cursor.x, m.y - cursor.y), alcance = m.r + 12
        if (d > alcance + 8) m.armado = true
        else if (d < alcance && m.armado && !m.muerto) {
          if (m.encendido) apagar(m)
          else { m.muerto = true; explotar(m) }
        }
      }
    }

    const escapado = () => {
      if (combo >= COMBO_FUEGO) avisar(textosCombo.current.comboPerdido(combo), true)
      combo = 0
    }

    const roca = (m) => {
      ctx.save()
      ctx.translate(m.x, m.y)
      ctx.rotate(m.giro)
      const g = ctx.createRadialGradient(-m.r * 0.4, -m.r * 0.4, m.r * 0.1, 0, 0, m.r * 1.2)
      g.addColorStop(0, m.encendido ? '#ffcf7a' : '#8b93a8')
      g.addColorStop(0.55, m.encendido ? '#a3431c' : '#474d60')
      g.addColorStop(1, m.encendido ? '#3a1208' : '#1b1f2c')
      ctx.fillStyle = g
      ctx.beginPath()
      m.borde.forEach((k, i) => {
        const a = (i / m.borde.length) * Math.PI * 2
        ctx.lineTo(Math.cos(a) * m.r * k, Math.sin(a) * m.r * k)
      })
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = 'rgba(0,0,0,.32)'
      m.crateres.forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x * m.r, y * m.r, r * m.r, 0, Math.PI * 2); ctx.fill() })
      ctx.restore()
    }

    const motas = (g, lista, dt) => lista.filter((p) => {
      p.t -= dt
      if (p.t <= 0) return false
      p.x += p.vx * dt; p.y += p.vy * dt
      p.vx *= p.freno ** dt; p.vy *= p.freno ** dt
      const k = p.t / p.vida, tam = p.tam * (0.35 + 0.65 * k)
      g.globalAlpha = Math.min(1, k * 1.3)
      g.drawImage(p.img, p.x - tam, p.y - tam, tam * 2, tam * 2)
      return true
    })

    const frame = (ahora) => {
      const dt = Math.min(3, (ahora - antes) / 16.7 || 1)
      antes = ahora
      const quieto = prefersReducedMotion() || isMotionPaused()
      ctx.clearRect(0, 0, W, H)
      ftx.clearRect(0, 0, W, H)

      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#eaf1ff'
      for (const e of estrellas) {
        ctx.globalAlpha = quieto ? 0.6 : 0.45 + 0.4 * Math.sin(e.f + (ahora / 1000) * e.v)
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 1
      if (quieto) { vaciar(); return }

      // estrellas fugaces
      sigFugaz -= dt * 16.7
      if (sigFugaz <= 0) {
        sigFugaz = entre(900, 2800)
        const dir = Math.random() < 0.5 ? 1 : -1
        fugaces.push({ x: entre(W * 0.1, W * 0.9), y: entre(0, H * 0.55), vx: entre(9, 16) * dir, vy: entre(3, 7), t: 46 })
      }
      ctx.lineCap = 'round'
      fugaces = fugaces.filter((f) => {
        f.t -= dt
        if (f.t <= 0) return false
        f.x += f.vx * dt; f.y += f.vy * dt
        const g = ctx.createLinearGradient(f.x, f.y, f.x - f.vx * 9, f.y - f.vy * 9)
        g.addColorStop(0, `rgba(234,246,255,${Math.min(1, f.t / 20)})`)
        g.addColorStop(1, 'rgba(124,203,255,0)')
        ctx.strokeStyle = g; ctx.lineWidth = 1.8
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 9, f.y - f.vy * 9); ctx.stroke()
        return true
      })

      // meteoritos
      sigMeteoro -= dt * 16.7
      if (sigMeteoro <= 0 && meteoros.length < (W < 820 ? 2 : 3)) {
        sigMeteoro = entre(1500, 3000)
        nuevoMeteoro()
      }
      for (const m of meteoros) {
        if (m.encendido) {
          m.x += m.vx * dt; m.y += m.vy * dt
          for (let i = 0; i < 3 && llamas.length < TOPE_LLAMAS; i++) {
            mota(llamas, m.x + entre(-0.5, 0.5) * m.r, m.y + entre(-0.5, 0.5) * m.r, -m.vx * entre(0.1, 0.5), -m.vy * 0.3 + entre(-0.7, 0.4),
              m.r * entre(0.55, 1.15), entre(16, 38), [amarillo, naranja, naranja, rojo][(Math.random() * 4) | 0])
          }
        } else {
          const o = m.orbita
          o.cx += o.vx * dt; o.cy += o.vy * dt; o.ang += o.va * dt
          m.x = o.cx + Math.cos(o.ang) * o.radio; m.y = o.cy + Math.sin(o.ang) * o.radio
          if (Math.random() < 0.15) mota(llamas, m.x, m.y, 0, -0.3, m.r * 0.6, 40, humo)
        }
        m.giro += m.vgiro * dt
      }
      tocar()

      ctx.globalCompositeOperation = 'lighter'
      llamas = motas(ctx, llamas, dt)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      meteoros = meteoros.filter((m) => {
        if (m.muerto) return false
        const margen = 90
        if (m.x < -margen || m.x > W + margen || m.y < -margen || m.y > H + margen) { escapado(); return false }
        roca(m)
        return true
      })
      ctx.globalCompositeOperation = 'lighter'
      restos = motas(ctx, restos, dt)
      ctx.globalAlpha = 1

      // cursor en llamas: más combo, más fuego; desde ×8 arde en azul
      const prendido = combo >= COMBO_FUEGO && cursor.dentro && ahora < cursor.hasta
      if (prendido) {
        const fuerza = Math.min(1.8, 0.8 + (combo - COMBO_FUEGO) * 0.14)
        const colores = combo >= 8 ? [azul, azul, amarillo] : [amarillo, naranja, rojo]
        for (let i = 0; i < 2 + Math.floor(fuerza * 2); i++) {
          mota(chispero, cursor.x + entre(-7, 7) * fuerza, cursor.y + entre(-4, 8), entre(-0.6, 0.6), entre(-3, -1) * fuerza,
            entre(8, 17) * fuerza, entre(14, 30), colores[(Math.random() * 3) | 0])
        }
      }
      ftx.globalCompositeOperation = 'lighter'
      chispero = motas(ftx, chispero, dt)
      ftx.globalCompositeOperation = 'source-over'
      saltos(dt)
      ftx.globalAlpha = 1
    }

    const vaciar = () => { meteoros = []; fugaces = []; restos = []; llamas = []; chispero = []; textos = [] }
    // Fuera de esta pantalla no queda nada vivo: sin bucle ni partículas en memoria.
    const apagarTodo = () => {
      b.parar()
      vaciar()
      sigMeteoro = 600
      cursor.dentro = false
      ctx.clearRect(0, 0, W, H)
      ftx.clearRect(0, 0, W, H)
    }

    const mover = (e) => {
      const r = escena.getBoundingClientRect()
      cursor.x = e.clientX - r.left; cursor.y = e.clientY - r.top
      cursor.dentro = true
      cursor.hasta = e.pointerType === 'mouse' ? Infinity : performance.now() + 900
      tocar()
    }
    // con el dedo cada toque cuenta como un choque nuevo
    const pulsar = (e) => {
      if (e.pointerType !== 'mouse') meteoros.forEach((m) => { m.armado = true })
      mover(e)
    }
    const salir = (e) => { if (e.pointerType === 'mouse') cursor.dentro = false }

    const b = bucle(frame)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(escena)
    const io = new IntersectionObserver(([en]) => {
      // solo cuando esta pantalla es la que se está viendo (más de la mitad)
      if (en.intersectionRatio >= 0.6) b.correr()
      else apagarTodo()
    }, { threshold: [0, 0.6] })
    io.observe(escena)
    escena.addEventListener('pointermove', mover)
    escena.addEventListener('pointerdown', pulsar)
    escena.addEventListener('pointerleave', salir)
    return () => {
      b.parar(); ro.disconnect(); io.disconnect()
      escena.removeEventListener('pointermove', mover)
      escena.removeEventListener('pointerdown', pulsar)
      escena.removeEventListener('pointerleave', salir)
    }
  }, [])

  return (
    <>
      <canvas className="cielo" ref={fondo} aria-hidden="true" />
      <canvas className="cielo cielo--frente" ref={frente} aria-hidden="true" />
      <p className="sr-only" ref={marcador} role="status" />
    </>
  )
}
