import { useEffect, useRef, useState } from 'react'
import { bucle } from '../lib/bucle.js'
import { useTextos } from '../lib/idioma.js'
import { isMotionPaused, onMotionChange } from '../lib/motion.js'

// El nombre y el texto de cada modo están en src/textos/ (algoritmos).
const MODOS = [
  { id: 'quicksort', color: '#7ccbff' },
  { id: 'astar', color: '#ffb56b' },
  { id: 'red', color: '#5eead4' },
]

const rand = (a, b) => a + Math.random() * (b - a)

/* ---------- pasos de cada algoritmo ---------- */
function* quickSteps(a, lo = 0, hi = a.length - 1) {
  if (lo > hi) return
  if (lo === hi) { yield { done: lo }; return }
  const p = a[hi]
  let i = lo
  for (let j = lo; j < hi; j++) {
    yield { cmp: [j, hi], range: [lo, hi], tone: a[j] }
    if (a[j] < p) {
      ;[a[i], a[j]] = [a[j], a[i]]
      if (i !== j) yield { swap: [i, j], range: [lo, hi], tone: a[i] }
      i++
    }
  }
  ;[a[i], a[hi]] = [a[hi], a[i]]
  yield { swap: [i, hi], range: [lo, hi], done: i, tone: a[i] }
  yield* quickSteps(a, lo, i - 1)
  yield* quickSteps(a, i + 1, hi)
}

function makeGrid(cols, rows) {
  const walls = new Uint8Array(cols * rows)
  for (let k = 0; k < walls.length; k++) walls[k] = Math.random() < 0.27 ? 1 : 0
  const start = Math.floor(rows / 2) * cols + 1
  const goal = Math.floor(rows / 2) * cols + cols - 2
  walls[start] = walls[goal] = 0
  return { cols, rows, walls, start, goal }
}

function* astarSteps(g) {
  const { cols, rows, walls, start, goal } = g
  const hx = (k) => Math.abs((k % cols) - (goal % cols)) + Math.abs(Math.floor(k / cols) - Math.floor(goal / cols))
  const open = new Set([start]), closed = new Set(), from = new Map()
  const gs = new Map([[start, 0]])
  const h0 = hx(start)
  while (open.size) {
    let cur = -1, best = Infinity
    for (const k of open) {
      const f = gs.get(k) + hx(k) * 1.001
      if (f < best) { best = f; cur = k }
    }
    if (cur === goal) {
      const path = []
      for (let k = goal; k !== undefined; k = from.get(k)) path.unshift(k)
      for (let n = 1; n <= path.length; n++) yield { open, closed, path: path.slice(0, n), tone: n / path.length, kind: 'path' }
      return
    }
    open.delete(cur); closed.add(cur)
    const x = cur % cols, y = Math.floor(cur / cols)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
      const k = ny * cols + nx
      if (walls[k] || closed.has(k)) continue
      const t = gs.get(cur) + 1
      if (t < (gs.get(k) ?? Infinity)) { gs.set(k, t); from.set(k, cur); open.add(k) }
    }
    yield { open, closed, cur, tone: 1 - hx(cur) / h0, kind: 'scan' }
  }
  yield { open, closed, fail: true }
}

const CAPAS = [4, 6, 6, 3]

