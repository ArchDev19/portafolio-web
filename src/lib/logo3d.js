// Logo con grosor para la órbita: siete copias apiladas en Z, cada una más oscura que la anterior, forman el canto.
// El tinte y la sombra se pintan una sola vez en pequeños lienzos. Con filtros CSS el navegador los recalculaba
// en cada cuadro del giro, y eran casi la mitad del trabajo gráfico de la sección.
const CAPAS = 7
const ALTO = 72, ANCHO = 72, ANCHO_LARGO = 112 // iguales a .logo3d en styles.css
const MARGEN = 32 // sitio para la sombra de la primera capa
const ESCALA = 2

const cargar = (src) => new Promise((ok, mal) => {
  const im = new Image()
  im.onload = () => ok(im)
  im.onerror = mal
  im.src = src
})

export async function pintarLogo(caja, { src, wide, ink }) {
  const im = await cargar(src)
  const w = (wide ? ANCHO_LARGO : ANCHO) + MARGEN * 2, h = ALTO + MARGEN * 2
  const k = Math.min((w - MARGEN * 2) / im.naturalWidth, ALTO / im.naturalHeight)
  const iw = im.naturalWidth * k, ih = im.naturalHeight * k

  // el logo limpio; los de tinta negra se pasan a blanco
  const nuevo = () => Object.assign(document.createElement('canvas'), { width: w * ESCALA, height: h * ESCALA })
  const limpio = nuevo(), g = limpio.getContext('2d')
  g.scale(ESCALA, ESCALA)
  g.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih)
  if (ink) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h) }

  caja.replaceChildren(...Array.from({ length: CAPAS }, (_, z) => {
    const c = nuevo(), ctx = c.getContext('2d')
    if (z === 0) { ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 18 * ESCALA; ctx.shadowOffsetY = 10 * ESCALA }
    ctx.drawImage(limpio, 0, 0)
    if (z > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(0, 0, 0, ${z * 0.11})`; ctx.fillRect(0, 0, c.width, c.height) }
    c.style.setProperty('--z', z)
    return c
  }))
}
