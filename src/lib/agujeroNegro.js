import { bucle } from './bucle.js'

// Dibujo del agujero negro: disco de acreción inclinado, anillo de luz curvada, polvo y estrellas que se espiralan
// hacia adentro, y un estallido periódico. No toca la página, así que corre igual en un worker (agujero.worker.js)
// o en el hilo principal.

const rnd = (a, b) => a + Math.random() * (b - a)
const TAU = Math.PI * 2

// Paleta del disco, de blanco caliente (borde interno) a rojo oscuro (borde externo)
const PALETA = Array.from({ length: 48 }, (_, i) => {
  const t = i / 47
  const r = 255
  const g = Math.round(245 - 150 * t - 40 * t * t)
  const b = Math.round(215 - 190 * t)
  return `rgb(${r},${Math.max(30, g)},${Math.max(18, b)})`
})

export function crearAgujero(cv) {
  const ctx = cv.getContext('2d')
  let W = 0, H = 0, cx = 0, cy = 0, r0 = 80, lejos = 600, fundido = null
  let ultimo = 0, t = 0, proximoEstallido = 4
  let estallido = null

  // disco: puntos en órbita (más rápido cuanto más cerca)
  const D = 3000
  const dR = new Float32Array(D), dA = new Float32Array(D), dS = new Float32Array(D), dB = new Float32Array(D)
  // halo de luz curvada: puntos sobre un anillo casi circular
  const L = 340
  const lR = new Float32Array(L), lA = new Float32Array(L), lB = new Float32Array(L)
  // material que cae
  const N = 150
  const pr = new Float32Array(N), pa = new Float32Array(N), pv = new Float32Array(N), pw = new Float32Array(N), pc = new Float32Array(N)

  const sembrarDisco = () => {
    for (let i = 0; i < D; i++) {
      const u = Math.pow(Math.random(), 2.1)
      dR[i] = 1.5 + u * 2.9        // en radios del horizonte
      dA[i] = Math.random() * TAU
      dS[i] = rnd(1, 2.6)         // tamaño del punto
      dB[i] = rnd(0.55, 1)
    }
    for (let i = 0; i < L; i++) {
      lR[i] = rnd(1.06, 1.6)
      lA[i] = Math.random() * TAU
      lB[i] = rnd(0.4, 1)
    }
  }
  const nace = (i, lejosTodo) => {
    pr[i] = lejosTodo ? rnd(r0 * 1.2, lejos) : rnd(lejos * 0.55, lejos * 1.05)
    pa[i] = Math.random() * TAU
    pv[i] = -rnd(15, 45)
    pw[i] = rnd(0.8, 1.2)
    pc[i] = Math.random()
  }

  const medir = (ancho, alto, dpr) => {
    W = ancho; H = alto
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    cx = W / 2; cy = H * 0.5
    r0 = Math.max(46, Math.min(W * 0.1, H * 0.15, 118))
    lejos = Math.hypot(W, H) * 0.55
    fundido = ctx.createLinearGradient(0, 0, 0, H)
    ;[[0, 0], [0.09, 1], [0.91, 1], [1, 0]].forEach(([p, a]) => fundido.addColorStop(p, `rgba(0,0,0,${a})`))
    for (let i = 0; i < N; i++) nace(i, true)
    dibujar(0)
  }

  const caer = (dt) => {
    for (let i = 0; i < N; i++) {
      const r = Math.max(pr[i], 30)
      pv[i] -= (45 + 17000 / r) * dt            // atracción: crece al acercarse
      pv[i] *= 1 - 0.18 * dt
      pr[i] += pv[i] * dt
      pa[i] += pw[i] * 2.4 * Math.pow(r0 / r, 1.25) * dt // remolino: más rápido cerca
      if (pr[i] < r0 * 1.02) nace(i, false)
    }
  }

  const estela = (i, k) => {
    // posición del material (en el plano del disco, aplastado) hace `k` segundos
    const r = pr[i] - pv[i] * k
    const a = pa[i] - pw[i] * 2.4 * Math.pow(r0 / Math.max(r, 30), 1.25) * k
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6]
  }

  function dibujar(dt) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#02030c'
    ctx.fillRect(0, 0, W, H)
    // resplandor de fondo
    const bg = ctx.createRadialGradient(cx, cy, r0, cx, cy, lejos * 0.9)
    bg.addColorStop(0, 'rgba(255,140,60,0.13)')
    bg.addColorStop(0.35, 'rgba(60,40,140,0.08)')
    bg.addColorStop(1, 'rgba(2,3,12,0)')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)

    ctx.globalCompositeOperation = 'lighter'
    // material que cae: trazos que se alargan al acelerar
    ctx.lineCap = 'round'
    for (let i = 0; i < N; i++) {
      const cerca = Math.max(0, Math.min(1, 1 - (pr[i] - r0) / (lejos * 0.7)))
      const [x1, y1] = estela(i, 0)
      const [x0, y0] = estela(i, 0.03 + cerca * 0.1)
      ctx.globalAlpha = 0.07 + cerca * 0.5
      ctx.strokeStyle = cerca > 0.5 ? '#ffb56b' : pc[i] > 0.5 ? '#bfe6ff' : '#ffffff'
      ctx.lineWidth = 0.6 + cerca * 1.5
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
    }

    const roll = -0.2, cr = Math.cos(roll), sr = Math.sin(roll)
    const punto = (rad, ang, tam, brillo, lado) => {
      const ex = Math.cos(ang) * rad * r0
      const ey = Math.sin(ang) * rad * r0 * 0.27
      const x = cx + ex * cr - ey * sr, y = cy + ex * sr + ey * cr
      // efecto Doppler: el lado que viene hacia nosotros brilla más
      const dop = 0.55 + 0.6 * (0.5 - 0.5 * Math.cos(ang))
      const k = Math.min(1, (rad - 1.5) / 2.9)
      ctx.globalAlpha = Math.min(1, brillo * dop * (1 - k * 0.55))
      ctx.fillStyle = PALETA[Math.max(0, Math.min(47, Math.round(k * 47)))]
      ctx.fillRect(x, y, tam, tam)
    }
    // 1) mitad trasera del disco
    for (let i = 0; i < D; i++) {
      dA[i] += dt * 2.3 * Math.pow(1 / dR[i], 1.5) * 1.9
      if (Math.sin(dA[i]) < 0) punto(dR[i], dA[i], dS[i], dB[i], 0)
    }

    // 2) el horizonte: negro absoluto con un borde de luz muy fino
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    const halo = ctx.createRadialGradient(cx, cy, r0 * 0.96, cx, cy, r0 * 1.9)
    halo.addColorStop(0, 'rgba(255,170,90,0.5)')
    halo.addColorStop(0.18, 'rgba(255,120,50,0.2)')
    halo.addColorStop(1, 'rgba(255,100,40,0)')
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r0 * 1.9, 0, TAU); ctx.fill()
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, r0, 0, TAU); ctx.fill()
    ctx.strokeStyle = 'rgba(255,205,150,0.85)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(cx, cy, r0 * 1.015, 0, TAU); ctx.stroke()

    // 3) luz curvada alrededor del horizonte (el disco de atrás visto por encima y por debajo)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < L; i++) {
      lA[i] += dt * 0.9 / lR[i]
      const x = cx + Math.cos(lA[i]) * lR[i] * r0
      const y = cy + Math.sin(lA[i]) * lR[i] * r0 * 0.96
      ctx.globalAlpha = 0.5 * lB[i] * (0.55 + 0.45 * Math.cos(lA[i] - 1.2))
      ctx.fillStyle = PALETA[Math.round(((lR[i] - 1.06) / 0.55) * 20)]
      ctx.fillRect(x, y, 1.6, 1.6)
    }
    // 4) mitad delantera del disco
    for (let i = 0; i < D; i++) if (Math.sin(dA[i]) >= 0) punto(dR[i], dA[i], dS[i], dB[i], 1)

    // 5) estallido: onda, chorros polares y brillo
    if (estallido) {
      const k = estallido.t / estallido.dura
      const e = 1 - Math.pow(1 - k, 3)
      ctx.globalAlpha = (1 - k) * 0.9
      ctx.strokeStyle = '#ffd9a8'; ctx.lineWidth = 3 * (1 - k) + 0.5
      ctx.beginPath(); ctx.ellipse(cx, cy, r0 + e * lejos * 0.85, (r0 + e * lejos * 0.85) * 0.6, roll, 0, TAU); ctx.stroke()
      ctx.globalAlpha = (1 - k) * 0.35
      ctx.strokeStyle = '#7ccbff'; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.ellipse(cx, cy, r0 + e * lejos * 0.6, (r0 + e * lejos * 0.6) * 0.6, roll, 0, TAU); ctx.stroke()
      const jet = Math.sin(Math.min(1, k * 1.6) * Math.PI)
      for (const dir of [-1, 1]) {
        const g = ctx.createLinearGradient(cx, cy, cx, cy + dir * H * 0.62)
        g.addColorStop(0, `rgba(190,225,255,${0.55 * jet})`); g.addColorStop(1, 'rgba(190,225,255,0)')
        ctx.globalAlpha = 1; ctx.fillStyle = g
        ctx.fillRect(cx - r0 * 0.1 * (1 + jet), dir > 0 ? cy : cy - H * 0.62, r0 * 0.2 * (1 + jet), H * 0.62)
      }
      const f = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0 * (1.4 + jet * 1.8))
      f.addColorStop(0, `rgba(255,240,215,${0.55 * jet})`); f.addColorStop(1, 'rgba(255,200,140,0)')
      ctx.globalAlpha = 1; ctx.fillStyle = f
      ctx.fillRect(cx - r0 * 4, cy - r0 * 4, r0 * 8, r0 * 8)
    }
    ctx.globalAlpha = 1
    // los bordes de arriba y abajo se desvanecen en la página
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fundido; ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
  }

  const lanzarEstallido = () => {
    estallido = { t: 0, dura: 2.6 }
    // material expulsado: sale con fuerza y luego la gravedad lo vuelve a tragar
    for (let i = 0; i < 70; i++) {
      pr[i] = r0 * rnd(1.05, 1.4); pa[i] = Math.random() * TAU
      pv[i] = rnd(300, 620); pw[i] = rnd(0.9, 1.3)
    }
  }

  const b = bucle((ts) => {
    const dt = Math.min(0.05, (ts - ultimo) / 1000 || 0.016)
    ultimo = ts; t += dt
    caer(dt)
    proximoEstallido -= dt
    if (proximoEstallido <= 0 && !estallido) { lanzarEstallido(); proximoEstallido = rnd(8, 12) }
    if (estallido) { estallido.t += dt; if (estallido.t >= estallido.dura) estallido = null }
    dibujar(dt)
  })

  sembrarDisco()
  return {
    medir,
    correr() { if (!b.activo) { ultimo = performance.now(); b.correr() } },
    parar: b.parar,
  }
}
