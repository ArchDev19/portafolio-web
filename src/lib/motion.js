import { useSyncExternalStore } from 'react'

// Un solo interruptor para todo lo que se mueve solo más de 5 s (WCAG 2.2.2).
// Se guarda en localStorage y se refleja en <html data-motion="paused|on">.
const KEY = 'motion-paused'
const subs = new Set()
let paused = false
try { paused = localStorage.getItem(KEY) === '1' } catch { /* sin almacenamiento */ }

const apply = () => { document.documentElement.dataset.motion = paused ? 'paused' : 'on' }
apply()

export function setMotionPaused(value) {
  paused = !!value
  try { localStorage.setItem(KEY, paused ? '1' : '0') } catch { /* sin almacenamiento */ }
  apply()
  subs.forEach((fn) => fn())
}

export const isMotionPaused = () => paused
export const onMotionChange = (fn) => subscribe(fn)

function subscribe(fn) {
  subs.add(fn)
  return () => subs.delete(fn)
}

export const useMotionPaused = () => useSyncExternalStore(subscribe, isMotionPaused)

const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)')
export const prefersReducedMotion = () => reduceQuery.matches
export const useReducedMotion = () =>
  useSyncExternalStore(
    (fn) => {
      reduceQuery.addEventListener('change', fn)
      return () => reduceQuery.removeEventListener('change', fn)
    },
    () => reduceQuery.matches,
  )

// Movimiento automático permitido: ni pausado por el usuario ni reducido por el sistema.
export const useAutoMotion = () => {
  const p = useMotionPaused()
  const r = useReducedMotion()
  return !p && !r
}
