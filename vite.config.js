import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, readdirSync } from 'node:fs'

// Lista los archivos de public/certificados/ para que la página los muestre solos, sin tocar el código.
const CERTS = 'public/certificados'
const certificados = () => ({
  name: 'certificados',
  resolveId: (id) => (id === 'virtual:certificados' ? '\0certificados' : null),
  load(id) {
    if (id !== '\0certificados') return
    const archivos = (existsSync(CERTS) ? readdirSync(CERTS) : []).filter((f) => /\.(pdf|webp|png|jpe?g|avif)$/i.test(f))
    return `export default ${JSON.stringify(archivos)}`
  },
  configureServer(server) {
    server.watcher.add(CERTS)
    const cambio = (f) => {
      if (!f.includes('certificados')) return
      const m = server.moduleGraph.getModuleById('\0certificados')
      if (m) server.moduleGraph.invalidateModule(m)
      server.ws.send({ type: 'full-reload' })
    }
    server.watcher.on('add', cambio).on('unlink', cambio)
  },
})

// Anuncia en el HTML los archivos que la página va a necesitar enseguida, para que se descarguen mientras
// corre la presentación. El navegador los baja sin ejecutarlos; de eso se encarga src/main.jsx.
// Orden: las letras, la página y el fondo de la portada; el motor 3D, que es lo más pesado, va de último.
const LETRAS = /(jetbrains-mono|instrument-sans|unbounded)-latin-.*\.woff2$/
const FONDO = ['fx.js', 'painterly-landscape/effect.js'].map((f) => `assets/kit/effects/${f}`)

const adelantar = ({ ya, despues }) => ({
  name: 'adelantar-descargas',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const trozos = Object.values(bundle).filter((b) => b.type === 'chunk')
      const prioridad = new Map()
      const sumar = (f, p) => {
        if (prioridad.has(f)) return
        prioridad.set(f, p)
        trozos.find((t) => t.fileName === f)?.imports.forEach((i) => sumar(i, p))
      }
      const anunciar = (nombres, p) => trozos.filter((t) => nombres.includes(t.name)).forEach((t) => sumar(t.fileName, p))
      anunciar(ya, 'high')
      anunciar(despues, 'low')
      const letras = Object.keys(bundle).filter((f) => LETRAS.test(f))
      const link = (attrs) => ({ tag: 'link', attrs, injectTo: 'head' })
      return [
        ...letras.map((f) => link({ rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: base + f })),
        ...FONDO.map((f) => link({ rel: 'modulepreload', href: base + f })),
        ...[...prioridad].filter(([f]) => !html.includes(f))
          .map(([f, p]) => link({ rel: 'modulepreload', crossorigin: true, fetchpriority: p, href: base + f })),
      ]
    },
  },
})

// Dirección final: https://archdev19.github.io/portafolio-web/
const base = '/portafolio-web/'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? base : '/',
  plugins: [react(), certificados(), adelantar({ ya: ['montar'], despues: ['Lanyard'] })],
  build: { assetsDir: 'static', chunkSizeWarningLimit: 3500 },
}))
