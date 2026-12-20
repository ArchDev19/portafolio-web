import { useEffect } from 'react'

// Scroll por pantallas: un gesto hacia abajo o arriba lleva a la siguiente parada
// con una transición suave. Las paradas salen del DOM:
//   [data-pantalla]  una pantalla (si es más alta que la ventana, se parte en tramos)
//   [data-paradas]   escena "sticky": lista de progresos 0..1 separados por coma
//   [data-fin]       donde termina; de ahí en adelante el scroll es el normal
// Con "movimiento reducido" no se toca el scroll.
export function useSnapScroll() {
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0, terminado = 0, ultimaRueda = 0, toque = null

    const paradas = () => {
      const vh = innerHeight, lista = []
      document.querySelectorAll('[data-pantalla], [data-paradas], [data-fin]').forEach((el) => {
        const top = el.getBoundingClientRect().top + scrollY
        const sobra = el.offsetHeight - vh
        if (el.dataset.paradas) el.dataset.paradas.split(',').forEach((p) => lista.push(top + Number(p) * Math.max(0, sobra)))
        else {
          lista.push(top)
          if ('pantalla' in el.dataset && sobra > vh * 0.08) {
            const n = Math.ceil(sobra / (vh * 0.85))
            for (let i = 1; i <= n; i++) lista.push(top + (sobra * i) / n)
          }
        }
      })
      return lista.map(Math.round).sort((a, b) => a - b)
    }

    // Parada a la que llevaría este gesto, o null si toca scroll normal.
    const destino = (dir) => {
      const l = paradas()
      if (!l.length || reduce.matches || document.querySelector('.nav :popover-open')) return null
      const fin = l[l.length - 1]
      if (dir > 0) return scrollY >= fin - 4 ? null : l.find((v) => v > scrollY + 4) ?? null
      return scrollY > fin + 4 ? null : l.findLast((v) => v < scrollY - 4) ?? null
    }

    const parar = () => { cancelAnimationFrame(raf); raf = 0 }
    const ir = (y) => {
      const desde = scrollY, t0 = performance.now()
      const paso = (ahora) => {
        const k = Math.min(1, (ahora - t0) / 900)
        const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
        scrollTo({ top: desde + (y - desde) * e, behavior: 'instant' })
        if (k < 1) raf = requestAnimationFrame(paso)
        else { raf = 0; terminado = ahora }
      }
      raf = requestAnimationFrame(paso)
    }

    const rueda = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return
      const pausa = e.timeStamp - ultimaRueda
      ultimaRueda = e.timeStamp
      if (raf) return e.preventDefault()
      const y = destino(Math.sign(e.deltaY))
      if (y === null) return
      e.preventDefault()
      // la inercia del touchpad no debe saltarse dos pantallas
      if (pausa < 160 && performance.now() - terminado < 600) return
      ir(y)
    }

    const tecla = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target.closest?.('input, textarea, select') || (e.key === ' ' && e.target.closest?.('a, button'))) return
      const dir = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1
        : e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0
      if (!dir) return
      if (raf) return e.preventDefault()
      const y = destino(dir)
      if (y === null) return
      e.preventDefault()
      ir(y)
    }

    const empieza = (e) => {
      const t = e.touches[0]
      toque = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: e.timeStamp, burbuja: !!e.target.closest?.('.reveal'), usado: false } : null
    }
    const mueve = (e) => {
      if (!toque || e.touches.length !== 1) return
      const dx = e.touches[0].clientX - toque.x, dy = toque.y - e.touches[0].clientY
      if (Math.abs(dy) < Math.abs(dx)) return
      if (raf || destino(Math.sign(dy) || 1) !== null) e.preventDefault()
    }
    const termina = (e) => {
      if (!toque || raf) return
      const dx = e.changedTouches[0].clientX - toque.x, dy = toque.y - e.changedTouches[0].clientY
      // sobre la foto, solo un deslizamiento rápido cambia de pantalla: lento mueve la burbuja
      const corto = toque.burbuja ? Math.abs(dy) < 60 || e.timeStamp - toque.t > 300 : Math.abs(dy) < 40
      if (corto || Math.abs(dy) < Math.abs(dx)) return
      const y = destino(Math.sign(dy))
      if (y !== null) ir(y)
    }

    addEventListener('wheel', rueda, { passive: false })
    addEventListener('keydown', tecla)
    addEventListener('touchstart', empieza, { passive: true })
    addEventListener('touchmove', mueve, { passive: false })
    addEventListener('touchend', termina, { passive: true })
    addEventListener('pointerdown', parar) // un clic (menú, barra) interrumpe la transición
    return () => {
      parar()
      removeEventListener('wheel', rueda)
      removeEventListener('keydown', tecla)
      removeEventListener('touchstart', empieza)
      removeEventListener('touchmove', mueve)
      removeEventListener('touchend', termina)
      removeEventListener('pointerdown', parar)
    }
  }, [])
}
