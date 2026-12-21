import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { certificados as lista } from '../content.js'
import archivos from 'virtual:certificados'
import { cargarPdfjs } from '../lib/pdf.js'
import { useTextos } from '../lib/idioma.js'
import { useAutoMotion } from '../lib/motion.js'
import { ruta } from '../lib/ruta.js'

const esPdf = (a) => /\.pdf$/i.test(a)
const url = (a) => ruta(`certificados/${a}`)
const mod = (a, n) => ((a % n) + n) % n
const AUTO_MS = 4800
const sinExt = (f) => f.replace(/\.[^.]+$/, '').toLowerCase()

// Dibujo de cada certificado mientras no está el archivo real (trazo fino, un acento dorado).
const DIBUJOS = {
  javascript: (
    <>
      <rect x="14" y="14" width="52" height="52" rx="9" className="il-oro" />
      <path d="M38 32v16c0 5-3 7-7 7M60 35c-2-3-4-4-7-4-4 0-6 2-6 5 0 7 13 4 13 12 0 4-3 7-7 7-4 0-7-2-8-5" />
    </>
  ),
  'bases-de-datos': (
    <>
      <ellipse cx="40" cy="20" rx="22" ry="8" className="il-oro" />
      <path d="M18 20v40c0 4.5 10 8 22 8s22-3.5 22-8V20M18 33c0 4.5 10 8 22 8s22-3.5 22-8M18 46c0 4.5 10 8 22 8s22-3.5 22-8" />
    </>
  ),
  rust: (
    <>
      <circle cx="40" cy="40" r="24" />
      <path d="M40 10v6M40 64v6M10 40h6M64 40h6M19 19l4 4M57 57l4 4M19 61l4-4M57 23l4-4" />
      <path d="M30 52V28h11c5 0 8 3 8 7s-3 7-8 7H30M41 42l9 10" className="il-oro-trazo" />
    </>
  ),
  'agentes-ia': (
    <>
      <circle cx="40" cy="40" r="9" className="il-oro" />
      <circle cx="14" cy="20" r="5" /><circle cx="66" cy="18" r="5" /><circle cx="68" cy="60" r="5" /><circle cx="14" cy="62" r="5" />
      <path d="M18 23l15 11M62 21 47 34M64 57 48 45M18 59l15-12" />
    </>
  ),
  'sena-adso': (
    <>
      <rect x="10" y="16" width="60" height="40" rx="4" />
      <path d="M4 64h72M32 30l-7 6 7 6M48 30l7 6-7 6" />
      <path d="M43 28l-6 16" className="il-oro-trazo" />
    </>
  ),
}
const Ilustracion = ({ clave }) => (
  <svg className="cert-ilus" viewBox="0 0 80 80" aria-hidden="true">{DIBUJOS[clave]}</svg>
)

// Primera página de un PDF dibujada en un canvas (solo se pide pdf.js si hay algún PDF).
function PdfMiniatura({ archivo, titulo }) {
  const ref = useRef(null)
  useEffect(() => {
    let vivo = true
    let doc
    ;(async () => {
      try {
        const pdfjs = await cargarPdfjs()
        doc = await pdfjs.getDocument({ url: url(archivo) }).promise
        const page = await doc.getPage(1)
        const base = page.getViewport({ scale: 1 })
        const vp = page.getViewport({ scale: Math.min(1100 / base.width, 2) })
        const canvas = ref.current
        if (!vivo || !canvas) return
        canvas.width = vp.width; canvas.height = vp.height
        await page.render({ canvas, viewport: vp }).promise
      } catch { /* si falla se queda el fondo blanco */ }
    })()
    return () => { vivo = false; doc?.destroy() }
  }, [archivo])
  return <canvas ref={ref} className="cert-img" role="img" aria-label={titulo} />
}

