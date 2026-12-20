// La presentación (#intro, en index.html) tiene tres tiempos: el logo aparece, se queda quieto y se abre.
// Todo lo pesado se monta mientras está quieto: así no hay nada en pantalla que se pueda trabar.
const SOSTENER = 500 // ms como mínimo con el logo quieto y nítido
const ESPERA_FUENTES = 2500 // topes para no retener la página con una red o un equipo lentos
const ESPERA_PORTADA = 3500

const el = document.getElementById('intro')
const raiz = document.documentElement
const GESTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart']
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const promesa = () => { let cumplir; const p = new Promise((r) => { cumplir = r }); return [p, cumplir] }
const animaciones = () => Promise.allSettled(el.getAnimations({ subtree: true })
  .filter((a) => a.effect.getComputedTiming().iterations !== Infinity) // la luz que respira no termina nunca
  .map((a) => a.finished))

// La página empieza a verse: las entradas de la portada esperan esto.
export const [introFuera, avisarFuera] = promesa()
// La presentación ya no está: a partir de aquí se prepara el resto de la página (lib/cola.js).
export const [introCerrada, avisarCerrada] = promesa()

// Cualquier gesto la salta
const [salto, saltar] = promesa()
if (el?.isConnected) GESTOS.forEach((g) => addEventListener(g, saltar, { passive: true, once: true }))

// El logo terminó de aparecer (o la persona la saltó): ya se puede montar la página.
export const entradaLista = el?.isConnected ? Promise.race([animaciones(), salto]) : Promise.resolve()

// Piezas pesadas de la portada: el fondo pintado y el carnet 3D. Cada una avisa cuando ya se puede dibujar.
const piezas = { fondo: promesa(), carnet: promesa() }
export const piezaLista = (nombre) => piezas[nombre][1]()

// Espera a que el navegador termine lo pendiente: tres cuadros seguidos a tiempo, o medio segundo.
const calma = () => new Promise((r) => {
  let antes = performance.now(), buenos = 0
  const tope = antes + 500
  const mirar = () => {
    const t = performance.now()
    buenos = t - antes < 24 ? buenos + 1 : 0
    antes = t
    if (buenos >= 3 || t > tope) r()
    else requestAnimationFrame(mirar)
  }
  requestAnimationFrame(mirar)
})

export async function abrirPagina() {
  if (!el?.isConnected) { avisarFuera(); avisarCerrada(); return }
  await Promise.race([
    salto,
    Promise.all([
      pausa(SOSTENER),
      Promise.race([document.fonts.ready, pausa(ESPERA_FUENTES)]),
      Promise.race([Promise.all([piezas.fondo[0], piezas.carnet[0]]), pausa(ESPERA_PORTADA)]),
    ]),
  ])
  await calma()
  el.classList.add('is-salida')
  el.style.pointerEvents = 'none'
  raiz.classList.remove('con-intro')
  avisarFuera()
  await animaciones()
  el.remove()
  avisarCerrada()
}
