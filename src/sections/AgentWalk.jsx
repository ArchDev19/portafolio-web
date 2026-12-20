import { useEffect, useRef } from 'react'
import { herramientasIA } from '../content.js'
import { bucle } from '../lib/bucle.js'
import { useTextos } from '../lib/idioma.js'
import { useAutoMotion } from '../lib/motion.js'
import { Logo } from './Stack.jsx'

// Escena animada en SVG (sin GIF): Archye pasea tres perros robot, uno por agente.
// Ciclo de 12 s: el perro SQL olfatea la "API", el LLM persigue un bug y vuelve
// cuando Archye le baja la temperatura. Todo se calcula en un solo bucle de animación.
const G = 470 // línea del piso
const T = 12 // duración del ciclo en segundos
const AX = 300 // posición de Archye
const DOGS = [
  { x: 568, s: 0.9, color: '#7ccbff', dark: '#3f8fca', label: 'RAG', freq: 2.5, ph: 0 },
  { x: 755, s: 0.84, color: '#5eead4', dark: '#27ad95', label: 'SQL', freq: 2.7, ph: 1.4 },
  { x: 942, s: 1, color: '#ffb56b', dark: '#d9843a', label: 'LLM', freq: 2.4, ph: 2.6 },
]
const SLACK = [30, 44, 56]
const HAND_REST = [395, 284]
const REST = DOGS.map((d) => Math.hypot(d.x + 44 * d.s - HAND_REST[0], G - 96 * d.s - HAND_REST[1]))
const STILL_T = 5.8 // cuadro fijo: el LLM en plena persecución

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => v * v * (3 - 2 * v)
const seg = (t, a, b) => clamp01((t - a) / (b - a))
const win = (t, a, b, f = 0.25) => smooth(seg(t, a, a + f)) * (1 - smooth(seg(t, b - f, b)))
const rot = (x, y, deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return [x * c - y * s, x * s + y * c]
}
const chaseAmt = (t) => smooth(seg(t, 4.9, 6.4)) * (1 - smooth(seg(t, 7.8, 9.4)))
const blink = (t, at) => (Math.abs(((t - at) % 3.1 + 3.1) % 3.1) < 0.13 ? 0.12 : 1)

function butterfly(t) {
  if (t < 3.6 || t > 8.4) return null
  const p = [[3.6, 1260, 250], [4.9, 1040, 298], [6.4, 1140, 232], [8.4, 1300, 80]]
  let k = 0
  while (k < p.length - 2 && t > p[k + 1][0]) k++
  const [t0, x0, y0] = p[k], [t1, x1, y1] = p[k + 1]
  const u = smooth(seg(t, t0, t1))
  return [x0 + (x1 - x0) * u + Math.sin(t * 5.1) * 9, y0 + (y1 - y0) * u + Math.sin(t * 7.3) * 11]
}

function Leg({ fill, paw }) {
  return (
    <>
      <rect x="-6" y="-2" width="12" height="58" rx="6" fill={fill} />
      <rect x="-8" y="51" width="20" height="11" rx="5.5" fill={paw} />
    </>
  )
}

