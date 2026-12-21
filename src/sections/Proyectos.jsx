import { useState } from 'react'
import { carpetas, demoDe, repoDe } from '../content.js'
import { useTextos } from '../lib/idioma.js'
import { ruta } from '../lib/ruta.js'
import Aurora from './Aurora.jsx'

function Proy({ p, textos: [titulo, texto], img }) {
  const t = useTextos().proyectos
  return (
    <article className="proy">
      <img className="proy-img" src={img} alt="" width="640" height="400" loading="lazy" decoding="async" draggable="false" />
      <div className="proy-cuerpo">
        <span className="proy-estado">{t.enVivo}</span>
        {/* Toda la tarjeta abre la demostración; el enlace al código va aparte, por encima. */}
        <h3 className="proy-titulo"><a className="proy-demo" href={demoDe(p.slug)} target="_blank" rel="noopener">{titulo}<span className="sr-only"> ({t.probar})</span></a></h3>
        <p className="proy-texto">{texto}</p>
        <ul className="proy-stack" aria-label={t.tecnologias}>
          {p.stack.map((s) => <li key={s}>{s}</li>)}
        </ul>
        <a className="proy-codigo" href={repoDe(p.slug)} target="_blank" rel="noopener noreferrer">{t.codigo}<span className="sr-only"> {titulo}</span></a>
      </div>
    </article>
  )
}

// Carpeta de cristal en 3D. Los proyectos viven adentro (se asoman por arriba); al pasar el cursor
// (o tocarla / pulsar Enter) la tapa se abre, la carpeta sube y salen en una fila horizontal.
function Carpeta({ c, lado, retardo }) {
  const t = useTextos().proyectos
  const [abierta, setAbierta] = useState(false)
  const n = c.proyectos.length
  const img = (i) => ruta(`assets/proyectos/${c.id}-${i + 1}.webp`)
  return (
    <div
      className={`carpeta carpeta--${c.tono}${abierta ? ' is-open' : ''}`}
      style={{ '--sg': lado, '--n': n, '--retardo': retardo }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setAbierta(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setAbierta(false)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierta(false) }}
    >
      <div className="carpeta-modelo">
        <span className="fol-aura" aria-hidden="true" />
        <span className="fol-escena">
          <span className="fol-atras" aria-hidden="true" />
          <span className="fol-luz" aria-hidden="true" />
          <ul className="fol-cartas" aria-label={t.de(c.nombre)}>
            {c.proyectos.map((p, i) => (
              <li key={i} style={{ '--i': i }}><Proy p={p} textos={t[c.id][i]} img={img(i)} /></li>
            ))}
          </ul>
          <span className="fol-frente" aria-hidden="true">
            <span className="fol-ruta">{t.carpetas[c.id]}</span>
            <span className="fol-nombre">{c.nombre}</span>
            <span className="fol-cuenta">{t.cuenta(n)}</span>
            <span className="fol-estrella" />
          </span>
        </span>
        <span className="fol-puente" aria-hidden="true" />
        <button type="button" className="fol-boton" aria-expanded={abierta} onClick={() => setAbierta((v) => !v)}
          onFocus={(e) => e.target.matches(':focus-visible') && setAbierta(true)}>
          <span className="sr-only">{t.boton(c.nombre, n, abierta)}</span>
        </button>
      </div>

      {/* En pantallas angostas los proyectos salen debajo de la carpeta, en una fila con scroll. */}
      <ul className="carpeta-movil" aria-label={t.de(c.nombre)}>
        {c.proyectos.map((p, i) => (
          <li key={i} style={{ '--i': i }}><Proy p={p} textos={t[c.id][i]} img={img(i)} /></li>
        ))}
      </ul>
    </div>
  )
}

export default function Proyectos() {
  const t = useTextos().proyectos
  return (
    <section className="proyectos g-live" id="proyectos" tabIndex={-1} aria-labelledby="proyectos-h">
      <Aurora />
      <h2 id="proyectos-h" className="titular">{t.titulo}</h2>
      <p className="proyectos-lead titular">{t.entrada}</p>
      <div className="carpetas">
        {carpetas.map((c, i) => <Carpeta key={c.id} c={c} lado={i === 0 ? 1 : -1} retardo={`${-i * 3.6}s`} />)}
      </div>
    </section>
  )
}