function Contenido({ c }) {
  const t = useTextos().certificados
  if (c.archivo) {
    return esPdf(c.archivo)
      ? <PdfMiniatura archivo={c.archivo} titulo={t.alt(c.titulo)} />
      : <img className="cert-img" src={url(c.archivo)} alt={t.alt(c.titulo)} loading="lazy" decoding="async" draggable="false" />
  }
  // Sin archivo todavía: tarjeta dibujada con el título.
  return (
    <span className="cert-papel">
      <span className="cert-sello" aria-hidden="true" />
      <Ilustracion clave={c.clave} />
      <span className="cert-kicker">{t.uno}</span>
      <span className="cert-titulo">{c.titulo}</span>
      {c.entidad && <span className="cert-entidad">{c.entidad}</span>}
    </span>
  )
}

const Flecha = ({ lado }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
    <path d={lado === 'izq' ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// Carrusel horizontal en 3D que avanza solo. El certificado activo pasa al frente, crece y brilla en dorado.
// Se mueve a mano: arrastrando (ratón o dedo), con dos dedos en el touchpad, con las flechas o con el teclado.
export default function Certificados() {
  const t = useTextos().certificados
  const certificados = lista.map((c) => ({
    ...c, titulo: t.nombres[c.clave], archivo: archivos.find((f) => sinExt(f) === c.clave) ?? '',
  }))
  const n = certificados.length
  const varios = n > 1
  const [act, setAct] = useState(0)
  const [arr, setArr] = useState(0)            // desplazamiento fraccionario mientras se arrastra (en tarjetas)
  const [arrastrando, setArrastrando] = useState(false)
  const [pausa, setPausa] = useState(false)    // cursor o foco encima
  const [visible, setVisible] = useState(false)
  const auto = useAutoMotion()
  const escena = useRef(null)
  const toque = useRef(null)
  const movio = useRef(false)
  const previo = useRef([])

  const ir = useCallback((i) => setAct(mod(i, n)), [n])
  const paso = useCallback((d) => setAct((a) => mod(a + d, n)), [n])

  // avance automático: se detiene con el cursor encima, al arrastrar, fuera de pantalla o con movimiento pausado
  useEffect(() => {
    if (!auto || pausa || arrastrando || !visible || n < 2) return
    const id = setInterval(() => paso(1), AUTO_MS)
    return () => clearInterval(id)
  }, [auto, pausa, arrastrando, visible, act, n, paso])

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 })
    io.observe(escena.current)
    return () => io.disconnect()
  }, [])

  // touchpad: deslizar con dos dedos en horizontal = un paso por gesto (la inercia no cuenta como otro)
  useEffect(() => {
    const el = escena.current
    const g = { acum: 0, ultimo: 0, hecho: false }
    const rueda = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.1) return // el scroll vertical sigue normal
      e.preventDefault()
      if (e.timeStamp - g.ultimo > 140) { g.acum = 0; g.hecho = false }
      g.ultimo = e.timeStamp
      g.acum += e.deltaX
      if (!g.hecho && Math.abs(g.acum) > 40) { g.hecho = true; paso(Math.sign(g.acum)) }
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => el.removeEventListener('wheel', rueda)
  }, [paso])

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    toque.current = { x: e.clientX, id: e.pointerId }
    movio.current = false
  }
  const onMove = (e) => {
    const d = toque.current
    if (!d || !varios) return
    const dx = e.clientX - d.x
    if (!movio.current && Math.abs(dx) > 6) {
      movio.current = true
      try { e.currentTarget.setPointerCapture(d.id) } catch { /* puntero sintético */ }
      setArrastrando(true)
    }
    if (movio.current) setArr(dx / Math.max(260, escena.current.clientWidth * 0.26))
  }
  const onUp = (e) => {
    const d = toque.current
    toque.current = null
    if (!d || !movio.current) return
    const dx = e.clientX - d.x
    let s = Math.round(arr)
    if (s === 0 && Math.abs(dx) > 45) s = Math.sign(dx)
    setArrastrando(false)
    setArr(0)
    if (s) paso(-Math.max(-2, Math.min(2, s)))
  }
  const onClickCapture = (e) => { if (movio.current) { e.preventDefault(); e.stopPropagation(); movio.current = false } }
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); paso(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); paso(-1) }
  }

  // posición de cada tarjeta respecto a la activa, dando la vuelta (es un bucle)
  const base = certificados.map((_, i) => { let d = i - act; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d })
  const saltan = base.map((o, i) => previo.current[i] !== undefined && Math.abs(o - previo.current[i]) > n / 2)
  useLayoutEffect(() => { previo.current = base })

  return (
    <div className="certs" aria-roledescription={varios ? t.tipo : undefined} aria-label={t.titulo} role="group">
      <div className="certs-marco" onPointerEnter={(e) => e.pointerType === 'mouse' && setPausa(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setPausa(false)}
        onFocus={() => setPausa(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPausa(false) }}>
        <div
          ref={escena} tabIndex={0} onKeyDown={onKey}
          className={`certs-escena${arrastrando ? ' is-arrastrando' : ''}`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={onClickCapture}
        >
          <ul className="certs-pista">
            {certificados.map((c, i) => {
              const o = base[i] + arr
              const ao = Math.abs(o)
              const activa = base[i] === 0
              const Etiqueta = activa && c.archivo ? 'a' : 'button'
              const props = activa && c.archivo
                ? { href: url(c.archivo), target: '_blank', rel: 'noopener noreferrer' }
                : { type: 'button', onClick: () => ir(i) }
              return (
                <li
                  key={i}
                  className={`cert${activa ? ' is-activa' : ''}`}
                  style={{ '--o': o.toFixed(3), '--ao': ao.toFixed(3), pointerEvents: ao < 2.2 ? 'auto' : 'none', ...(saltan[i] ? { transition: 'none' } : null) }}
                  aria-hidden={base[i] !== 0 ? true : undefined}
                >
                  <Etiqueta className="cert-tarjeta" tabIndex={activa ? 0 : -1} aria-label={`${c.titulo}${c.entidad ? `, ${c.entidad}` : ''}${activa && c.archivo ? ` (${t.abrir})` : ''}`} {...props}>
                    <Contenido c={c} />
                    <span className="cert-brillo" aria-hidden="true" />
                    <span className="cert-chispa" style={{ '--x': '20%', '--y': '28%', '--d': '0s' }} aria-hidden="true" />
                    <span className="cert-chispa" style={{ '--x': '52%', '--y': '64%', '--d': '0.3s' }} aria-hidden="true" />
                    <span className="cert-chispa" style={{ '--x': '80%', '--y': '24%', '--d': '0.6s' }} aria-hidden="true" />
                  </Etiqueta>
                </li>
              )
            })}
          </ul>
        </div>

        {varios && (
          <>
            <button type="button" className="certs-flecha certs-flecha--izq" onClick={() => paso(-1)} aria-label={t.anterior}><Flecha lado="izq" /></button>
            <button type="button" className="certs-flecha certs-flecha--der" onClick={() => paso(1)} aria-label={t.siguiente}><Flecha lado="der" /></button>
          </>
        )}
      </div>

      <div className="certs-pie">
        <p className="certs-info" aria-live={auto && !pausa ? 'off' : 'polite'}>
          <span className="certs-nombre">{certificados[act].titulo}</span>
          <span className="certs-entidad">{certificados[act].entidad}</span>
        </p>
        {varios && <div className="certs-puntos">
          {certificados.map((c, i) => (
            <button key={i} type="button" className={i === act ? 'is-on' : ''} onClick={() => ir(i)} aria-label={t.ir(i + 1, c.titulo)} aria-current={i === act ? 'true' : undefined} />
          ))}
        </div>}
      </div>
    </div>
  )
}