function Dog({ d, i, set }) {
  const k = (n) => set(`d${i}${n}`)
  return (
    <g ref={k('root')}>
      <g ref={k('lfb')}><Leg fill="#9eaacb" paw="#7f8bab" /></g>
      <g ref={k('lff')}><Leg fill="#9eaacb" paw="#7f8bab" /></g>
      <g ref={k('up')}>
        <g ref={k('tail')}>
          <path d="M0 0 C-12 -6 -18 -22 -14 -38" fill="none" stroke="#b3bfda" strokeWidth="6" strokeLinecap="round" />
          <circle cx="-14" cy="-40" r="5.5" fill={d.color} />
        </g>
        <rect x="-54" y="-100" width="104" height="44" rx="22" fill="url(#metal)" />
        <path d="M-46 -66 H40 a10 10 0 0 1 -10 10 H-36 a10 10 0 0 1 -10 -10z" fill="#bcc7df" />
        <rect x="-36" y="-95" width="50" height="7" rx="3.5" fill={d.color} />
        <text x="-30" y="-69" className="dog-label">{d.label}</text>
        <circle cx="-45" cy="-80" r="2.2" fill="#9aa6c2" />
        <rect x="28" y="-118" width="18" height="28" rx="7" fill="#b3bfda" />
        <rect x="25" y="-104" width="24" height="8" rx="4" fill={d.color} />
        <circle cx="44" cy="-95" r="3.6" fill="none" stroke="#2c3b6b" strokeWidth="2" />
        <g ref={k('head')}>
          <path d="M30 -150 L36 -175 L49 -152 Z" fill={d.dark} />
          <rect x="22" y="-157" width="60" height="47" rx="17" fill="url(#metal)" />
          <rect x="70" y="-137" width="25" height="22" rx="10" fill="#dfe6f6" />
          <circle cx="94" cy="-129" r="4" fill="#1d2a55" />
          <rect x="32" y="-150" width="40" height="25" rx="9" fill="#0b1433" />
          <g ref={k('eyes')}>
            <circle cx="45" cy="-137" r="3.9" fill={d.color} />
            <circle cx="60" cy="-137" r="3.9" fill={d.color} />
          </g>
          {i === 2 && (
            <text ref={k('ok')} x="52" y="-132" className="dog-ok" fill={d.color} opacity="0">OK</text>
          )}
          <path d="M48 -153 L57 -178 L67 -153 Z" fill={d.color} />
          <line x1="58" y1="-157" x2="62" y2="-183" stroke="#b3bfda" strokeWidth="3" strokeLinecap="round" />
          <circle cx="62" cy="-185" r="4.5" fill={d.color} />
          {i === 0 && (
            <g transform="translate(90 -124) rotate(14)">
              <rect x="-2" y="-8" width="24" height="30" rx="3" fill="#fff" stroke="#c9d4ea" />
              <rect x="3" y="0" width="15" height="2.6" rx="1.3" fill="#9aa6c2" />
              <rect x="3" y="6" width="11" height="2.6" rx="1.3" fill="#9aa6c2" />
              <rect x="3" y="12" width="14" height="2.6" rx="1.3" fill="#9aa6c2" />
            </g>
          )}
        </g>
      </g>
      <g ref={k('lnb')}><Leg fill="#cdd6ea" paw="#9aa6c2" /></g>
      <g ref={k('lnf')}><Leg fill="#cdd6ea" paw="#9aa6c2" /></g>
    </g>
  )
}

function Scenery({ set }) {
  // Capa media: una baldosa de 1320 px (110 px/s × 12 s), dos copias para cubrir el ancho.
  const tile = (
    <>
      <g>
        <rect x="176" y="250" width="8" height="220" fill="#1f2d5e" />
        <path d="M180 256 q0 -14 22 -14 h6" fill="none" stroke="#1f2d5e" strokeWidth="6" />
        <rect x="200" y="240" width="22" height="10" rx="4" fill="#2a3a74" />
        <circle cx="211" cy="262" r="70" fill="url(#lamp)" />
      </g>
      <g>
        <rect x="462" y="360" width="16" height="110" fill="#1b2955" />
        <circle cx="470" cy="330" r="46" fill="#163a5d" />
        <circle cx="438" cy="348" r="33" fill="#1a4469" />
        <circle cx="503" cy="350" r="31" fill="#1a4469" />
      </g>
      <g>
        <rect x="817" y="380" width="6" height="90" fill="#2a3a74" />
        <rect x="764" y="338" width="112" height="44" rx="9" fill="#1d2d62" stroke="#3b5199" strokeWidth="2" />
        <text x="820" y="366" className="scene-sign">60 req/min</text>
      </g>
      <g>
        <rect x="1072" y="418" width="28" height="52" rx="7" fill="#ff8f70" />
        <rect x="1067" y="410" width="38" height="12" rx="5" fill="#e9725a" />
        <path d="M1074 410 q12 -18 24 0" fill="#ff8f70" />
        <rect x="1063" y="432" width="10" height="10" rx="3" fill="#e9725a" />
        <rect x="1099" y="432" width="10" height="10" rx="3" fill="#e9725a" />
        <text x="1086" y="458" className="scene-api">API</text>
      </g>
    </>
  )
  const far = (
    <>
      {[[0, 300, 90], [100, 262, 70], [180, 332, 120], [310, 232, 72], [392, 292, 80], [482, 342, 112]].map(([x, y, w]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={G - y} fill="#0f1a42" />
          <rect x={x + 8} y={y + 12} width={w - 16} height={G - y - 24} fill="url(#win)" />
        </g>
      ))}
    </>
  )
  return (
    <>
      <rect width="1200" height="560" fill="url(#sky)" />
      <circle cx="1046" cy="92" r="30" fill="#f4efe1" opacity=".92" />
      <circle cx="1036" cy="84" r="6" fill="#e3dcc7" />
      <circle cx="1056" cy="102" r="4" fill="#e3dcc7" />
      {[[80, 60], [210, 110], [330, 50], [470, 90], [600, 40], [720, 120], [860, 70], [930, 150], [1150, 170], [40, 180]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#cfe3ff" opacity=".7" />
      ))}
      <g ref={set('far')}>
        {[0, 600, 1200].map((x) => <g key={x} transform={`translate(${x} 0)`}>{far}</g>)}
      </g>
      <g ref={set('mid')}>
        <g>{tile}</g>
        <g transform="translate(1320 0)">{tile}</g>
      </g>
      <rect y={G} width="1200" height="90" fill="#101a3d" />
      <rect y={G} width="1200" height="4" fill="#2a3a74" />
      <g ref={set('dash')}>
        {Array.from({ length: 12 }, (_, k) => <rect key={k} x={k * 120} y="512" width="46" height="4" rx="2" fill="#22346a" />)}
      </g>
    </>
  )
}

