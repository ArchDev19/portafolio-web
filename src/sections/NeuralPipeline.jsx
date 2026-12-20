import * as THREE from 'three'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier'
import { prepararEscena, Ritmo } from '../lib/escena3d.jsx'
import { useAutoMotion } from '../lib/motion.js'

// "Del commit a producción" en 3D: cada paso es una tarjeta con física que flota en su sitio, atraída
// hacia él por un resorte. Al hacer clic en una, el golpe pasa de tarjeta en tarjeta (reacción en cadena)
// y poco a poco todas vuelven a acomodarse. Detrás, la red neuronal: se desvanece donde pasa el cursor
// y vuelve cuando el cursor se aparta.

const CELESTE = new THREE.Color('#7ccbff')
const MINT = new THREE.Color('#5eead4')
const AMBER = new THREE.Color('#ffb56b')
const SEG_TIME = 0.95
const CARD_W = 2.1, CARD_H = 1.32, CARD_D = 0.11
const FADE_R0 = 0.9, FADE_R1 = 2.7 // dentro de R0 se apaga del todo; pasando R1 está intacta

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

function rng(seed) {
  let a = seed
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let glowTex = null
function glow() {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.18, 'rgba(255,255,255,0.75)')
  r.addColorStop(0.45, 'rgba(255,255,255,0.18)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  glowTex = new THREE.CanvasTexture(c)
  glowTex.colorSpace = THREE.SRGBColorSpace
  return glowTex
}

function useLayout(n, vertical) {
  return useMemo(() => {
    const rand = rng(1907)
    const pasos = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1)
      return vertical
        ? new THREE.Vector3(i % 2 ? vertical : -vertical, 5.4 - t * 10.8, Math.cos(t * Math.PI * 3) * 0.5)
        : new THREE.Vector3(-6.15 + t * 12.3, (i % 2 ? -1.75 : 1.75) + Math.sin(t * Math.PI * 2) * 0.55, Math.cos(t * Math.PI * 2.5) * 0.6)
    })
    const axones = pasos.slice(0, -1).map((a, i) => {
      const b = pasos[i + 1]
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3((rand() - 0.5) * 0.6, (rand() - 0.5) * 1.2, (rand() - 0.5) * 1.4))
      return new THREE.QuadraticBezierCurve3(a, mid, b)
    })
    const span = vertical ? [2.9 + vertical * 2, 12.5, 3] : [15, 8, 3.5]
    const fondo = Array.from({ length: vertical ? 46 : 70 }, () =>
      new THREE.Vector3((rand() - 0.5) * span[0] , (rand() - 0.5) * span[1], (rand() - 0.5) * span[2] - 1.2),
    )
    const aristas = []
    fondo.forEach((p, i) => {
      let best = 0, bd = Infinity
      pasos.forEach((q, j) => { const d = p.distanceTo(q); if (d < bd) { bd = d; best = j } })
      if (bd < 3.2) aristas.push([p, pasos[best]])
      fondo.forEach((q, j) => { if (j > i && p.distanceTo(q) < 1.7) aristas.push([p, q]) })
    })
    return { pasos, axones, fondo, aristas }
  }, [n, vertical])
}

// Carga un icono SVG como imagen con su tamaño natural.
const iconos = new Map()
function icono(src) {
  if (!iconos.has(src)) {
    iconos.set(src, new Promise((res) => {
      const im = new Image()
      im.onload = () => res(im)
      im.onerror = () => res(null)
      im.src = src
    }))
  }
  return iconos.get(src)
}

// Cara de cada tarjeta: número, nombre del paso y sus herramientas sobre placas claras.
const respiro = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 30)))
const ESCALA = 1.4 // el lienzo mide 680 puntos y en pantalla la tarjeta ocupa unos 350 píxeles

