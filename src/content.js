import { ruta } from './lib/ruta.js'

// Datos del portafolio que no cambian con el idioma: enlaces, iconos, proyectos y certificados.
// Las frases, en español, inglés y portugués, están en src/textos/.
export const perfil = {
  nombre: 'Archye',
  nombreCompleto: 'Archye Joel Peña Gomez',
  rol: 'Backend & Full Stack',
  ubicacion: 'Piedecuesta, Colombia',
  email: 'archdevelopeprograming@gmail.com',
  github: 'https://github.com/ArchDev19',
  githubUser: 'ArchDev19',
  linkedin: 'https://www.linkedin.com/in/archdev19/',
  linkedinUser: 'archdev19',
  // WhatsApp: solo dígitos con indicativo para wa.me; el texto es como se lee
  whatsapp: '573203188617',
  whatsappTexto: '+57 320 318 86 17',
  cv: ruta('cv/CV-Archye-Pena-Gomez.pdf'),
}

export const waLink = (mensaje) => `https://wa.me/${perfil.whatsapp}?text=${encodeURIComponent(mensaje)}`

// Secuencia del personaje para el scroll: video de Kling (zoom, cae una laptop, saludo)
// convertido a cuadros .webp con fondo transparente en public/assets/personaje-3d/anim/.
// Para cambiarla, reemplaza los cuadros f000..fNNN y ajusta total, w y h.
export const secuencia = {
  dir: ruta('assets/personaje-3d/anim/'),
  total: 145, // cuadros originales del video, f000 .. f144 (24 por segundo)
  quitados: [57, 58, 59, 60, 61, 62], // borrosos por el movimiento de la laptop: no existen en la carpeta
  w: 540,
  h: 825,
  // en qué cuadro queda el personaje al detenerse en cada frase (ocho frases, ocho paradas)
  paradas: [10, 28, 42, 74, 90, 106, 126, 144],
}

// Iconos reales descargados con el script de la skill de taste (public/assets/icons).
// ink: logo negro, se muestra sobre una placa clara. wide: logo horizontal.
// wordmark: el logo ya es el nombre escrito, así que no se repite el texto al lado.
const ic = (archivo, nombre, extra = {}) => ({ src: ruta(`assets/icons/${archivo}.svg`), nombre, ...extra })

export const lenguajes = [
  { lenguaje: ic('python', 'Python'), frameworks: [ic('fastapi', 'FastAPI'), ic('django', 'Django'), ic('flask', 'Flask', { ink: true }), ic('celery', 'Celery')] },
  { lenguaje: ic('java', 'Java'), frameworks: [ic('spring', 'Spring Boot'), ic('quarkus-icon', 'Quarkus')] },
  { lenguaje: ic('rust', 'Rust', { ink: true }), frameworks: [{ nombre: 'Axum' }, { nombre: 'Tokio' }, { nombre: 'SQLx' }] },
  { lenguaje: ic('c-plusplus', 'C++'), frameworks: [ic('grpc', 'gRPC', { wide: true, wordmark: true }), ic('cmake', 'CMake')] },
  { lenguaje: ic('go', 'Go', { wide: true, wordmark: true }), frameworks: [{ nombre: 'net/http' }, { nombre: 'Gin' }] },
  { lenguaje: ic('typescript', 'TypeScript'), frameworks: [ic('nodejs', 'Node.js'), ic('express', 'Express', { ink: true, wide: true, wordmark: true }), ic('nestjs', 'NestJS')] },
  { lenguaje: ic('c-sharp', 'C#'), frameworks: [ic('dotnet', '.NET')] },
]

