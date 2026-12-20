import { useEffect, useRef } from 'react'
import { enCola } from '../lib/cola.js'
import { isMotionPaused, onMotionChange, prefersReducedMotion } from '../lib/motion.js'

// Aurora boreal en WebGL. Cada píxel lanza un rayo hacia el cielo y suma varias capas de altura:
// como las cortinas son láminas verticales vistas en perspectiva, los pliegues y los rayos salen solos.
// Debajo del horizonte (la base de las carpetas) se refleja en "agua".
const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'
const FRAG = `
precision highp float;
uniform vec2 R;      // tamaño del lienzo
uniform float T;     // segundos
uniform float H;     // horizonte (0 abajo, 1 arriba)
uniform vec2 Z;      // franja intensa: centro y media altura
uniform float E;     // píxeles del lienzo por unidad de campo visual

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main(){
  vec2 uv = gl_FragCoord.xy / R;
  float y = (uv.y - H) * R.y / E;
  float x = (uv.x - .5) * R.x / E;
  float agua = step(y, 0.);
  if (agua > .5) {
    y = -y * 1.5;
    x += (ruido(vec2(x * 5., y * 70. - T * .7)) - .5) * .05 * (.4 + y * 3.);
  }
  vec3 rd = normalize(vec3(x, y + .1, 1.));

  const int N = 28;
  float azar = hash(gl_FragCoord.xy);
  vec3 col = vec3(0.);
  for (int i = 0; i < N; i++) {
    float a = (float(i) + azar) / float(N);        // altura dentro de la cortina: 0 base, 1 punta
    float t = (1. + a * a * 1.5) / rd.y;
    vec2 p = rd.xz * t;
    // pliegues: la cortina es la línea donde un ruido deformado cruza su valor medio
    vec2 w = vec2(ruido(p * .34 + vec2(T * .07, 3.)), ruido(p * .34 + vec2(7., -T * .06)));
    float f = ruido(p * vec2(.2, .3) + w * 1.5 + vec2(-T * .034, T * .02)) - .5;
    // cinta principal: serpentea siempre por la franja libre, de lado a lado
    float g = p.y - 2.15 - .5 * sin(p.x * 1.25 + T * .11) - .28 * sin(p.x * 2.7 - T * .17) - (w.x + w.y - 1.) * 1.5;
    float hoja = .8 * exp(-abs(f) * 24.) + 1.15 * exp(-abs(g) * 8.) + .09 * exp(-min(abs(f) * 5., abs(g) * 1.6));
    // rayos finos a lo largo de la cortina y zonas más encendidas que viajan
    float fino = ruido(p * 5. + w * 5. + T * .22) * .65 + ruido(p * 13. + w * 9. - T * .3) * .35;
    float rayos = .2 + 2.4 * fino * fino;
    float vida = smoothstep(.22, .8, ruido(p * .55 + vec2(T * .13, 20.)));
    float alto = smoothstep(0., .07, a) * exp(-a * mix(6.5, 2.6, vida));
    vec3 c = mix(vec3(.34, 1., .16), vec3(.04, .86, .46), smoothstep(0., .22, a));
    c = mix(c, vec3(.06, .5, .56), smoothstep(.18, .5, a));
    c = mix(c, vec3(.34, .2, .66), smoothstep(.45, .95, a));
    col += c * hoja * rayos * (.25 + 1.2 * vida) * alto * exp(-t * .1);
  }
  col *= 7. / float(N);
  col += vec3(.0, .07, .06) * exp(-y * 1.6);         // resplandor difuso cerca del horizonte

  // toda la sección tiene aurora, pero la franja libre sobre las carpetas manda
  float foco = exp(-pow((uv.y - Z.x) / Z.y, 2.));
  col *= mix(.2, 1.25, foco);
  if (agua > .5) col *= .75 * exp(-y * 1.8);
  col *= smoothstep(0., .1, uv.y) * smoothstep(1., .88, uv.y);
  col = 1. - exp(-col * 1.5);
  col = max(col + (azar - .5) / 255., 0.);
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`

