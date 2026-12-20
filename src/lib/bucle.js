// Bucle de dibujo para lienzos. En pantallas de 120 o 144 Hz dibuja un cuadro de cada dos (60 a 72 por segundo):
// se ve igual de fluido y el equipo trabaja la mitad. También funciona dentro de un worker.
const pedir = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((f) => setTimeout(() => f(performance.now()), 16))
const soltar = globalThis.cancelAnimationFrame?.bind(globalThis) ?? clearTimeout

export function bucle(dibujar) {
  let id = 0, antes = 0, media = 16, par = false
  const paso = () => {
    id = pedir(paso)
    const ahora = performance.now(), d = ahora - antes
    antes = ahora
    if (d < 50) media += (d - media) * 0.08
    par = !par
    if (media < 10.5 && par) return
    dibujar(ahora)
  }
  return {
    correr() { if (!id) { antes = performance.now(); id = pedir(paso) } },
    parar() { if (id) soltar(id); id = 0 },
    get activo() { return id !== 0 },
  }
}