// El camino de un cambio hasta producción: es una secuencia real, por eso va numerado.
// El nombre de cada paso está en src/textos/ (stack.pasos), en el mismo orden.
export const despliegue = [
  [ic('git-icon', 'Git'), ic('github', 'GitHub', { ink: true })],
  [ic('github-actions', 'GitHub Actions')],
  [ic('docker', 'Docker')],
  [ic('kubernetes', 'Kubernetes'), ic('terraform-icon', 'Terraform')],
  [ic('linux-tux', 'Linux'), ic('nginx', 'NGINX')],
  [ic('vercel', 'Vercel', { ink: true }), ic('cloudflare', 'Cloudflare', { wide: true })],
  [ic('supabase', 'Supabase'), ic('postgresql', 'PostgreSQL'), ic('redis', 'Redis'), ic('rabbitmq-icon', 'RabbitMQ')],
  [ic('prometheus', 'Prometheus'), ic('grafana', 'Grafana')],
]

export const herramientasIA = [
  ic('openai', 'OpenAI', { ink: true }),
  ic('anthropic', 'Anthropic', { ink: true }),
  ic('claude', 'Claude'),
  ic('langchain', 'LangChain', { ink: true }),
  ic('hugging-face', 'Hugging Face'),
  ic('ollama', 'Ollama', { ink: true }),
  ic('pytorch', 'PyTorch'),
  ic('n8n', 'n8n', { wide: true }),
]

// Certificados del carrusel 3D. Para mostrar el real, copia la imagen (.webp, .png, .jpg) o el PDF a
// public/certificados/ con el nombre de su `clave`, por ejemplo public/certificados/rust.pdf: la página lo
// detecta sola. Mientras no esté, se dibuja una tarjeta con su ilustración. El nombre visible está en
// src/textos/ (certificados.nombres). Para uno nuevo, añade su línea aquí y su nombre en los tres idiomas.
export const certificados = [
  { clave: 'javascript', entidad: 'freeCodeCamp' },
  { clave: 'bases-de-datos', entidad: '' },
  { clave: 'rust', entidad: '' },
  { clave: 'agentes-ia', entidad: '' },
  { clave: 'sena-adso', entidad: 'SENA' },
]

// Proyectos por carpeta. El título y el texto de cada uno están en src/textos/ (proyectos.backend y
// proyectos.frontend), en el mismo orden. La imagen es public/assets/proyectos/<carpeta>-<número>.webp.
// `slug` es el nombre de su repositorio en GitHub y de su demostración en public/demos/<slug>/ (se construye con
// `npm run build:demo` en cada proyecto de frontend; los de backend son su carpeta demo-web/).
export const demoDe = (slug) => ruta(`demos/${slug}/`)
export const repoDe = (slug) => `https://github.com/ArchDev19/${slug}`

export const carpetas = [
  {
    id: 'backend',
    nombre: 'Backend',
    tono: 'celeste',
    proyectos: [
      { slug: 'saas-multiempresa-api', stack: ['FastAPI', 'PostgreSQL', 'Docker'] },
      { slug: 'documentos-ia-api', stack: ['FastAPI', 'pgvector', 'Claude API'] },
      { slug: 'notificaciones-colas', stack: ['NestJS', 'BullMQ', 'Redis'] },
      { slug: 'colaboracion-tiempo-real', stack: ['Socket.IO', 'Redis', 'PostgreSQL'] },
      { slug: 'etl-analitica', stack: ['pandas', 'Celery', 'FastAPI'] },
    ],
  },
  {
    id: 'frontend',
    nombre: 'Frontend',
    tono: 'mint',
    proyectos: [
      { slug: 'workspace-ia', stack: ['Next.js', 'TanStack Query'] },
      { slug: 'inventario-offline', stack: ['React', 'PWA', 'IndexedDB'] },
      { slug: 'tablero-colaborativo', stack: ['React', 'dnd-kit', 'Socket.IO'] },
      { slug: 'panel-tiempo-real', stack: ['React', 'Recharts', 'WebSocket'] },
      { slug: 'portal-oportunidades', stack: ['Next.js', 'React Hook Form'] },
    ],
  },
]
