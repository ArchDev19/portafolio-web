import { useEffect, useRef, useState } from 'react'
import { perfil } from '../content.js'
import { useTextos } from '../lib/idioma.js'
import { cargarPdfjs } from '../lib/pdf.js'

// Vista previa del PDF real (public/cv): se dibuja página a página con pdf.js,
// así solo existe un archivo de origen. Se hace scroll dentro del visor y al
// hacer clic en cualquier página se abre el PDF en otra pestaña.
export default function CvPreview() {
  const t = useTextos().cv
  const caja = useRef(null)
  const [paginas, setPaginas] = useState(0)
  const [error, setError] = useState(false)

  useEffect(() => {
    const el = caja.current
    if (!el) return
    let cancelado = false
    let doc = null

    const cargar = async () => {
      try {
        const pdfjs = await cargarPdfjs()
        doc = await pdfjs.getDocument({ url: perfil.cv }).promise
        if (cancelado) return
        setPaginas(doc.numPages)
        const ancho = el.clientWidth || 600
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n)
          if (cancelado) return
          const base = page.getViewport({ scale: 1 })
          const vp = page.getViewport({ scale: (ancho / base.width) * dpr })
          const canvas = el.querySelector(`[data-pag="${n}"]`)
          if (!canvas) continue
          canvas.width = vp.width
          canvas.height = vp.height
          await page.render({ canvas, viewport: vp }).promise
        }
      } catch {
        if (!cancelado) setError(true)
      }
    }

    // Se carga solo cuando el visor está cerca de la pantalla.
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); cargar() }
    }, { rootMargin: '300px' })
    io.observe(el)
    return () => { cancelado = true; io.disconnect(); doc?.destroy() }
  }, [])

  if (error) return null
  return (
    <div className="cv-visor" ref={caja} tabIndex={0} role="group" aria-label={t.vista}>
      {Array.from({ length: paginas || 2 }, (_, i) => (
        <a key={i} className="cv-pagina" href={perfil.cv} target="_blank" rel="noopener noreferrer" aria-label={t.abrir(i + 1)}>
          <canvas data-pag={i + 1} />
        </a>
      ))}
    </div>
  )
}
