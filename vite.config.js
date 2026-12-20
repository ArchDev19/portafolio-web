import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Anuncia en el HTML los archivos que la página va a necesitar enseguida, para que se descarguen mientras
// corre la presentación. El navegador los baja sin ejecutarlos; de eso se encarga src/main.jsx.
const adelantar = (nombres) => ({
  name: 'adelantar-descargas',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const trozos = Object.values(bundle).filter((b) => b.type === 'chunk')
      const archivos = new Set()
      const sumar = (f) => {
        if (archivos.has(f)) return
        archivos.add(f)
        trozos.find((t) => t.fileName === f)?.imports.forEach(sumar)
      }
      trozos.filter((t) => nombres.includes(t.name)).forEach((t) => sumar(t.fileName))
      return [...archivos]
        .filter((f) => !html.includes(f))
        .map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `${base}${f}` }, injectTo: 'head' }))
    },
  },
})

// Dirección final: https://archdev19.github.io/portafolio-web/
const base = '/portafolio-web/'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? base : '/',
  plugins: [react(), adelantar(['montar', 'Lanyard'])],
  build: { assetsDir: 'static', chunkSizeWarningLimit: 3500 },
}))
