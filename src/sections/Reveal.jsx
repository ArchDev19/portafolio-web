import { useEffect, useRef } from 'react'
import { enCola } from '../lib/cola.js'
import { isMotionPaused, prefersReducedMotion } from '../lib/motion.js'

// Burbuja manual: se ve la primera foto y, dentro de una burbuja que mueve la
// persona (cursor, dedo o flechas), una escena oculta: la segunda foto al centro,
// el hacker con lluvia matrix a la izquierda y el héroe a la derecha. Los dos de
// los lados se mecen como en un cómic animado; el héroe además toca la pantalla
// ("TOC") y guiña un ojo cuando la burbuja está sobre su cara.
const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<>{}[]$#*+=;'
const PASO = 16
const GOLPE = 1400 // ms entre toques del dedo
const tope = (v) => Math.max(0, Math.min(1, v))

export default function Reveal({ base, encima, hacker, heroe, heroeGuino, heroePuno, frases, golpe, grupo, alt }) {
  const textos = useRef({ frases, golpe }) // cambian con el idioma sin volver a cargar las fotos
  useEffect(() => { textos.current = { frases, golpe } }, [frases, golpe])
  const wrap = useRef(null)
  const canvas = useRef(null)

  useEffect(() => {
    const el = wrap.current, cv = canvas.current
    const ctx = cv.getContext('2d')
    const reduce = prefersReducedMotion()
    // ?demo, ?demo=izq, ?demo=der, ?demo=cara, ?demo=mano fijan un estado (para capturas)
    const demo = new URLSearchParams(location.search).get('demo')

    let W = 0, H = 0, dpr = 1, raf = 0
    const fotos = {}
    let frase = 0, enHeroe = false, cambio = 0, lluviaT = 0
    let reloj = 400, enCara = false, caraDesde = 0, zonaFija = 'centro'
    const lluvia = document.createElement('canvas')
    const lctx = lluvia.getContext('2d')
    let gotas = [], cols = 1
    // p: posición dibujada, t: destino, s: tamaño (0 oculta, 1 completa)
    const p = { x: 0, y: 0 }, t = { x: 0, y: 0 }
    let s = 0, st = 0, fase = 0

    // Difumina los bordes para que las fotos no terminen en un corte recto.
    const preparar = (img, izq = 0.08, der = 0.08, arriba = 0) => {
      const c = document.createElement('canvas')
      c.width = img.naturalWidth; c.height = img.naturalHeight
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      if (!izq && !der) return c
      g.globalCompositeOperation = 'destination-in'
      const gr = g.createLinearGradient(0, 0, c.width, 0)
      gr.addColorStop(0, 'rgba(0,0,0,0)')
      gr.addColorStop(izq, '#000')
      gr.addColorStop(1 - der, '#000')
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, c.width, c.height)
      if (arriba) {
        const gv = g.createLinearGradient(0, 0, 0, c.height)
        gv.addColorStop(0, 'rgba(0,0,0,0)')
        gv.addColorStop(arriba, '#000')
        g.fillStyle = gv
        g.fillRect(0, 0, c.width, c.height)
      }
      return c
    }

    // Las dos fotos son 3:4 y comparten encuadre: van en el mismo rectángulo, ancladas abajo.
    const marco = () => {
      const h = Math.min(H * 0.86, (W * 1.2) / 0.75)
      const w = h * 0.75
      return [(W - w) / 2, H - h, w, h]
    }

    const radio = () => Math.min(Math.max(Math.min(W, H) * 0.19, 84), 190)

    const ancha = () => W > 820
    // Dónde queda cada personaje lateral: [x, y, ancho, alto]. En pantalla ancha
    // se escalan para que la cara mida lo mismo que la del centro y los ojos
    // queden a la misma altura, aunque el cuerpo se salga de la escena.
    const lados = () => {
      if (ancha()) {
        const [, cy, , ch] = marco()
        const ojos = cy + ch * 0.374
        const hh = ch * 1.26, hd = ch * 1.5
        return {
          izq: [W * 0.15 - hh * 0.75 * 0.348, ojos - hh * 0.403, hh * 0.75, hh],
          der: [W * 0.86 - (hd / 1.5) * 0.649, ojos - hd * 0.364, hd / 1.5, hd],
        }
      }
      const wi = W * 1.05, wd = W * 0.95
      return { izq: [W * 0.27 - wi * 0.348, H - wi / 0.75, wi, wi / 0.75], der: [W - wd, H - wd * 1.5, wd, wd * 1.5] }
    }
    // En móvil los lados no caben a la vez: el tercio donde empiezas el toque elige cuál.
    const tercio = (x) => (x < W * 0.3 ? 'izq' : x > W * 0.7 ? 'der' : 'centro')
    // Cuánto se ve cada lado según dónde esté la burbuja (0 a 1).
    const alfaIzq = () => (ancha() ? tope((W * 0.46 - p.x) / (W * 0.1)) : Number(zonaFija === 'izq'))
    const alfaDer = () => (ancha() ? tope((p.x - W * 0.54) / (W * 0.1)) : Number(zonaFija === 'der'))
    const anchoLluvia = () => (ancha() ? W * 0.5 : W)
    const sobreCara = () => {
      if (s < 0.5 || alfaDer() < 0.5) return false
      const [x, y, w, h] = lados().der
      return Math.hypot((p.x - x - w * 0.649) / (w * 0.17), (p.y - y - h * 0.384) / (h * 0.12)) < 1
    }
    const quietos = () => reduce || isMotionPaused()

    // Vaivén de cómic animado: flota, respira y se inclina un poco.
    const vaiven = ([x, y, w, h], desfase) => {
      if (quietos()) return
      const seg = reloj / 1000 + desfase
      const px = x + w / 2, py = Math.min(H, y + h)
      ctx.translate(px, py + Math.sin(seg * 1.6) * 7)
      ctx.rotate(Math.sin(seg * 0.9) * 0.008)
      const k = 1.012 + Math.sin(seg * 1.2) * 0.012
      ctx.scale(k, k)
      ctx.translate(-px, -py)
    }

    const llover = () => {
      lctx.fillStyle = 'rgba(1,10,5,.07)'
      lctx.fillRect(0, 0, lluvia.width, lluvia.height)
      lctx.font = `600 ${PASO - 2}px 'JetBrains Mono', monospace`
      gotas.forEach((y, i) => {
        const letra = () => LETRAS[(Math.random() * LETRAS.length) | 0]
        lctx.fillStyle = '#25e06a'
        lctx.fillText(letra(), (i % cols) * PASO, (y - 1) * PASO)
        lctx.fillStyle = '#c8ffd9'
        lctx.fillText(letra(), (i % cols) * PASO, y * PASO)
        gotas[i] = y * PASO > lluvia.height && Math.random() > 0.8 ? 0 : y + 1
      })
    }

    // Texto de la viñeta: parte en líneas y reduce la letra hasta que quepa.
    const vineta = (texto, cx, cy, ancho, alto) => {
      let tam = alto * 0.34, lineas = []
      for (; tam > 7; tam -= 1) {
        ctx.font = `600 ${tam}px 'Instrument Sans', system-ui, sans-serif`
        lineas = ['']
        texto.split(' ').forEach((w) => {
          const prueba = `${lineas.at(-1)} ${w}`.trim()
          if (ctx.measureText(prueba).width <= ancho || !lineas.at(-1)) lineas[lineas.length - 1] = prueba
          else lineas.push(w)
        })
        if (lineas.length * tam * 1.15 <= alto && lineas.every((l) => ctx.measureText(l).width <= ancho)) break
      }
      ctx.fillStyle = '#0b0b10'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      lineas.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lineas.length - 1) / 2) * tam * 1.15))
    }

    // Héroe: cuerpo, guiño y la mano que golpea la pantalla con su onomatopeya.
    const dibujarHeroe = (caja) => {
      const [x, y, w, h] = caja
      const u = w / 1024 // píxel de la foto original a píxel de pantalla
      ctx.drawImage(fotos.der, x, y, w, h)
      const t0 = (reloj - caraDesde) % 2600
      const cerrado = demo === 'cara' || (enCara && (reduce || (t0 > 150 && t0 < 600)))
      if (cerrado && fotos.guino) ctx.drawImage(fotos.guino, x, y, w, h)

      // El puño va aparte: se balancea de lado a lado y en cada extremo golpea la pantalla.
      const fase = quietos() ? 0 : (reloj % GOLPE) / GOLPE
      const pulso = fase < 0.08 ? fase / 0.08 : tope(1 - (fase - 0.08) / 0.3) ** 2
      // -1 a la izquierda, 1 a la derecha; llega al extremo justo cuando toca (fase 0.08)
      const vaiv = quietos() ? 0 : Math.cos(Math.PI * (reloj / GOLPE - 0.08))
      const eje = [x + 460 * u, y + 1000 * u] // la muñeca
      const giro = vaiv * 0.11, lado = vaiv * 30 * u, k = 0.9 * (1 + pulso * 0.12)
      if (fotos.puno) {
        ctx.save()
        ctx.translate(eje[0] + lado, eje[1]); ctx.rotate(giro); ctx.scale(k, k); ctx.translate(-eje[0], -eje[1])
        ctx.drawImage(fotos.puno, x, y, w, h)
        ctx.restore()
      }
      if (quietos()) return

      const edad = ((fase - 0.08 + 1) % 1) * GOLPE
      const q = edad / 1200
      if (q >= 1) return
      // punta del dedo, donde está el destello, siguiendo al puño
      const px = x + 420 * u - eje[0], py = y + 1015 * u - eje[1]
      const dx = eje[0] + lado + (px * Math.cos(giro) - py * Math.sin(giro)) * k
      const dy = eje[1] + (px * Math.sin(giro) + py * Math.cos(giro)) * k
      const par = Math.floor((reloj - 0.08 * GOLPE) / GOLPE) % 2
      ctx.save()
      if (q < 0.4) {
        ctx.globalAlpha *= 1 - q / 0.4
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 4
        ctx.beginPath(); ctx.arc(dx, dy, 14 + q * 160, 0, Math.PI * 2); ctx.stroke()
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.3, r0 = 30 + q * 90, r1 = r0 + 26
          ctx.beginPath()
          ctx.moveTo(dx + Math.cos(a) * r0, dy + Math.sin(a) * r0)
          ctx.lineTo(dx + Math.cos(a) * r1, dy + Math.sin(a) * r1)
          ctx.stroke()
        }
      }
      ctx.restore()

      const salto = q < 0.15 ? 0.4 + (q / 0.15) * 0.85 : 1.25 - tope((q - 0.15) / 0.2) * 0.25
      const lejos = Math.min(1, radio() / 170) // en burbujas pequeñas, más cerca del dedo
      const tam = Math.max(18, Math.min(h * 0.042, radio() * 0.29))
      ctx.save()
      ctx.globalAlpha *= tope((1 - q) / 0.45)
      ctx.translate(dx + ((par ? 40 : -28) + (par ? 18 : -14) * q) * lejos, dy - (56 + 40 * q) * lejos)
      ctx.rotate(par ? 0.2 : -0.22)
      ctx.scale(salto, salto)
      ctx.font = `800 ${tam}px 'Unbounded', system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#111'
      ctx.lineWidth = tam * 0.22
      ctx.strokeText(textos.current.golpe, 0, 0)
      ctx.fillStyle = '#ffe14d'
      ctx.fillText(textos.current.golpe, 0, 0)
      ctx.restore()
    }

    // La escena que solo se ve a través de la burbuja.
    const escenaOculta = (R) => {
      const fondo = ctx.createRadialGradient(p.x, p.y - R * 0.3, R * 0.1, p.x, p.y, R * 1.15)
      fondo.addColorStop(0, '#1d4f7a')
      fondo.addColorStop(0.6, '#14285a')
      fondo.addColorStop(1, '#0a1030')
      ctx.fillStyle = fondo
      ctx.fillRect(0, 0, W, H)

      const { izq, der } = lados()
      const movil = !ancha()
      const ai = alfaIzq(), ad = alfaDer()

      // el centro va debajo: los lados, al aparecer, quedan por delante
      if (fotos.centro && (!movil || zonaFija === 'centro')) ctx.drawImage(fotos.centro, ...marco())

      if (ai > 0) {
        const mw = anchoLluvia()
        ctx.save()
        ctx.globalAlpha = ai
        ctx.drawImage(lluvia, 0, 0)
        if (!movil) {
          const corte = ctx.createLinearGradient(mw * 0.6, 0, mw, 0)
          corte.addColorStop(0, 'rgba(10,16,48,0)')
          corte.addColorStop(1, '#0a1030')
          ctx.fillStyle = corte
          ctx.fillRect(mw * 0.6, 0, mw * 0.4 + 1, H)
        }
        if (fotos.izq) { vaiven(izq, 0); ctx.drawImage(fotos.izq, ...izq) }
        ctx.restore()
      }
      if (ad > 0 && fotos.der) {
        const [x, y, w, h] = der
        ctx.save()
        ctx.globalAlpha = ad
        const rojo = ctx.createRadialGradient(x + w * 0.6, y + h * 0.5, w * 0.1, x + w * 0.6, y + h * 0.5, w * 0.9)
        rojo.addColorStop(0, '#b3121b')
        rojo.addColorStop(0.55, '#4a0710')
        rojo.addColorStop(1, 'rgba(10,16,48,0)')
        ctx.fillStyle = rojo
        ctx.fillRect(0, 0, W, H)
        vaiven(der, 1.7)
        dibujarHeroe(der)
        ctx.restore()
      }

      // la viñeta va por encima de todo para que siempre se pueda leer
      if (ad > 0 && fotos.globo) {
        const [x, y, w, h] = der
        ctx.save()
        ctx.globalAlpha = ad
        vaiven(der, 1.7)
        ctx.drawImage(fotos.globo, x, y, w, h)
        const frases = textos.current.frases
        if (frases.length) vineta(frases[frase % frases.length], x + w * 0.219, y + h * 0.168, w * 0.31, h * 0.095)
        ctx.restore()
      }
    }

    const contorno = (cx, cy, R, estira, angulo) => {
      ctx.beginPath()
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2
        const k = 1 + estira * Math.cos(2 * (a - angulo)) + estira * 0.45 * Math.sin(3 * a + fase)
        const x = cx + Math.cos(a) * R * k, y = cy + Math.sin(a) * R * k
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.closePath()
    }

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      if (!fotos.base) return
      ctx.drawImage(fotos.base, ...marco())
      if (s < 0.01) return

      const R = radio() * s
      const dx = t.x - p.x, dy = t.y - p.y
      const estira = reduce ? 0 : Math.min(Math.hypot(dx, dy) / 600, 0.13)
      const angulo = Math.atan2(dy, dx)

      // interior de la burbuja: se borra la primera foto y entra el otro ambiente
      ctx.save()
      contorno(p.x, p.y, R, estira, angulo)
      ctx.clip()
      ctx.clearRect(0, 0, W, H)
      // leve efecto de lente
      ctx.translate(p.x, p.y)
      ctx.scale(1.04, 1.04)
      ctx.translate(-p.x, -p.y)
      escenaOculta(R)
      // borde interior oscuro, como el canto de una esfera
      const canto = ctx.createRadialGradient(p.x, p.y, R * 0.62, p.x, p.y, R * 1.08)
      canto.addColorStop(0, 'rgba(6,10,28,0)')
      canto.addColorStop(1, 'rgba(6,10,28,.55)')
      ctx.fillStyle = canto
      ctx.fillRect(p.x - R * 1.4, p.y - R * 1.4, R * 2.8, R * 2.8)
      ctx.restore()

      // película de jabón
      ctx.save()
      const iris = ctx.createLinearGradient(p.x - R, p.y - R, p.x + R, p.y + R)
      iris.addColorStop(0, '#ffffff')
      iris.addColorStop(0.35, '#7ccbff')
      iris.addColorStop(0.65, '#5eead4')
      iris.addColorStop(0.85, '#ffb56b')
      iris.addColorStop(1, '#ffffff')
      contorno(p.x, p.y, R, estira, angulo)
      ctx.strokeStyle = iris
      ctx.lineWidth = 2
      ctx.shadowColor = 'rgba(124,203,255,.75)'
      ctx.shadowBlur = 26 * dpr
      ctx.stroke()
      // reflejos: media luna grande a la izquierda y un punto de luz arriba
      ctx.shadowColor = 'rgba(255,255,255,.9)'
      ctx.shadowBlur = 16 * dpr
      ctx.fillStyle = 'rgba(255,255,255,.7)'
      ctx.beginPath()
      ctx.arc(p.x, p.y, R * 0.95, Math.PI * 0.62, Math.PI * 1.38)
      ctx.quadraticCurveTo(p.x - R * 1.42, p.y, p.x + Math.cos(Math.PI * 0.62) * R * 0.95, p.y + Math.sin(Math.PI * 0.62) * R * 0.95)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(p.x + R * 0.5, p.y - R * 0.58, R * 0.13, R * 0.07, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // Solo anima mientras la burbuja se mueve o muestra algo animado; si no, se detiene.
    const tick = (ahora) => {
      const k = reduce ? 1 : 0.2
      p.x += (t.x - p.x) * k
      p.y += (t.y - p.y) * k
      s += (st - s) * k
      const quieta = Math.hypot(t.x - p.x, t.y - p.y) < 0.4 && Math.abs(st - s) < 0.004
      if (quieta) { p.x = t.x; p.y = t.y; s = st } else fase += 0.14

      reloj = ahora
      const vivo = s > 0.01 && !quietos()
      const heroeAhora = s > 0.01 && alfaDer() > 0.9
      if (heroeAhora && !enHeroe) { if (cambio) frase++; cambio = ahora }
      else if (heroeAhora && vivo && ahora - cambio > 4500) { frase++; cambio = ahora }
      enHeroe = heroeAhora
      const cara = sobreCara()
      if (cara && !enCara) caraDesde = ahora
      enCara = cara
      const lloviendo = vivo && alfaIzq() > 0
      if (lloviendo && ahora - lluviaT > 60) { llover(); lluviaT = ahora }

      el.classList.toggle('is-izq', s > 0.5 && alfaIzq() > 0.5)
      draw()
      const animando = vivo && (alfaIzq() > 0 || alfaDer() > 0)
      raf = !quieta || animando || cara ? requestAnimationFrame(tick) : 0
    }
    const despertar = () => { if (!raf) raf = requestAnimationFrame(tick) }

    const llevar = (x, y) => {
      t.x = x; t.y = y
      if (s < 0.01) { p.x = x; p.y = y }
      st = 1
      el.classList.add('is-used')
      despertar()
    }
    const ocultar = () => { st = 0; despertar() }

    const move = (e) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left
      if (e.type === 'pointerdown' || (e.pointerType === 'mouse' && !e.buttons)) zonaFija = tercio(x)
      llevar(x, e.clientY - r.top)
    }
    // con el dedo la burbuja se queda donde la sueltas
    const leave = (e) => { if (e.pointerType === 'mouse') ocultar() }
    const key = (e) => {
      if (e.target !== el) return
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (e.key === 'Escape') return ocultar()
      if (!d) return
      e.preventDefault()
      if (st === 0) return llevar(W / 2, H * 0.45)
      const x = Math.max(0, Math.min(W, t.x + d[0] * 32))
      zonaFija = tercio(x)
      llevar(x, Math.max(0, Math.min(H, t.y + d[1] * 32)))
    }

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2)
      W = el.clientWidth; H = el.clientHeight
      cv.width = W * dpr; cv.height = H * dpr
      lluvia.width = Math.ceil(anchoLluvia()); lluvia.height = H
      lctx.fillStyle = '#010a05'; lctx.fillRect(0, 0, lluvia.width, H)
      cols = Math.ceil(lluvia.width / PASO)
      // dos gotas por columna para que la lluvia se vea tupida
      gotas = Array.from({ length: cols * 2 }, () => (Math.random() * (H / PASO)) | 0)
      for (let i = 0; i < 70; i++) llover()
      if (demo !== null) {
        const [dx, dy, dw, dh] = lados().der
        const punto = {
          izq: [W * 0.17, H * 0.5],
          der: [dx + dw * 0.22, dy + dh * 0.19],
          cara: [dx + dw * 0.649, dy + dh * 0.39],
          mano: [dx + dw * 0.41, dy + dh * 0.64],
        }[demo] ?? [W * 0.55, H * 0.62]
        p.x = t.x = punto[0]; p.y = t.y = punto[1]
        zonaFija = ['der', 'cara', 'mano'].includes(demo) ? 'der' : tercio(punto[0])
        el.classList.toggle('is-izq', demo === 'izq')
        s = st = 1
      }
      draw()
    }

    let vivo = true
    const cargar = (nombre, src, ...bordes) => {
      const img = new Image()
      img.src = encodeURI(src)
      return img.decode().then(() => { if (vivo) { fotos[nombre] = preparar(img, ...bordes); draw() } })
    }
    // Capa del mismo tamaño que la foto del héroe con solo una parte visible.
    const recorte = (img, trazar) => {
      const c = document.createElement('canvas')
      c.width = img.width; c.height = img.height
      const g = c.getContext('2d')
      trazar(g)
      g.globalCompositeOperation = 'source-in'
      g.drawImage(img, 0, 0)
      return c
    }
    const tareas = [
      ['base', base], ['centro', encima], ['izq', hacker], ['guino', heroeGuino, 0, 0], ['puno', heroePuno, 0, 0],
    ].map((foto) => enCola(() => cargar(...foto)))
    tareas.push(enCola(() => cargar('der', heroe, 0.2, 0.08, 0.1).then(() => {
      if (!vivo) return
      const img = new Image()
      img.src = encodeURI(heroe)
      img.decode().then(() => {
        if (!vivo) return
        const original = preparar(img, 0.001, 0.001)
        // viñeta de diálogo, con su pico
        fotos.globo = recorte(original, (g) => {
          g.beginPath(); g.ellipse(224, 258, 191, 101, 0, 0, Math.PI * 2); g.fill()
          g.beginPath(); g.moveTo(292, 345); g.lineTo(345, 335); g.lineTo(366, 388); g.fill()
        })
        draw()
      })
    })))

    const ro = new ResizeObserver(resize)
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.05) return
      cancelAnimationFrame(raf)
      raf = 0
      s = st = 0
      el.classList.remove('is-izq')
      draw()
    }, { threshold: [0, 0.05] })
    if (demo === null) io.observe(el)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', move)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('keydown', key)
    el.addEventListener('blur', ocultar)

    return () => {
      vivo = false
      tareas.forEach((soltar) => soltar())
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', move)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('keydown', key)
      el.removeEventListener('blur', ocultar)
    }
  }, [base, encima, hacker, heroe, heroeGuino, heroePuno])

  return (
    <div className="reveal" ref={wrap} tabIndex={0} role="group" aria-label={grupo}>
      <canvas ref={canvas} role="img" aria-label={alt} />
    </div>
  )
}