export default function Algorithms() {
  const t = useTextos().algoritmos
  const salidas = useRef(t.salidas)
  useEffect(() => { salidas.current = t.salidas }, [t])
  const [modo, setModo] = useState(0)
  const [sonido, setSonido] = useState(false)
  const [flash, setFlash] = useState(0)
  const canvas = useRef(null)
  const audio = useRef(null)
  const sonidoRef = useRef(false)
  const m = MODOS[modo], tm = t.modos[m.id]

  const blip = (freq, dur = 0.08, type = 'sine', vol = 0.05, when = 0) => {
    const ac = audio.current
    if (!ac || !sonidoRef.current) return
    const t = ac.currentTime + when
    const o = ac.createOscillator(), g = ac.createGain()
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(ac.destination)
    o.start(t); o.stop(t + dur + 0.02)
  }

  const toggleSonido = () => {
    if (!audio.current) audio.current = new (window.AudioContext || window.webkitAudioContext)()
    audio.current.resume()
    sonidoRef.current = !sonidoRef.current
    setSonido(sonidoRef.current)
    if (sonidoRef.current) [0, 4, 7].forEach((s, i) => blip(330 * 2 ** (s / 12), 0.18, 'triangle', 0.06, i * 0.07))
  }

  const cambiar = (k) => {
    if (k === modo) return
    setModo(k)
    setFlash((f) => f + 1)
    const base = [262, 330, 196][k]
    ;[0, 7, 12].forEach((s, i) => blip(base * 2 ** (s / 12), 0.22, 'triangle', 0.06, i * 0.06))
  }

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv.getContext('2d')
    const color = m.color
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, visible = false, acc = 0, prev = performance.now(), hold = 0
    let st = null

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      W = cv.clientWidth; H = cv.clientHeight
      cv.width = W * dpr; cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const init = () => {
      if (m.id === 'quicksort') {
        const n = W < 600 ? 32 : 56
        const arr = Array.from({ length: n }, () => rand(0.08, 1))
        st = { arr, gen: quickSteps(arr), step: {}, done: new Set(), fin: false }
      } else if (m.id === 'astar') {
        const cols = W < 600 ? 20 : 38
        const rows = Math.max(8, Math.round((cols * H) / W))
        const g = makeGrid(cols, rows)
        st = { g, gen: astarSteps(g), step: { open: new Set(), closed: new Set() }, fin: false }
      } else {
        const nodes = CAPAS.map((n, l) => Array.from({ length: n }, (_, i) => ({ l, i, a: 0 })))
        st = { nodes, layer: CAPAS.length - 2, t: 1, pick: 0 } // el primer tick reinicia y enciende las entradas
      }
    }

    const speed = { quicksort: 55, astar: 45, red: 1 }[m.id] // pasos por segundo

    const advance = () => {
      if (m.id === 'red') return
      if (st.fin) return
      const r = st.gen.next()
      if (r.done) { st.fin = true; hold = 1.6; blip(880, 0.3, 'triangle', 0.05); return }
      st.step = r.value
      if (m.id === 'quicksort') {
        if (r.value.done !== undefined) st.done.add(r.value.done)
        if (r.value.tone !== undefined) blip(180 + r.value.tone * 720, 0.06, r.value.swap ? 'triangle' : 'sine', 0.04)
      } else {
        if (r.value.fail) { st.fin = true; hold = 0.6; return }
        blip(r.value.kind === 'path' ? 520 + r.value.tone * 520 : 160 + r.value.tone * 420, 0.07, r.value.kind === 'path' ? 'triangle' : 'sine', 0.04)
      }
    }

    const glow = (c, b) => { ctx.shadowColor = c; ctx.shadowBlur = b }

    const drawQuick = () => {
      const { arr, step, done, fin } = st
      const n = arr.length, gap = 3, bw = (W - gap * (n - 1)) / n
      arr.forEach((v, i) => {
        const h = v * (H - 30), x = i * (bw + gap), y = H - h
        const active = step.cmp?.includes(i) || step.swap?.includes(i)
        const inRange = step.range && i >= step.range[0] && i <= step.range[1]
        if (active) { glow(color, 24); ctx.fillStyle = '#ffffff' }
        else if (fin || done.has(i)) { glow(color, 10); ctx.fillStyle = color }
        else { glow('transparent', 0); ctx.fillStyle = inRange ? 'rgba(234,241,255,.5)' : 'rgba(234,241,255,.16)' }
        ctx.beginPath(); ctx.roundRect(x, y, bw, h, Math.min(4, bw / 2)); ctx.fill()
      })
    }

    const drawAstar = () => {
      const { g, step } = st
      const cs = Math.min(W / g.cols, H / g.rows)
      const ox = (W - cs * g.cols) / 2, oy = (H - cs * g.rows) / 2
      const cell = (k, fill, blur, inset = 0.12) => {
        const x = ox + (k % g.cols) * cs, y = oy + Math.floor(k / g.cols) * cs
        glow(blur ? color : 'transparent', blur)
        ctx.fillStyle = fill
        ctx.beginPath(); ctx.roundRect(x + cs * inset, y + cs * inset, cs * (1 - inset * 2), cs * (1 - inset * 2), cs * 0.2); ctx.fill()
      }
      for (let k = 0; k < g.walls.length; k++) cell(k, g.walls[k] ? 'rgba(234,241,255,.22)' : 'rgba(234,241,255,.04)', 0)
      step.closed?.forEach((k) => cell(k, 'rgba(255,181,107,.22)', 0))
      step.open?.forEach((k) => cell(k, 'rgba(255,181,107,.7)', 8))
      if (step.cur !== undefined) cell(step.cur, '#ffffff', 22, 0.05)
      step.path?.forEach((k) => cell(k, '#fff3e2', 20, 0.05))
      cell(g.start, '#7ccbff', 18, 0.02)
      cell(g.goal, '#ffffff', 18, 0.02)
    }

    const drawRed = (dt) => {
      const { nodes } = st
      st.t += dt * 1.5
      if (st.t >= 1) {
        st.t = 0
        st.layer++
        if (st.layer >= CAPAS.length - 1) {
          st.layer = -1
          nodes.flat().forEach((nd) => (nd.a = 0))
        }
        if (st.layer === -1) {
          nodes[0].forEach((nd) => (nd.a = rand(0.2, 1)))
          st.pick = Math.floor(rand(0, 3))
          blip(196, 0.25, 'sine', 0.05)
        } else {
          const next = nodes[st.layer + 1]
          const isOut = st.layer + 1 === CAPAS.length - 1
          next.forEach((nd, i) => (nd.a = isOut ? (i === st.pick ? 1 : rand(0.05, 0.25)) : rand(0.1, 1)))
          const root = [262, 330, 392][st.layer]
          ;[0, 4, 7].forEach((s, i) => blip(root * 2 ** (s / 12), 0.3, 'triangle', 0.035, i * 0.03))
        }
      }
      const padX = W < 600 ? 40 : 110, labelW = W < 600 ? 70 : 110
      const pos = (nd) => ({
        x: padX + (nd.l / (CAPAS.length - 1)) * (W - padX * 2 - labelW),
        y: H / 2 + (nd.i - (CAPAS[nd.l] - 1) / 2) * Math.min(64, (H - 40) / 6),
      })
      // conexiones
      for (let l = 0; l < CAPAS.length - 1; l++) {
        for (const a of nodes[l]) for (const b of nodes[l + 1]) {
          const pa = pos(a), pb = pos(b)
          glow('transparent', 0)
          ctx.strokeStyle = 'rgba(234,241,255,.07)'; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke()
          // pulso viajando por las conexiones que salen de la última capa activada
          if (l === st.layer + 1 && a.a > 0.35) {
            const t = st.t
            const x = pa.x + (pb.x - pa.x) * t, y = pa.y + (pb.y - pa.y) * t
            glow(color, 12)
            ctx.fillStyle = `rgba(255,255,255,${a.a * 0.8})`
            ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill()
          }
        }
      }
      // nodos
      nodes.flat().forEach((nd) => {
        const { x, y } = pos(nd)
        glow(color, nd.a * 26)
        ctx.fillStyle = `rgba(94,234,212,${0.18 + nd.a * 0.82})`
        ctx.beginPath(); ctx.arc(x, y, 9 + nd.a * 5, 0, Math.PI * 2); ctx.fill()
        if (nd.l === CAPAS.length - 1) {
          glow('transparent', 0)
          ctx.fillStyle = nd.a > 0.9 ? '#ffffff' : 'rgba(234,241,255,.45)'
          ctx.font = `${nd.a > 0.9 ? 600 : 400} 15px "JetBrains Mono", monospace`
          ctx.textBaseline = 'middle'
          ctx.fillText(salidas.current[nd.i], x + 26, y)
        }
      })
    }

    const frame = (now) => {
      const paused = isMotionPaused()
      const dt = paused ? 0 : Math.min(0.05, (now - prev) / 1000)
      prev = now
      if (hold > 0) { hold -= dt; if (hold <= 0) init() }
      else if (m.id !== 'red') {
        acc += dt * speed
        while (acc >= 1) { acc -= 1; advance() }
      }
      ctx.clearRect(0, 0, W, H)
      if (m.id === 'quicksort') drawQuick()
      else if (m.id === 'astar') drawAstar()
      else drawRed(dt)
      glow('transparent', 0)
    }

    resize(); init()
    if (reduce) {
      // sin animación: muestra el resultado final
      if (m.id !== 'red') { let r; while (!(r = st.gen.next()).done) { st.step = r.value; if (r.value.done !== undefined) st.done?.add(r.value.done) } st.fin = true }
      frame(performance.now())
      return
    }
    const pre = Number(new URLSearchParams(location.search).get('pasos') || 0)
    for (let k = 0; k < pre; k++) advance()

    const b = bucle(frame)
    const sincronizar = () => {
      prev = performance.now()
      if (visible && !isMotionPaused()) b.correr()
      else b.parar()
    }
    const ro = new ResizeObserver(() => { resize(); init() })
    ro.observe(cv)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      sincronizar()
    })
    io.observe(cv)
    const off = onMotionChange(sincronizar)
    return () => { b.parar(); ro.disconnect(); io.disconnect(); off() }
  }, [modo])

  return (
    <section className="algos" id="algoritmos" tabIndex={-1} style={{ '--algo': m.color }}>
      <div className="algos-flash" key={flash} data-on={flash > 0} />
      <div className="algos-head">
        <h2 className="titular">{t.titulo}</h2>
        <div className="algos-controls">
          <div className="algos-tabs" role="tablist" aria-label={t.grupo}>
            {MODOS.map((x, k) => (
              <button key={x.id} role="tab" aria-selected={k === modo} onClick={() => cambiar(k)} style={{ '--c': x.color }}>
                {t.modos[x.id].nombre}
              </button>
            ))}
          </div>
          <button className="algos-sound" onClick={toggleSonido} aria-pressed={sonido}>
            {sonido ? t.silencio : t.sonido}
          </button>
        </div>
      </div>
      <div className="algos-body">
        <canvas ref={canvas} role="img" aria-label={t.alt(tm.nombre)} />
        <div className="algos-info">
          <h3>{tm.titulo}</h3>
          <p>{tm.texto}</p>
        </div>
      </div>
    </section>
  )
}
