import { perfil } from '../content.js'
import { useTextos } from '../lib/idioma.js'
import CvPreview from './CvPreview.jsx'
import Certificados from './Certificados.jsx'

// Currículum y certificados, uno debajo del otro, entre los proyectos y el contacto.
export default function Documentos() {
  const t = useTextos()
  return (
    <section className="docs g-live" id="curriculum" tabIndex={-1} aria-labelledby="cv-h">
      <div className="docs-bloque">
        <h2 id="cv-h" className="cv-titulo titular">{t.cv.titulo(perfil.nombreCompleto)}</h2>
        <CvPreview />
      </div>
      <div className="docs-bloque">
        <h2 className="cv-titulo titular">{t.certificados.titulo}</h2>
        <Certificados />
      </div>
    </section>
  )
}
