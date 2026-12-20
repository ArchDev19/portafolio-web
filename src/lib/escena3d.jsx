import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { bucle } from './bucle.js'

// Mueve una escena de react-three-fiber (con frameloop="never") al ritmo de lib/bucle.js.
// Parada, dibuja un solo cuadro cuando algo cambia (tamaño, primera vez).
export function Ritmo({ activo, quieta = false }) {
  const advance = useThree((s) => s.advance)
  const clock = useThree((s) => s.clock)
  const size = useThree((s) => s.size)
  useEffect(() => {
    if (!activo) return
    let antes = performance.now()
    const b = bucle((ahora) => {
      const dt = Math.min(0.1, (ahora - antes) / 1000)
      antes = ahora
      advance(clock.elapsedTime + dt)
    })
    b.correr()
    return () => b.parar()
  }, [activo, advance, clock])
  useEffect(() => { if (quieta && !activo) advance(clock.elapsedTime + 1 / 60) }, [quieta, activo, size, advance, clock])
  return null
}

// Compila los shaders en segundo plano, sube las texturas de a una y avisa. Sin esto, el primer cuadro
// de la escena hace todo de golpe y la página se queda quieta medio segundo.
export function prepararEscena({ gl, scene, camera }, alTerminar, entreTexturas) {
  let vivo = true
  ;(async () => {
    try {
      await gl.compileAsync(scene, camera)
      const texturas = new Set()
      scene.traverse((o) => [o.material].flat().forEach((m) => { if (m?.map) texturas.add(m.map) }))
      for (const t of texturas) {
        if (!vivo) return
        gl.initTexture(t)
        await entreTexturas?.()
      }
    } catch { /* si el equipo no lo permite, se compila al dibujar, como siempre */ }
    if (vivo) alTerminar()
  })()
  return () => { vivo = false }
}
