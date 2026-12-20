import { useEffect } from 'react'

// Llama a cb(p) con el progreso 0..1 del scroll dentro de un elemento alto
// que contiene un escenario "sticky". ?p=0.5 en la URL fuerza un valor (para pruebas).
export function useScrollProgress(ref, cb) {
  useEffect(() => {
    const forced = new URLSearchParams(location.search).get('p')
    let raf = 0, antes = ''
    const run = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      if (forced !== null) return cb(Number(forced))
      const total = el.offsetHeight - innerHeight
      const p = total > 0 ? -el.getBoundingClientRect().top / total : 0
      const v = Math.min(1, Math.max(0, p))
      const firma = `${v}|${innerWidth}|${innerHeight}`
      if (firma !== antes) { antes = firma; cb(v) }
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(run) }
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    run()
    return () => {
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
      cancelAnimationFrame(raf)
    }
  }, [ref, cb])
}
