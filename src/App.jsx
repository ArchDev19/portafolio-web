import { useEffect } from 'react'
import { perfil } from './content.js'
import { useTextos } from './lib/idioma.js'
import { introCerrada } from './lib/intro.js'
import { ruta } from './lib/ruta.js'
import Nav from './sections/Nav.jsx'
import Hero from './sections/Hero.jsx'
import Reveal from './sections/Reveal.jsx'
import Rayo from './sections/Rayo.jsx'
import { useSnapScroll } from './lib/useSnapScroll.js'
import ScrollStory from './sections/ScrollStory.jsx'
import Stack from './sections/Stack.jsx'
import AgentWalk from './sections/AgentWalk.jsx'
import Algorithms from './sections/Algorithms.jsx'
import Proyectos from './sections/Proyectos.jsx'
import Documentos from './sections/Documentos.jsx'
import Footer from './sections/Footer.jsx'
import WhatsAppSticker from './sections/WhatsAppSticker.jsx'

// ?solo=hero|dos|story|stack|agentes|algos|proyectos|curriculum muestra una sola sección (para pruebas)
const solo = new URLSearchParams(location.search).get('solo')
const show = (id) => !solo || solo === id

const foto = (archivo) => ruta(`assets/fotos/${archivo}.webp`)

function DosCaras() {
  const t = useTextos(), s = t.sobreMi
  return (
    <section className="dos g-live" id="sobre-mi" tabIndex={-1} aria-labelledby="dos-h">
      <div className="escena" data-pantalla>
        <Reveal
          base={foto('foto-cerca')}
          encima={foto('foto-cerca-informatico')}
          hacker={foto('hacker')}
          heroe={foto('heroe-sin-puno')}
          heroePuno={foto('heroe-puno')}
          heroeGuino={foto('heroe-guino')}
          frases={s.vineta}
          golpe={s.golpe}
          grupo={s.grupo}
          alt={s.alt}
        />
        <p className="escena-nombre">
          {perfil.nombre}<br />Dev
          <span>{s.rol}</span>
        </p>
        <p className="escena-tag">{s.etiqueta}</p>
        <p className="escena-pista">
          <span className="pista-mouse">{s.pistaMouse}</span>
          <span className="pista-touch">{s.pistaDedo}</span>
        </p>
        <ul className="escena-redes">
          <li>
            <a className="hero-ic" href={perfil.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn (${t.otraPestana})`}>
              <img src={ruta('assets/icons/linkedin-icon.svg')} alt="" width="22" height="22" />
            </a>
          </li>
          <li>
            <a className="hero-ic hero-ic--gh" href={perfil.github} target="_blank" rel="noopener noreferrer" aria-label={`GitHub (${t.otraPestana})`}>
              <img src={ruta('assets/icons/github.svg')} alt="" width="22" height="22" />
            </a>
          </li>
        </ul>
      </div>
      <Rayo />
    </section>
  )
}

// Los fondos animados (.g-live) solo corren mientras su sección está en pantalla.
function useLiveGrounds() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-visible', e.isIntersecting)),
      { rootMargin: '120px 0px' },
    )
    document.querySelectorAll('.g-live').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}

// Navegadores sin animaciones por scroll (CSS view()): los títulos entran y salen con una transición.
function useTitulares() {
  useEffect(() => {
    if (CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) return
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-fuera', !e.isIntersecting)),
      { rootMargin: '-8% 0px -12% 0px' },
    )
    document.querySelectorAll('.titular').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}

// Lo que está lejos de la pantalla ni se pinta ni se anima (content-visibility en styles.css). Se activa cuando la
// página ya se midió una vez: así el navegador recuerda el alto real de cada sección y los enlaces del menú caen bien.
function useAhorro() {
  useEffect(() => {
    let t = 0
    introCerrada.then(() => { t = setTimeout(() => document.documentElement.classList.add('ahorra'), 400) })
    return () => clearTimeout(t)
  }, [])
}

export default function App() {
  const t = useTextos()
  useLiveGrounds()
  useSnapScroll()
  useTitulares()
  useAhorro()
  // Enlace directo a una sección (…/#proyectos): el navegador la buscó antes de que existiera.
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }) }, [])
  return (
    <>
      <a className="skip" href="#contenido">{t.saltar}</a>
      <Nav />
      <main id="contenido">
        {show('hero') && <Hero />}
        {show('dos') && <DosCaras />}
        {show('story') && <ScrollStory />}
        {show('stack') && <><div data-fin aria-hidden="true" /><Stack /></>}
        {show('agentes') && <AgentWalk />}
        {show('algos') && <Algorithms />}
        {show('proyectos') && <Proyectos />}
        {show('curriculum') && <Documentos />}
      </main>
      <Footer />
      <WhatsAppSticker />
    </>
  )
}
