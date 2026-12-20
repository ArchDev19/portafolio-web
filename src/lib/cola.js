import { introCerrada } from './intro.js'

// Cola para preparar lo pesado de cada sección (fotos, shaders, escenas 3D): una tarea a la vez, en los ratos
// libres del navegador y nunca mientras corre la presentación. La tarea puede devolver su limpieza.
const libre = () => new Promise((r) => {
  if (window.requestIdleCallback) requestIdleCallback(r, { timeout: 600 })
  else setTimeout(r, 50) // Safari
})
const pendientes = []
let corriendo = false

async function vaciar() {
  if (corriendo) return
  corriendo = true
  await introCerrada
  while (pendientes.length) {
    await libre()
    const t = pendientes.shift()
    if (t.cancelada) continue
    try { t.limpiar = await t.hacer(() => !t.cancelada) } catch (e) { console.warn('Una sección no se pudo preparar', e) }
    if (t.cancelada) t.limpiar?.()
  }
  corriendo = false
}

export function enCola(hacer) {
  const t = { hacer }
  pendientes.push(t)
  vaciar()
  return () => { t.cancelada = true; t.limpiar?.(); t.limpiar = null }
}
