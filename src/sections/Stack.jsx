import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { despliegue } from '../content.js'
import { enCola } from '../lib/cola.js'
import { useTextos } from '../lib/idioma.js'
import Orbita from './Orbita.jsx'

const NeuralPipeline = lazy(() => import('./NeuralPipeline.jsx'))

// Logo real en su placa clara (icon.css de la skill de taste): se lee en fondo oscuro
// con sus propios colores, también los logos negros.
export function Logo({ it, size = 32 }) {
  if (!it.src) return null
  return (
    <span className={`ic-tile ic-tile--${size}${it.wide ? ' ic-tile--wide' : ''}`}>
      <img className={`ic${it.wide ? ' ic-wide' : ''}`} src={it.src} alt={it.wordmark ? it.nombre : ''} width="40" height="40" loading="lazy" decoding="async" />
    </span>
  )
}

// La lista de siempre: respaldo sin WebGL y texto para lectores de pantalla.
function PipeList({ className = 'pipe' }) {
  const { pasos } = useTextos().stack
  return (
    <ol className={className}>
      {despliegue.map((herramientas, i) => (
        <li className="pipe-step" key={i}>
          <span className="pipe-paso">{pasos[i]}</span>
          <ul className="chips">
            {herramientas.map((h) => (
              <li className="chip" key={h.nombre}>
                <Logo it={h} size={32} />
                {!h.wordmark && <span>{h.nombre}</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

class SinWebGL extends Component {
  state = { roto: false }
  static getDerivedStateFromError() { return { roto: true } }
  render() { return this.state.roto ? this.props.fallback : this.props.children }
}

export default function Stack() {
  const t = useTextos().stack
  // La escena 3D se prepara después de la presentación, en un rato libre. Si la tarjeta gráfica la pierde, queda la lista.
  const [lista, setLista] = useState(false)
  const [perdida, setPerdida] = useState(false)
  useEffect(() => enCola(async (viva) => {
    await import('./NeuralPipeline.jsx')
    if (viva()) setLista(true)
  }), [])
  return (
    <section className="stack g-live" id="stack" tabIndex={-1} aria-labelledby="stack-h">
      <h2 id="stack-h" className="titular">{t.titulo}</h2>
      <div className="langs">
        <Orbita />
      </div>
      <div className="deploy">
        <h3 className="titular">{t.despliegue}</h3>
        {perdida ? <PipeList /> : (
          <SinWebGL fallback={<PipeList />}>
            <PipeList className="pipe sr-only" />
            <Suspense fallback={<div className="neuro neuro--loading" />}>
              {lista ? <NeuralPipeline herramientas={despliegue} nombres={t.pasos} alPerder={() => setPerdida(true)} /> : <div className="neuro neuro--loading" />}
            </Suspense>
          </SinWebGL>
        )}
      </div>
    </section>
  )
}