function Archye({ set }) {
  return (
    <g ref={set('ax')}>
      <g ref={set('armB')}>
        <rect x="-12" y="0" width="24" height="80" rx="12" fill="#6fb0de" />
        <rect x="-12" y="64" width="24" height="16" rx="6" fill="#5f9fce" />
        <circle cx="0" cy="88" r="11" fill="#cf9572" />
      </g>
      <g ref={set('legB')}>
        <rect x="-14" y="0" width="28" height="92" rx="13" fill="#2a5288" />
        <rect x="-16" y="86" width="52" height="20" rx="9" fill="#dfe5f2" />
      </g>
      <g ref={set('legF')}>
        <rect x="-14" y="0" width="28" height="92" rx="13" fill="url(#jeans)" />
        <rect x="-16" y="86" width="52" height="20" rx="9" fill="#f6f8fc" />
        <rect x="-16" y="101" width="52" height="5" rx="2.5" fill="#c5cee3" />
      </g>
      <ellipse cx="-20" cy="-236" rx="30" ry="15" fill="#79b9e6" />
      <rect x="-44" y="-240" width="88" height="144" rx="32" fill="url(#hoodie)" />
      <rect x="-42" y="-114" width="84" height="18" rx="8" fill="#79b9e6" />
      <rect x="-22" y="-162" width="60" height="38" rx="14" fill="#86c4ee" />
      <path d="M-14 -154 h44" stroke="#6eaedb" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 -232 l-2 36 M26 -230 l1 32" stroke="#eaf6ff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="12" cy="-194" r="3" fill="#eaf6ff" />
      <circle cx="27" cy="-196" r="3" fill="#eaf6ff" />
      <rect x="-4" y="-254" width="22" height="22" rx="6" fill="#cf9270" />
      <g ref={set('head')}>
        <ellipse cx="6" cy="-288" rx="44" ry="47" fill="#e4ab85" />
        <ellipse cx="26" cy="-268" rx="26" ry="22" fill="#e4ab85" />
        <path d="M47 -293 Q61 -285 56 -274 Q51 -269 44 -273 Z" fill="#d79a74" />
        <ellipse cx="-10" cy="-284" rx="9" ry="12" fill="#d79a74" />
        <ellipse cx="-9" cy="-283" rx="4" ry="6" fill="#c3825e" />
        <path d="M-38 -296 Q-42 -330 -8 -340 L36 -340 Q54 -322 50 -306 Q22 -313 -2 -305 Q-20 -300 -28 -282 Q-34 -284 -38 -296 Z" fill="url(#fade)" />
        {[[-30, -318, 13], [-16, -332, 14], [2, -338, 15], [20, -336, 14], [36, -326, 12], [45, -313, 9], [-37, -303, 10]].map(([x, y, r]) => (
          <g key={`${x}`}>
            <circle cx={x} cy={y} r={r} fill="#141418" />
            <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.36} fill="#2b2b35" />
          </g>
        ))}
        <path d="M8 -262 Q22 -244 48 -251 Q55 -257 55 -264 Q40 -256 24 -262 Z" fill="#3a2a22" opacity=".16" />
        <path d="M40 -271 Q47 -273 54 -269" stroke="#3a2a22" strokeOpacity=".28" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="22" cy="-276" rx="8" ry="5" fill="#f08f7a" opacity=".2" />
        <path ref={set('brow')} d="M24 -307 Q34 -313 46 -307" stroke="#141418" strokeWidth="5.5" fill="none" strokeLinecap="round" />
        <g ref={set('eye')}>
          <ellipse cx="34" cy="-292" rx="7" ry="7.8" fill="#fff" />
          <g ref={set('pupil')}>
            <circle cx="37" cy="-291" r="4.4" fill="#2b1a10" />
            <circle cx="38.6" cy="-293" r="1.5" fill="#fff" />
          </g>
        </g>
        <path ref={set('smile')} d="M36 -265 Q44 -258 51 -267" stroke="#8a4732" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse ref={set('mouthO')} cx="47" cy="-263" rx="4.5" ry="5.5" fill="#6e3424" opacity="0" />
      </g>
      <g ref={set('armU')}>
        <rect x="-13" y="-4" width="26" height="58" rx="13" fill="url(#hoodie)" />
        <g ref={set('armF')}>
          <rect x="-12" y="-4" width="24" height="50" rx="12" fill="url(#hoodie)" />
          <rect x="-12" y="34" width="24" height="13" rx="6" fill="#86c4ee" />
          <circle cx="0" cy="54" r="11.5" fill="#e4ab85" />
          <ellipse cx="2" cy="56" rx="9" ry="6" fill="none" stroke="#1d2748" strokeWidth="3" />
        </g>
      </g>
    </g>
  )
}