function crearPrograma(gl) {
  const prog = gl.createProgram()
  for (const [tipo, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(tipo)
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    gl.attachShader(prog, sh)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('Aurora: el shader no compiló', gl.getAttachedShaders(prog).map((s) => gl.getShaderInfoLog(s)).join('\n'))
    return null
  }
  return prog
}

// Estrellas nítidas, dibujadas una vez por tamaño (siempre en el mismo lugar).
function pintarEstrellas(canvas, w, h, horizonte) {
  const dpr = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const c = canvas.getContext('2d')
  c.scale(dpr, dpr)
  let s = 7
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const techo = h * (1 - horizonte)
  for (let i = 0; i < Math.round((w * techo) / 6500); i++) {
    const brillo = r() ** 3
    c.globalAlpha = 0.2 + brillo * 0.7
    c.fillStyle = r() > 0.7 ? '#cfe4ff' : '#ffffff'
    c.beginPath()
    c.arc(r() * w, r() * techo, 0.45 + brillo * 0.9, 0, 7)
    c.fill()
  }
}

export default function Aurora() {
  const caja = useRef(null)

  useEffect(() => enCola(() => {
    const el = caja.current
    const seccion = el.parentElement
    const zona = seccion.querySelector('.carpetas')
    const estrellas = document.createElement('canvas')
    const lienzo = document.createElement('canvas')
    el.append(estrellas, lienzo)

    const gl = lienzo.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' })
    const prog = gl && crearPrograma(gl)
    const u = {}
    if (prog) {
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const a = gl.getAttribLocation(prog, 'a')
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
      for (const n of ['R', 'T', 'H', 'Z', 'E']) u[n] = gl.getUniformLocation(prog, n)
    } else {
      el.classList.add('is-fija') // sin WebGL: degradado quieto
    }

    let raf = 0
    let visible = false
    let t = 40
    let ultimo = 0
    let calidad = 1
    let lentos = 0

    const dibujar = () => {
      if (!prog || gl.isContextLost()) return
      gl.uniform1f(u.T, t)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const medir = () => {
      const s = seccion.getBoundingClientRect()
      const z = zona.getBoundingClientRect()
      if (!s.width || !s.height) return
      const escena = parseFloat(getComputedStyle(zona).paddingTop) || z.height
      const horizonte = Math.max(0.06, (s.bottom - z.bottom) / s.height)
      pintarEstrellas(estrellas, s.width, s.height, horizonte)
      if (!prog) return
      // la aurora es difusa: con poca resolución se ve igual y la GPU casi no trabaja
      const k = (Math.min(1, 520 / Math.max(s.width, s.height * 0.8))) * calidad
      lienzo.width = Math.round(s.width * k)
      lienzo.height = Math.round(s.height * k)
      gl.viewport(0, 0, lienzo.width, lienzo.height)
      gl.uniform2f(u.R, lienzo.width, lienzo.height)
      gl.uniform1f(u.H, horizonte)
      gl.uniform2f(u.Z, 1 - (z.top - s.top + escena * 0.5) / s.height, (escena * 0.6) / s.height)
      gl.uniform1f(u.E, Math.max(620, s.width * 0.62) * k)
      dibujar()
    }

    const cuadro = (ahora) => {
      raf = requestAnimationFrame(cuadro)
      const dt = ahora - ultimo
      if (dt < 31) return // ~30 cuadros por segundo bastan
      ultimo = ahora
      t += Math.min(dt, 100) / 1000
      // equipo lento: baja la resolución en vez de trabar la página
      lentos = dt > 55 && dt < 1000 ? lentos + 1 : Math.max(0, lentos - 1)
      if (lentos > 20 && calidad > 0.45) { calidad *= 0.7; lentos = 0; medir() } else dibujar()
    }

    const actualizar = () => {
      cancelAnimationFrame(raf)
      if (prog && visible && !isMotionPaused() && !prefersReducedMotion()) {
        ultimo = performance.now()
        raf = requestAnimationFrame(cuadro)
      }
    }

    const ro = new ResizeObserver(medir)
    ro.observe(seccion)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; actualizar() })
    io.observe(seccion)
    const soltar = onMotionChange(actualizar)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    reduce.addEventListener('change', actualizar)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      soltar()
      reduce.removeEventListener('change', actualizar)
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      estrellas.remove()
      lienzo.remove()
    }
  }), [])

  return <div className="aurora" ref={caja} aria-hidden="true" />
}
