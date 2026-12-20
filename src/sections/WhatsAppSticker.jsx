import { waLink } from '../content.js'
import { useTextos } from '../lib/idioma.js'
import { ruta } from '../lib/ruta.js'

// Sticker fijo en la esquina: se queda en pantalla al hacer scroll y cada pocos segundos
// salta y se sacude para llamar la atención. Se detiene con "Pausar movimiento" y con
// movimiento reducido del sistema.
export default function WhatsAppSticker() {
  const t = useTextos()
  return (
    <a
      className="wa-sticker"
      href={waLink(t.whatsappMensaje)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${t.contacto.sticker} (${t.otraPestana})`}
    >
      <span className="wa-ping" aria-hidden="true" />
      <span className="wa-body" aria-hidden="true">
        <img src={ruta('assets/icons/whatsapp-icon.svg')} alt="" width="40" height="40" />
      </span>
      <span className="wa-bubble" aria-hidden="true">{t.contacto.burbuja}</span>
    </a>
  )
}