export default function AgentWalk() {
  const t = useTextos().agentes
  const auto = useAutoMotion()
  const R = useRef({})
  const svg = useRef(null)
  const clock = useRef({ time: STILL_T, pa: 0.6, pd: DOGS.map((d) => d.ph), first: true })
  const set = (name) => (el) => { R.current[name] = el }

  // Recorte para teléfono: el centro de la escena, más grande.
  useEffect(() => {
    const el = svg.current
    const mq = matchMedia('(max-width: 719px)')
    const apply = () => el.setAttribute('viewBox', mq.matches ? '190 66 900 494' : '0 0 1200 560')
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const r = R.current
    const c = clock.current
    const attr = (el, k, v) => el && el.setAttribute(k, v)

    const draw = () => {
      const time = c.time
      const t = ((time % T) + T) % T
      const chase = chaseAmt(t)
      const running = win(t, 4.9, 9.4, 0.3)
      const surprised = win(t, 4.8, 6.9, 0.15)

      // fondo
      attr(r.far, 'transform', `translate(${-((time * 16) % 600)} 0)`)
      attr(r.mid, 'transform', `translate(${-((time * 110) % 1320)} 0)`)
      attr(r.dash, 'transform', `translate(${-((time * 110) % 120)} 0)`)

      // Archye
      const lean = chase * 0.9
      const bob = -(1 - Math.abs(Math.sin(c.pa))) * 4
      const ax = AX + lean * 14
      const leanDeg = lean * 6
      attr(r.ax, 'transform', `translate(${ax} ${G + bob}) rotate(${leanDeg})`)
      attr(r.legF, 'transform', `translate(0 -106) rotate(${Math.sin(c.pa) * 24})`)
      attr(r.legB, 'transform', `translate(0 -106) rotate(${-Math.sin(c.pa) * 24})`)
      attr(r.armB, 'transform', `translate(-6 -224) rotate(${-Math.sin(c.pa) * 20 + 6})`)
      const a1 = -38 - lean * 22 + Math.sin(c.pa) * 3
      const a2 = -52 + lean * 26
      attr(r.armU, 'transform', `translate(14 -224) rotate(${a1})`)
      attr(r.armF, 'transform', `translate(0 48) rotate(${a2})`)
      attr(r.head, 'transform', `rotate(${Math.sin(c.pa * 2) * 1.5 - surprised * 4} 6 -246)`)
      attr(r.brow, 'transform', `translate(0 ${-surprised * 5})`)
      attr(r.eye, 'transform', `translate(0 -292) scale(1 ${blink(t, 2.2)}) translate(0 292)`)
      attr(r.pupil, 'transform', `translate(${chase * 1.8} ${-chase * 1})`)
      attr(r.smile, 'opacity', surprised > 0.5 ? 0 : 1)
      attr(r.mouthO, 'opacity', surprised > 0.5 ? 1 : 0)

      // mano que sostiene las correas, en coordenadas de la escena
      const [u1x, u1y] = rot(0, 48, a1)
      const [u2x, u2y] = rot(0, 54, a1 + a2)
      const [hx, hy] = rot(14 + u1x + u2x, -224 + u1y + u2y, leanDeg)
      const hand = [ax + hx, G + bob + hy]

      DOGS.forEach((d, i) => {
        const p = c.pd[i]
        const sw = Math.sin(p) * 26
        const dbob = -Math.abs(Math.sin(p)) * 3.5
        let dx = 0, dy = 0
        if (i === 2) {
          dx = chase * 150
          dy = -running * Math.abs(Math.sin(time * 12)) * 18
        }
        attr(r[`d${i}root`], 'transform', `translate(${d.x + dx} ${G + dy}) scale(${d.s})`)
        attr(r[`d${i}up`], 'transform', `translate(0 ${dbob})`)
        attr(r[`d${i}lnf`], 'transform', `translate(28 -62) rotate(${sw})`)
        attr(r[`d${i}lnb`], 'transform', `translate(-38 -62) rotate(${-sw})`)
        attr(r[`d${i}lff`], 'transform', `translate(40 -62) rotate(${-sw})`)
        attr(r[`d${i}lfb`], 'transform', `translate(-26 -62) rotate(${sw})`)
        const sniff = i === 1 ? win(t, 1.9, 3.6, 0.3) : 0
        const wag = Math.sin(time * (sniff > 0.3 ? 18 : 9) + d.ph) * 18 - 12
        attr(r[`d${i}tail`], 'transform', `translate(-50 -84) rotate(${wag})`)
        const look = i === 2 ? -running * 10 : 0
        attr(r[`d${i}head`], 'transform', `rotate(${sniff * 17 + Math.sin(time * 16) * 3 * sniff + look + Math.sin(p) * 1.5} 38 -112)`)
        const ok = i === 2 ? win(t, 8.1, 9.9, 0.15) : 0
        attr(r[`d${i}eyes`], 'transform', `translate(0 -137) scale(1 ${blink(t, 0.7 + i * 0.9)}) translate(0 137)`)
        attr(r[`d${i}eyes`], 'opacity', 1 - ok)
        if (i === 2) attr(r.d2ok, 'opacity', ok)

        // correa: cuelga con holgura, se tensa cuando el perro tira
        const cx = d.x + dx + 44 * d.s
        const cy = G + dy + (dbob - 95) * d.s
        const dist = Math.hypot(cx - hand[0], cy - hand[1])
        const sag = Math.min(80, Math.max(0, REST[i] + SLACK[i] - dist)) * 0.9 + Math.sin(time * 2 + i) * 3
        const mx = (hand[0] + cx) / 2
        const my = (hand[1] + cy) / 2 + sag
        attr(r[`leash${i}`], 'd', `M${hand[0].toFixed(1)} ${hand[1].toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`)

        if (i === 1) {
          attr(r.sniff, 'opacity', sniff)
          attr(r.sniff, 'transform', `translate(${d.x + 96 * d.s} ${G - 118 * d.s + sniff * 22})`)
        }
        if (i === 2) {
          const exc = win(t, 4.6, 5.8, 0.12)
          attr(r.exc, 'opacity', exc)
          attr(r.exc, 'transform', `translate(${d.x + dx + 58} ${G + dy - 208}) scale(${0.6 + 0.4 * exc})`)
        }
      })

      // mariposa (el bug)
      const b = butterfly(t)
      attr(r.bug, 'opacity', b ? 1 : 0)
      if (b) {
        attr(r.bug, 'transform', `translate(${b[0].toFixed(1)} ${b[1].toFixed(1)})`)
        const flap = 0.25 + 0.75 * Math.abs(Math.cos(time * 17))
        attr(r.wings, 'transform', `scale(${flap} 1)`)
      }

      // globo de diálogo
      const bub = win(t, 6.7, 9.8, 0.2)
      attr(r.bubble, 'opacity', bub)
      attr(r.bubble, 'transform', `translate(${ax + 26} 44) scale(${0.7 + 0.3 * bub})`)
    }

    // ?escena=7.5 congela la escena en ese segundo (para revisar cada momento)
    const fixed = new URLSearchParams(location.search).get('escena')
    if (fixed !== null) {
      c.time = Number(fixed)
      draw()
      return
    }
    if (!auto) {
      if (c.first) c.time = STILL_T
      draw()
      return
    }
    if (c.first) c.time = 3 // arranca justo antes de que aparezca el bug
    c.first = false
    let last = performance.now()
    const b = bucle((now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = c.time % T
      c.time += dt
      c.pa += dt * Math.PI * 2 * 1.7
      DOGS.forEach((d, i) => {
        const boost = i === 2 ? 1 + win(t, 4.9, 9.4, 0.3) * 0.9 : 1
        c.pd[i] += dt * Math.PI * 2 * d.freq * boost
      })
      draw()
    })
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return b.parar()
      last = performance.now()
      b.correr()
    })
    io.observe(svg.current)
    draw()
    return () => {
      io.disconnect()
      b.parar()
    }
  }, [auto])

  return (
    <section className="agents g-live" id="agentes" tabIndex={-1} aria-labelledby="agents-h">
      <div className="agents-head">
        <h2 id="agents-h" className="titular">{t.titulo}</h2>
        <ul className="ai-row" aria-label={t.herramientas}>
          {herramientasIA.map((h) => (
            <li className="chip" key={h.nombre}>
              <Logo it={h} size={32} />
              <span>{h.nombre}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="walk">
        <svg
          ref={svg}
          viewBox="0 0 1200 560"
          role="img"
          aria-label={t.alt}
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0a1331" />
              <stop offset="0.8" stopColor="#17295c" />
            </linearGradient>
            <radialGradient id="lamp">
              <stop offset="0" stopColor="#ffd9a0" stopOpacity=".45" />
              <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f6f8ff" />
              <stop offset="1" stopColor="#c8d3ea" />
            </linearGradient>
            <linearGradient id="hoodie" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#a9ddff" />
              <stop offset="1" stopColor="#7fc3f2" />
            </linearGradient>
            <linearGradient id="jeans" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#4579b9" />
              <stop offset="1" stopColor="#335f98" />
            </linearGradient>
            <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.35" stopColor="#17171c" />
              <stop offset="1" stopColor="#17171c" stopOpacity="0" />
            </linearGradient>
            <pattern id="win" width="16" height="20" patternUnits="userSpaceOnUse">
              <rect x="4" y="5" width="6" height="8" rx="1" fill="#7ccbff" opacity=".22" />
            </pattern>
          </defs>
          <Scenery set={set} />
          {DOGS.map((d, i) => (
            <path key={d.label} ref={set(`leash${i}`)} fill="none" stroke={d.color} strokeWidth="3" strokeLinecap="round" opacity=".9" />
          ))}
          <Archye set={set} />
          {DOGS.map((d, i) => <Dog key={d.label} d={d} i={i} set={set} />)}
          <g ref={set('sniff')} opacity="0">
            <path d="M0 0 q6 -6 12 0 M4 10 q6 -6 12 0 M0 20 q6 -6 12 0" fill="none" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <g ref={set('exc')} opacity="0">
            <text className="scene-exc" x="0" y="0">!</text>
          </g>
          <g ref={set('bug')} opacity="0">
            <g ref={set('wings')}>
              <ellipse cx="-9" cy="-3" rx="9" ry="13" fill="#ffb56b" />
              <ellipse cx="9" cy="-3" rx="9" ry="13" fill="#ff8f70" />
            </g>
            <ellipse cx="0" cy="0" rx="2.6" ry="10" fill="#1d2a55" />
            <path d="M-1 -9 l-5 -8 M1 -9 l5 -8" stroke="#1d2a55" strokeWidth="1.6" strokeLinecap="round" />
            <text className="scene-bug" x="14" y="-14">bug</text>
          </g>
          <g ref={set('bubble')} opacity="0">
            <path d="M0 0 h262 a18 18 0 0 1 18 18 v38 a18 18 0 0 1 -18 18 h-196 l-30 22 l6 -22 h-24 a18 18 0 0 1 -18 -18 v-38 a18 18 0 0 1 18 -18z" fill="#eaf1ff" transform="translate(-18 0)" />
            <text className="scene-bubble-1" x="0" y="32">temperature = 0.2</text>
            <text className="scene-bubble-2" x="0" y="58">{t.globo}</text>
          </g>
        </svg>
      </div>
    </section>
  )
}
