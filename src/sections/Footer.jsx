import { perfil, waLink } from '../content.js'
import { useTextos } from '../lib/idioma.js'
import { ruta } from '../lib/ruta.js'
import { SECCIONES } from './Nav.jsx'

const canales = (t) => [
  { id: 'whatsapp', icon: 'whatsapp-icon', nombre: 'WhatsApp', valor: perfil.whatsappTexto, href: waLink(t.whatsappMensaje), externo: true },
  { id: 'correo', icon: 'google-gmail', nombre: t.contacto.correo, valor: perfil.email, href: `mailto:${perfil.email}` },
  { id: 'linkedin', icon: 'linkedin-icon', nombre: 'LinkedIn', valor: perfil.linkedinUser, href: perfil.linkedin, externo: true },
  { id: 'github', icon: 'github', nombre: 'GitHub', valor: perfil.githubUser, href: perfil.github, externo: true },
]

const Flecha = () => (
  <svg className="foot-arrow" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <path d="M6 14 14 6M7 6h7v7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function Footer() {
  const t = useTextos(), c = t.contacto
  const anio = new Date().getFullYear()
  return (
    <footer className="foot g-live" id="contacto" tabIndex={-1} aria-labelledby="contacto-h">
      <div className="foot-ground" aria-hidden="true" />

      <div className="foot-top">
        <div className="foot-intro">
          <h2 id="contacto-h" className="titular">{c.titulo}</h2>
          <p className="foot-lead titular">{c.entrada}</p>
          <div className="foot-actions">
            <a className="btn btn--wa" href={waLink(t.whatsappMensaje)} target="_blank" rel="noopener noreferrer">
              <img className="ic ic-24" src={ruta('assets/icons/whatsapp-icon.svg')} alt="" width="24" height="24" />
              {c.whatsapp}
            </a>
            <a className="btn btn--ghost" href={perfil.cv} download>
              {c.cv}
            </a>
          </div>
        </div>

        <ul className="foot-canales" aria-label={c.canales}>
          {canales(t).map((c) => (
            <li key={c.id}>
              <a
                className="canal"
                href={c.href}
                {...(c.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                <span className="ic-tile ic-tile--48">
                  <img className="ic" src={ruta(`assets/icons/${c.icon}.svg`)} alt="" width="40" height="40" loading="lazy" decoding="async" />
                </span>
                <span className="canal-txt">
                  <span className="canal-nombre">{c.nombre}</span>
                  <span className="canal-valor">{c.valor}</span>
                </span>
                <Flecha />
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="foot-bottom">
        <div className="foot-brand">
          <a className="foot-name" href="#inicio">{perfil.nombre}</a>
          <p>{perfil.rol} · {perfil.ubicacion}</p>
        </div>
        <nav className="foot-nav" aria-label={c.secciones}>
          <ul>
            {SECCIONES.map((id) => (
              <li key={id}><a href={`#${id}`}>{t.secciones[id]}</a></li>
            ))}
          </ul>
        </nav>
        <a className="foot-up" href="#inicio">
          {c.arriba}
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path d="M10 15V5M5.5 9.5 10 5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>

      <p className="foot-small">
        © {anio} {perfil.nombreCompleto}. {c.creditos}
      </p>
    </footer>
  )
}