function useCardTextures(herramientas, nombres) {
  const [texs, setTexs] = useState(null)
  useEffect(() => {
    let vivo = true
    ;(async () => {
      await (document.fonts?.ready ?? Promise.resolve())
      const out = []
      for (let i = 0; i < herramientas.length; i++) {
        const d = { paso: nombres[i], herramientas: herramientas[i] }
        await respiro() // una tarjeta por rato libre
        if (!vivo) return
        const imgs = await Promise.all(d.herramientas.map((h) => icono(h.src)))
        const W = 680, H = Math.round((W * CARD_H) / CARD_W)
        const c = document.createElement('canvas')
        c.width = Math.round(W * ESCALA); c.height = Math.round(H * ESCALA)
        const g = c.getContext('2d')
        g.scale(ESCALA, ESCALA)
        const bg = g.createLinearGradient(0, 0, W, H)
        bg.addColorStop(0, '#13204f'); bg.addColorStop(1, '#070d24')
        g.fillStyle = bg; g.fillRect(0, 0, W, H)
        g.strokeStyle = 'rgba(124,203,255,.55)'; g.lineWidth = 4
        g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 34); g.stroke()
        g.fillStyle = 'rgba(124,203,255,.10)'
        g.font = '800 250px Unbounded, system-ui, sans-serif'
        g.textAlign = 'right'; g.fillText(String(i + 1), W - 30, H - 24)
        g.textAlign = 'left'
        g.fillStyle = '#5eead4'
        g.font = '500 30px "JetBrains Mono", monospace'
        g.fillText(String(i + 1).padStart(2, '0'), 44, 70)
        g.fillStyle = '#eaf1ff'
        g.font = '700 44px Unbounded, system-ui, sans-serif'
        // parte el nombre en dos líneas si no cabe
        const palabras = d.paso.split(' ')
        let l1 = d.paso, l2 = ''
        if (g.measureText(d.paso).width > W - 90 && palabras.length > 1) {
          const mid = Math.ceil(palabras.length / 2)
          l1 = palabras.slice(0, mid).join(' '); l2 = palabras.slice(mid).join(' ')
        }
        g.fillText(l1, 44, 130, W - 88)
        if (l2) g.fillText(l2, 44, 182, W - 88)
        // herramientas
        let x = 44
        const y0 = H - 128, h = 84
        d.herramientas.forEach((hh, k) => {
          const im = imgs[k]
          const ar = im && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 1
          const iw = Math.min(150, h * 0.62 * ar), ih = iw / ar
          const pw = iw + 30
          if (x + pw > W - 30) return
          g.fillStyle = 'rgba(244,247,255,.94)'
          g.beginPath(); g.roundRect(x, y0, pw, h, 18); g.fill()
          if (im) g.drawImage(im, x + 15, y0 + (h - ih) / 2, iw, ih)
          x += pw + 14
        })
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 12
        t.generateMipmaps = true
        t.minFilter = THREE.LinearMipmapLinearFilter
        out.push(t)
      }
      if (vivo) setTexs(out)
    })()
    return () => { vivo = false }
  }, [herramientas, nombres])
  useEffect(() => () => texs?.forEach((t) => t.dispose()), [texs])
  return texs
}

