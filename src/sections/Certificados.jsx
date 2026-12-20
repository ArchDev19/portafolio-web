import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { certificados } from '../content.js'
import { cargarPdfjs } from '../lib/pdf.js'
import { useTextos } from '../lib/idioma.js'
import { useAutoMotion } from '../lib/motion.js'
import { ruta } from '../lib/ruta.js'

const esPdf = (a) => /\.pdf$/i.test(a)
const url = (a) => ruta(`certificados/${a}`)
const mod = (a, n) => ((a % n) + n) % n
const AUTO_MS = 4800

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
      <span className="cert-kicker">{t.uno}</span>
      <span className="cert-titulo">{c.titulo}</span>
      <span className="cert-entidad">{c.entidad}{c.fecha ? `, ${c.fecha}` : ''}</span>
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
                  <Etiqueta className="cert-tarjeta" tabIndex={activa ? 0 : -1} aria-label={`${c.titulo}, ${c.entidad}${activa && c.archivo ? ` (${t.abrir})` : ''}`} {...props}>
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
