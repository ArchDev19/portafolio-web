import { useEffect, useRef } from 'react'
import { crearAgujero } from '../lib/agujeroNegro.js'
import { enCola } from '../lib/cola.js'
import { isMotionPaused, onMotionChange } from '../lib/motion.js'

// Son más de 3000 puntos por cuadro: se dibujan en un hilo aparte (OffscreenCanvas) para que la página
// siga libre. Sin soporte, se dibuja aquí mismo. Solo corre mientras se ve.
function abrir(lienzo) {
  if (!lienzo.transferControlToOffscreen || !window.Worker) return crearAgujero(lienzo)
  const hilo = new Worker(new URL('../lib/agujero.worker.js', import.meta.url), { type: 'module' })
  const fuera = lienzo.transferControlToOffscreen()
  hilo.postMessage({ lienzo: fuera }, [fuera])
  return {
    medir: (...m) => hilo.postMessage({ medir: m }),
    correr: () => hilo.postMessage({ corre: true }),
    parar: () => hilo.postMessage({ corre: false }),
    cerrar: () => hilo.terminate(),
  }
}

export default function AgujeroNegro() {
  const ref = useRef(null)

  useEffect(() => enCola(() => {
    const caja = ref.current
    const lienzo = document.createElement('canvas')
    caja.append(lienzo)
    const agujero = abrir(lienzo)
    let visible = false, medida = ''

    const medir = () => {
      const W = caja.clientWidth, H = caja.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.25)
      if (!W || !H || medida === `${W}x${H}`) return
      medida = `${W}x${H}`
      agujero.medir(W, H, dpr)
    }
    const actualizar = () => { if (visible && !isMotionPaused() && !document.hidden) agujero.correr(); else agujero.parar() }

    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(caja)
    const io = new IntersectionObserver(([e]) => { visible = e.intersectionRatio >= 0.1; actualizar() }, { threshold: [0, 0.1] })
    io.observe(caja)
    const soltar = onMotionChange(actualizar)
    document.addEventListener('visibilitychange', actualizar)
    return () => {
      io.disconnect()
      ro.disconnect()
      soltar()
      document.removeEventListener('visibilitychange', actualizar)
      agujero.parar()
      agujero.cerrar?.()
      lienzo.remove()
    }
  }), [])

  return <div className="orbita-hoyo" ref={ref} aria-hidden="true" />
}