// Fondo: una red neuronal profunda de capas. Los impulsos viajan de la entrada a la salida una y otra vez,
// encendiendo cada neurona al pasar. Se desvanece donde está el cursor, igual que la red de los pasos.
const CAPAS_N = [4, 7, 9, 10, 9, 7, 4]
function Capas({ cur, live }) {
  const tex = glow()
  const red = useMemo(() => {
    const rand = rng(404)
    const capas = CAPAS_N.map((m, l) =>
      Array.from({ length: m }, (_, k) => {
        const y = (k - (m - 1) / 2) * (6.6 / Math.max(m - 1, 5)) + (rand() - 0.5) * 0.35
        return new THREE.Vector3(-9.2 + l * (18.4 / (CAPAS_N.length - 1)) + (rand() - 0.5) * 0.4, y, -3.2 - rand() * 1.6)
      }),
    )
    const nodos = capas.flat()
    const base = []; capas.reduce((o, c) => { base.push(o); return o + c.length }, 0)
    const aristas = []
    for (let l = 0; l < capas.length - 1; l++) {
      for (let a = 0; a < capas[l].length; a++) for (let b = 0; b < capas[l + 1].length; b++) aristas.push({ a: base[l] + a, b: base[l + 1] + b, l, mid: capas[l][a].clone().lerp(capas[l + 1][b], 0.5) })
    }
    const lineas = []; aristas.forEach((e) => lineas.push(nodos[e.a], nodos[e.b]))
    const geoL = new THREE.BufferGeometry().setFromPoints(lineas)
    geoL.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lineas.length * 3).fill(1), 3))
    const geoN = new THREE.BufferGeometry().setFromPoints(nodos)
    geoN.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nodos.length * 3).fill(1), 3))
    // aristas que salen de cada nodo, para encadenar los impulsos hacia adelante
    const salen = nodos.map(() => [])
    aristas.forEach((e, i) => salen[e.a].push(i))
    const capaDe = []; capas.forEach((c, l) => c.forEach(() => capaDe.push(l)))
    return { nodos, aristas, lineas, geoL, geoN, salen, capaDe, fadeL: new Float32Array(lineas.length).fill(1), fadeN: new Float32Array(nodos.length).fill(1), act: new Float32Array(nodos.length), base }
  }, [])

  const NP = 46
  const pulsos = useRef(null)
  const puntos = useRef()
  const geoP = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NP * 3), 3))
    return g
  }, [])
  if (!pulsos.current) {
    const rand = rng(11)
    pulsos.current = Array.from({ length: NP }, () => ({ e: -1, t: 0, v: 0.5 + rand() * 0.5, espera: rand() * 4 }))
  }

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const { cur: c } = { cur: cur.current }
    const fadeTo = (p) => (c.hay ? ss(FADE_R0 + 0.3, FADE_R1 + 0.8, Math.hypot(p.x - c.x, p.y - c.y)) : 1)
    const tasa = Math.min(1, dt * 6)
    const colL = red.geoL.attributes.color
    for (let i = 0; i < red.aristas.length; i++) {
      const e = red.aristas[i]
      const f = fadeTo(e.mid)
      for (const v of [i * 2, i * 2 + 1]) {
        red.fadeL[v] += (f - red.fadeL[v]) * tasa
        colL.array[v * 3] = colL.array[v * 3 + 1] = colL.array[v * 3 + 2] = red.fadeL[v]
      }
    }
    colL.needsUpdate = true
    const colN = red.geoN.attributes.color
    for (let i = 0; i < red.nodos.length; i++) {
      red.act[i] *= Math.exp(-dt * 2.2)
      red.fadeN[i] += (fadeTo(red.nodos[i]) - red.fadeN[i]) * tasa
      const b = (0.35 + red.act[i] * 1.3) * red.fadeN[i]
      colN.array[i * 3] = b; colN.array[i * 3 + 1] = b; colN.array[i * 3 + 2] = b
    }
    colN.needsUpdate = true

    // impulsos: nacen en la capa de entrada y avanzan capa a capa hasta la salida
    const pos = geoP.attributes.position, col = geoP.attributes.color
    pulsos.current.forEach((p, i) => {
      if (p.e < 0) {
        p.espera -= dt
        if (p.espera > 0 || !live) { pos.array[i * 3 + 2] = 99; return }
        const inicio = Math.floor(Math.random() * CAPAS_N[0])
        const sal = red.salen[inicio]
        p.e = sal[Math.floor(Math.random() * sal.length)]; p.t = 0
        red.act[red.aristas[p.e].a] = 1
      }
      if (live) p.t += dt * p.v
      const ar = red.aristas[p.e]
      if (p.t >= 1) {
        red.act[ar.b] = Math.min(1.4, red.act[ar.b] + 0.9)
        const sal = red.salen[ar.b]
        if (!sal.length) { p.e = -1; p.espera = 0.2 + Math.random() * 1.6; pos.array[i * 3 + 2] = 99; return }
        p.e = sal[Math.floor(Math.random() * sal.length)]; p.t = 0
      }
      const a = red.nodos[red.aristas[p.e].a], b = red.nodos[red.aristas[p.e].b]
      pos.array[i * 3] = a.x + (b.x - a.x) * p.t
      pos.array[i * 3 + 1] = a.y + (b.y - a.y) * p.t
      pos.array[i * 3 + 2] = a.z + (b.z - a.z) * p.t
      const f = fadeTo({ x: pos.array[i * 3], y: pos.array[i * 3 + 1] })
      col.array[i * 3] = col.array[i * 3 + 1] = col.array[i * 3 + 2] = f
    })
    pos.needsUpdate = true; col.needsUpdate = true
  })

  return (
    <group>
      <lineSegments geometry={red.geoL}>
        <lineBasicMaterial color={CELESTE} vertexColors transparent opacity={0.075} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <points geometry={red.geoN}>
        <pointsMaterial map={tex} color={CELESTE} vertexColors size={0.42} transparent opacity={0.9} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <points geometry={geoP} frustumCulled={false}>
        <pointsMaterial map={tex} color={MINT} vertexColors size={0.55} transparent opacity={1} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  )
}

function Scene({ herramientas: data, nombres, vertical, live, hover, alTerminar }) {
  const { pasos, axones, fondo, aristas } = useLayout(data.length, vertical)
  const texs = useCardTextures(data, nombres)
  const halos = useRef([])
  const nucleos = useRef([])
  const axonMats = useRef([])
  const impulso = useRef()
  const chispas = useRef([])
  const flash = useRef(data.map(() => 0))
  const last = useRef(-1)
  const cuerpos = useRef([])
  const mats = useRef([])
  const ajuste = useRef(data.map(() => 0)) // 0 = recién golpeada (resorte suave), 1 = ya asentada
  const pend = useRef([])
  const { camera, gl } = useThree()
  const tex = glow()
  const n = data.length

  const dendritas = useMemo(() => {
    const rand = rng(77)
    return data.map((d, i) =>
      d.map((_, k, arr) => {
        const ang = (k / arr.length) * Math.PI * 2 + rand() * 0.8
        const r = 0.7 + rand() * 0.3
        return pasos[i].clone().add(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, (rand() - 0.5) * 0.6 - 0.3))
      }),
    )
  }, [data, pasos])

  // geometrías con color por vértice: el color es la transparencia, así se pueden desvanecer por zonas
  const red = useMemo(() => {
    const pts = []
    aristas.forEach(([a, b]) => pts.push(a, b))
    dendritas.forEach((ds, i) => ds.forEach((p) => pts.push(pasos[i], p)))
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pts.length * 3).fill(1), 3))
    return { geo, pts, fade: new Float32Array(pts.length).fill(1) }
  }, [aristas, dendritas, pasos])
  const nodos = useMemo(() => {
    const pts = [...fondo, ...dendritas.flat()]
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pts.length * 3).fill(1), 3))
    return { geo, pts, fade: new Float32Array(pts.length).fill(1) }
  }, [fondo, dendritas])
  const axs = useMemo(
    () => axones.map((c) => {
      const pts = c.getPoints(40)
      const geo = new THREE.BufferGeometry().setFromPoints(pts)
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pts.length * 3).fill(1), 3))
      return { geo, pts, fade: new Float32Array(pts.length).fill(1) }
    }),
    [axones],
  )
  const fadeN = useRef(new Float32Array(n).fill(1)) // desvanecimiento de cada neurona

  const viajes = useRef(null)
  if (!viajes.current) {
    const rand = rng(5)
    viajes.current = Array.from({ length: 7 }, () => ({ e: Math.floor(rand() * aristas.length), t: rand(), v: 0.35 + rand() * 0.5, rand }))
  }

  // posiciones de reposo de las tarjetas: delante de su neurona
  const casa = useMemo(() => pasos.map((p) => new THREE.Vector3(p.x, p.y, p.z + 0.9)), [pasos])

  const golpear = (i, dir = 1, fuerza = 1) => {
    const b = cuerpos.current[i]
    if (!b) return
    const f = 3.4 * fuerza
    const v = b.linvel()
    b.setLinvel({ x: v.x + (Math.random() - 0.5) * 2.2 + dir * 0.9 * fuerza, y: v.y + (Math.random() - 0.3) * 2.2, z: v.z - f }, true)
    const w = b.angvel()
    b.setAngvel({ x: w.x + (Math.random() - 0.5) * 7 * fuerza, y: w.y + (Math.random() - 0.5) * 8 * fuerza, z: w.z + (Math.random() - 0.5) * 5 * fuerza }, true)
    ajuste.current[i] = 0
    flash.current[i] = 1
  }
  const clic = (i) => {
    golpear(i, 0, 1)
    // reacción en cadena: el golpe viaja hacia los dos lados y se va apagando
    for (let d = 1; d < n; d++) {
      for (const j of [i - d, i + d]) {
        if (j < 0 || j >= n) continue
        pend.current.push({ t: performance.now() + d * 135, j, dir: Math.sign(j - i), fuerza: Math.pow(0.74, d) })
      }
    }
  }

  // arrastrar una tarjeta: pasa a ser cinemática (empuja a las demás al chocar) y al soltarla vuelve a su sitio
  const arr = useRef(null)
  const cur = useRef({ x: 0, y: 0, hay: false })
  const planoZ = (ndc, z, out) => {
    vec.set(ndc.x, ndc.y, 0.5).unproject(camera)
    dir.copy(vec).sub(camera.position).normalize()
    return out.copy(camera.position).addScaledVector(dir, (z - camera.position.z) / dir.z)
  }
  const empezar = (i, e) => {
    const b = cuerpos.current[i]
    if (!b) return
    e.stopPropagation()
    const r = gl.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    const p = b.translation()
    const punto = planoZ(ndc, p.z, new THREE.Vector3())
    arr.current = { i, ndc, off: new THREE.Vector3(p.x - punto.x, p.y - punto.y, 0), pos: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(), moved: 0, x0: e.clientX, y0: e.clientY }
    b.setBodyType(2, true) // cinemática: la mueve el cursor
    ajuste.current[i] = 0
    flash.current[i] = Math.max(flash.current[i], 0.7)
    gl.domElement.style.cursor = 'grabbing'
    const mueve = (ev) => {
      const a = arr.current
      if (!a) return
      a.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -(((ev.clientY - r.top) / r.height) * 2 - 1))
      a.moved = Math.max(a.moved, Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0))
    }
    const suelta = () => {
      window.removeEventListener('pointermove', mueve)
      window.removeEventListener('pointerup', suelta)
      window.removeEventListener('pointercancel', suelta)
      const a = arr.current
      arr.current = null
      gl.domElement.style.cursor = ''
      if (!a) return
      b.setBodyType(0, true)
      const sp = a.v.length()
      if (a.moved < 6) { clic(a.i); return } // un toque sin arrastrar: golpe en cadena
      b.setLinvel({ x: clamp(a.v.x, -14, 14), y: clamp(a.v.y, -14, 14), z: 0 }, true)
      ajuste.current[a.i] = 0
      // soltarla con fuerza también sacude a las vecinas, de cerca a lejos
      if (sp > 2.5) {
        for (let d = 1; d < n; d++) for (const j of [a.i - d, a.i + d]) {
          if (j < 0 || j >= n) continue
          pend.current.push({ t: performance.now() + d * 120, j, dir: Math.sign(j - a.i), fuerza: clamp(sp / 9, 0.3, 1) * Math.pow(0.7, d) })
        }
      }
    }
    window.addEventListener('pointermove', mueve)
    window.addEventListener('pointerup', suelta)
    window.addEventListener('pointercancel', suelta)
  }

  const vec = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const objetivo = useMemo(() => new THREE.Vector3(), [])
  const cursor = useMemo(() => new THREE.Vector3(), [])
  const qe = useMemo(() => new THREE.Quaternion(), [])

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const t = state.clock.elapsedTime
    const ahora = performance.now()

    // golpes pendientes de la cadena
    if (pend.current.length) {
      pend.current = pend.current.filter((g) => {
        if (ahora < g.t) return true
        golpear(g.j, g.dir, g.fuerza)
        return false
      })
    }

    // la tarjeta que se arrastra sigue al cursor (con un poco de retraso) y se inclina según su velocidad
    const A = arr.current
    if (A) {
      const b = cuerpos.current[A.i]
      planoZ(A.ndc, A.pos.z, objetivo)
      objetivo.x += A.off.x; objetivo.y += A.off.y
      const kx = 1 - Math.exp(-dt * 22)
      const nx = A.pos.x + (objetivo.x - A.pos.x) * kx, ny = A.pos.y + (objetivo.y - A.pos.y) * kx
      A.v.x += ((nx - A.pos.x) / dt - A.v.x) * 0.4
      A.v.y += ((ny - A.pos.y) / dt - A.v.y) * 0.4
      A.pos.x = nx; A.pos.y = ny
      b?.setNextKinematicTranslation({ x: nx, y: ny, z: A.pos.z })
      qe.setFromEuler(new THREE.Euler(clamp(-A.v.y * 0.05, -0.5, 0.5), clamp(A.v.x * 0.06, -0.6, 0.6), clamp(-A.v.x * 0.03, -0.35, 0.35)))
      b?.setNextKinematicRotation({ x: qe.x, y: qe.y, z: qe.z, w: qe.w })
    }

    // resorte hacia el sitio de cada tarjeta: firme en reposo, suave justo después de un golpe
    for (let i = 0; i < n; i++) {
      const b = cuerpos.current[i]
      if (!b || (A && A.i === i)) continue
      ajuste.current[i] = Math.min(1, ajuste.current[i] + dt / 2.6)
      const k = 5 + 24 * ajuste.current[i] * ajuste.current[i]
      const c = 1.7 + 1.4 * ajuste.current[i]
      const p = b.translation(), v = b.linvel()
      const hx = casa[i].x, hy = casa[i].y + Math.sin(t * 0.9 + i * 1.3) * 0.07, hz = casa[i].z + Math.cos(t * 0.7 + i) * 0.05
      b.setLinvel({
        x: v.x + ((hx - p.x) * k - v.x * c) * dt,
        y: v.y + ((hy - p.y) * k - v.y * c) * dt,
        z: v.z + ((hz - p.z) * k - v.z * c) * dt,
      }, true)
      // y el giro vuelve a mirar al frente
      const r = b.rotation(), w = b.angvel()
      qe.set(r.x, r.y, r.z, r.w)
      const s = r.w < 0 ? -2 : 2
      const kr = 7 + 26 * ajuste.current[i], cr = 1.9 + 1.2 * ajuste.current[i]
      b.setAngvel({
        x: w.x + (-s * r.x * kr - w.x * cr) * dt,
        y: w.y + (-s * r.y * kr - w.y * cr) * dt,
        z: w.z + (-s * r.z * kr - w.z * cr) * dt,
      }, true)
      const m = mats.current[i]
      if (m) m.emissiveIntensity = flash.current[i] * 0.6
    }

    // dónde está el cursor sobre el plano de la red
    let hay = hover.current
    if (hay) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(camera)
      dir.copy(vec).sub(camera.position).normalize()
      const k = -camera.position.z / dir.z
      cursor.copy(camera.position).addScaledVector(dir, k)
    }
    cur.current.x = cursor.x; cur.current.y = cursor.y; cur.current.hay = !!hay
    const fadeTo = (p) => (hay ? ss(FADE_R0, FADE_R1, Math.hypot(p.x - cursor.x, p.y - cursor.y)) : 1)
    const tasa = Math.min(1, dt * 7)
    const actualizar = (obj, nombre) => {
      const col = obj.geo.attributes.color
      for (let i = 0; i < obj.pts.length; i++) {
        const f = (obj.fade[i] += (fadeTo(obj.pts[i]) - obj.fade[i]) * tasa)
        col.array[i * 3] = col.array[i * 3 + 1] = col.array[i * 3 + 2] = f
      }
      col.needsUpdate = true
    }
    actualizar(red); actualizar(nodos); axs.forEach(actualizar)

    // neuronas y su impulso
    const fase = live ? t / SEG_TIME : 0
    const seg = Math.floor(fase) % (n - 1)
    const f = fase - Math.floor(fase)
    if (live && seg !== last.current) { flash.current[seg] = Math.max(flash.current[seg], 0.6); last.current = seg }
    if (live && f > 0.86) flash.current[seg + 1] = Math.max(flash.current[seg + 1], (f - 0.86) / 0.14)
    const decay = Math.exp(-dt * 2.6)
    for (let i = 0; i < n; i++) {
      const fl = (flash.current[i] *= decay)
      fadeN.current[i] += (fadeTo(pasos[i]) - fadeN.current[i]) * tasa
      const fn = fadeN.current[i]
      const breathe = 1 + Math.sin(t * 2.1 + i * 0.9) * 0.07
      const h = halos.current[i]
      if (h) {
        h.scale.setScalar((0.95 + fl * 1.5) * breathe)
        h.material.opacity = (0.45 + fl * 0.55) * fn
        h.material.color.copy(CELESTE).lerp(MINT, Math.min(1, fl * 1.2))
      }
      const c = nucleos.current[i]
      if (c) { c.scale.setScalar(1 + fl * 0.6); c.material.opacity = fn }
    }
    axonMats.current.forEach((m, i) => {
      if (!m) return
      const on = live && i === seg ? 0.55 : 0
      m.opacity += (0.22 + on - m.opacity) * Math.min(1, dt * 6)
    })

    const p = impulso.current
    if (p) {
      p.visible = live
      if (live) {
        const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2
        p.position.copy(axones[seg].getPoint(e))
        p.scale.setScalar(0.62 + Math.sin(f * Math.PI) * 0.3)
        p.material.opacity = fadeTo(p.position)
      }
    }
    viajes.current.forEach((v, i) => {
      const s = chispas.current[i]
      if (!s) return
      s.visible = live
      if (!live) return
      v.t += dt * v.v
      if (v.t >= 1) { v.t = 0; v.e = Math.floor(v.rand() * aristas.length) }
      const [a, b] = aristas[v.e]
      s.position.copy(a).lerp(b, v.t)
      s.material.opacity = Math.sin(v.t * Math.PI) * 0.8 * fadeTo(s.position)
    })

    // la cámara sigue un poco al puntero (paralaje)
    // encuadre: que quepan las 8 tarjetas a lo ancho aunque cambie la proporción
    const asp = state.size.width / state.size.height
    const zObj = vertical ? 18.6 : clamp(17.4 / (2 * Math.tan((camera.fov * Math.PI) / 360) * asp), 8.4, 22)
    camera.position.z += (zObj - camera.position.z) * Math.min(1, dt * 4)
    camera.position.x += (state.pointer.x * 0.7 - camera.position.x) * Math.min(1, dt * 2.5)
    camera.position.y += (state.pointer.y * 0.4 - camera.position.y) * Math.min(1, dt * 2.5)
    camera.lookAt(0, 0, 0)
  })

  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[-3, 5, 6]} intensity={2.2} color="#dff2ff" />
      <pointLight position={[4, -3, 5]} intensity={18} color="#ffb56b" />

      {/* la red, detrás */}
      <lineSegments geometry={red.geo}>
        <lineBasicMaterial color={CELESTE} vertexColors transparent opacity={0.13} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <points geometry={nodos.geo}>
        <pointsMaterial color={CELESTE} vertexColors size={0.07} transparent opacity={0.7} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      {axs.map((a, i) => (
        <line key={i} geometry={a.geo}>
          <lineBasicMaterial ref={(m) => (axonMats.current[i] = m)} color={CELESTE} vertexColors transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
        </line>
      ))}
      {pasos.map((p, i) => (
        <group key={i} position={p}>
          <sprite ref={(s) => (halos.current[i] = s)} scale={0.95}>
            <spriteMaterial map={tex} color={CELESTE} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
          <mesh ref={(m) => (nucleos.current[i] = m)}>
            <sphereGeometry args={[0.11, 20, 20]} />
            <meshBasicMaterial color="#eaf8ff" transparent />
          </mesh>
        </group>
      ))}
      <sprite ref={impulso} scale={0.7}>
        <spriteMaterial map={tex} color={MINT} transparent opacity={1} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      {viajes.current.map((_, i) => (
        <sprite key={i} ref={(s) => (chispas.current[i] = s)} scale={0.28}>
          <spriteMaterial map={tex} color={i % 3 === 0 ? AMBER : CELESTE} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      ))}

      {/* las tarjetas, con física */}
      <Capas cur={cur} live={live} />

      <Physics gravity={[0, 0, 0]} timeStep={1 / 60} paused={!live}>
        {texs && <Preparar key={vertical} alTerminar={alTerminar} />}
        {texs &&
          pasos.map((_, i) => (
            <RigidBody
              key={i}
              ref={(b) => (cuerpos.current[i] = b)}
              position={casa[i].toArray()}
              colliders={false}
              linearDamping={0.4}
              angularDamping={0.4}
              canSleep={false}
              ccd
            >
              <CuboidCollider args={[CARD_W / 2, CARD_H / 2, CARD_D / 2 + 0.05]} restitution={0.55} friction={0.3} density={1} />
              <group
                onPointerDown={(e) => empezar(i, e)}
                onPointerOver={() => { if (!arr.current) gl.domElement.style.cursor = 'grab' }}
                onPointerOut={() => { if (!arr.current) gl.domElement.style.cursor = '' }}
              >
                <mesh>
                  <boxGeometry args={[CARD_W, CARD_H, CARD_D]} />
                  <meshStandardMaterial ref={(m) => (mats.current[i] = m)} color="#0b1230" metalness={0.5} roughness={0.35} emissive="#5eead4" emissiveIntensity={0} />
                </mesh>
                <mesh position={[0, 0, CARD_D / 2 + 0.002]}>
                  <planeGeometry args={[CARD_W, CARD_H]} />
                  <meshStandardMaterial map={texs[i]} roughness={0.45} metalness={0.1} />
                </mesh>
              </group>
            </RigidBody>
          ))}
      </Physics>
    </>
  )
}

// Compila y sube todo antes de que la escena llegue a la pantalla.
function Preparar({ alTerminar }) {
  const get = useThree((s) => s.get)
  useEffect(() => prepararEscena(get(), alTerminar, respiro), [get, alTerminar])
  return null
}

// En pantallas angostas las tarjetas bajan en zigzag: cuánto se abre hacia los lados. 0 = en horizontal.
const enVertical = () => (innerWidth <= 560 ? 0.75 : innerWidth <= 960 ? 1.9 : 0)

export default function NeuralPipeline({ herramientas, nombres, alPerder }) {
  const wrap = useRef(null)
  const hover = useRef(false)
  const motion = useAutoMotion()
  const [visible, setVisible] = useState(false)
  const [vertical, setVertical] = useState(enVertical)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px 0px' })
    io.observe(wrap.current)
    const onAncho = () => setVertical(enVertical())
    addEventListener('resize', onAncho)
    return () => { io.disconnect(); removeEventListener('resize', onAncho) }
  }, [])

  const [listo, setListo] = useState(false)
  const alTerminar = useCallback(() => setListo(true), [])
  const live = visible && motion && listo

  return (
    <div
      className="neuro"
      ref={wrap}
      aria-hidden="true"
      onPointerEnter={() => { hover.current = true }}
      onPointerLeave={() => { hover.current = false }}
    >
      <Canvas
        key={vertical}
        frameloop="never"
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', alPerder, { once: true })}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, vertical ? 18.6 : 9.6], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <Ritmo activo={live} quieta={listo} />
        <Scene herramientas={herramientas} nombres={nombres} vertical={vertical} live={live} hover={hover} alTerminar={alTerminar} />
      </Canvas>
    </div>
  )
}
