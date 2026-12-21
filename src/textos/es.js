// Textos en español. Los tres idiomas (es, en, pt) tienen las mismas claves: si cambias una frase aquí,
// cámbiala también en los otros dos archivos. Enlaces, iconos y proyectos están en src/content.js.
export default {
  titulo: 'Archye, backend e IA',
  descripcion: 'Archye, desarrollador backend e IA: APIs, agentes, automatización con Python y n8n, y despliegues con Docker y Linux.',
  saltar: 'Saltar al contenido',
  otraPestana: 'se abre en otra pestaña',
  whatsappMensaje: 'Hola Archye, vi tu portafolio y quiero hablar contigo sobre un proyecto.',

  nav: { etiqueta: 'Secciones', menu: 'Menú', pausar: 'Pausar movimiento', reanudar: 'Reanudar movimiento', idioma: 'Idioma' },
  secciones: {
    'sobre-mi': 'Sobre mí', 'como-trabajo': 'Cómo trabajo', stack: 'Stack', agentes: 'Agentes',
    algoritmos: 'Algoritmos', proyectos: 'Proyectos', curriculum: 'Currículum',
  },

  portada: {
    hola: 'Hola, soy',
    yo: 'Yo',
    // Frases de la máquina de escribir. Todas completan "Yo ...".
    maquina: [
      'diseño APIs que aguantan producción.',
      'construyo agentes de IA con herramientas reales.',
      'automatizo procesos con Python y n8n.',
      'despliego en Vercel con Supabase detrás.',
      'vivo entre Linux, Docker y la terminal.',
    ],
    entrada: 'Backend e IA de punta a punta: del endpoint y la base de datos al agente que los usa y al despliegue que los mantiene en pie.',
    terminal: 'Salida de terminal',
    proyectos: 'Ver proyectos',
    perfiles: 'Perfiles y CV',
    cv: 'Descargar CV',
    carnet: ['acceso: producción', 'sudo: concedido'],
  },

  sobreMi: {
    alt: 'Retrato de traje de oficina; con la burbuja se descubren la versión con sudadera, un retrato hacker a la izquierda y uno de superhéroe a la derecha',
    grupo: 'Foto con burbuja: muévela con el cursor, el dedo o las flechas',
    rol: 'Backend e IA · APIs, agentes y automatización',
    etiqueta: 'Portafolio',
    // Frases de la viñeta del héroe: cortas se leen mejor. Van rotando cada vez que la burbuja pasa por él.
    vineta: [
      '¡Oye! Sí, tú, el del cursor.',
      '¿Buscando al otro yo? Me encontraste.',
      'Deja de mover la burbuja y contrátalo.',
      'Sé que estás leyendo esto en la oficina.',
      'El scroll sigue abajo. Yo no me muevo.',
    ],
    golpe: '¡TOC!', // lo que "suena" cuando el héroe toca la pantalla
    titulo: 'La misma persona diseña la API y revisa por qué falló el cron.',
    texto: 'Me muevo cómodo entre la reunión donde se define qué construir y la terminal donde se arregla lo que se rompió.',
    // Sale del CV: cada línea es algo que pasó de verdad.
    bitacora: [
      ['ene 2024', 'empiezo el tecnólogo en Análisis y Desarrollo de Software en el SENA.'],
      ['2025', 'certificado de Python en freeCodeCamp; Java, JavaScript, React y MySQL en el día a día.'],
      ['nov 2025', 'Software Developer en el SENA: automatizo la recolección y validación de datos institucionales.'],
      ['2026', 'conversor local de PDF, Word y Excel, y una app de control de activos con evidencias para auditoría.'],
      ['nov 2026', 'Backend Developer en Jenny-Hires: integraciones con APIs externas y menos peticiones repetidas.'],
      ['hoy', 'backend, APIs REST e IA aplicada, de la base de datos al despliegue.'],
    ],
    combo: 'COMBO',
    comboPerdido: (n) => `Combo ×${n} perdido`,
  },

  // Frases que aparecen mientras el personaje se acerca (ocho frases, ocho paradas).
  personaje: {
    alt: 'Mi personaje 3D recibe una laptop y saluda',
    frases: [
      'Primero entiendo el problema. Después abro el editor.',
      'Explico lo técnico sin jerga.',
      'La IA escribe rápido. Yo decido qué construir.',
      'Modelos, agentes y n8n en un solo sistema.',
      'Automatizo lo repetitivo con Python.',
      'Integro APIs externas sin peticiones de más.',
      'De la base de datos al despliegue.',
      'Si algo falla, ya hay logs, alertas y rollback.',
    ],
  },

  stack: {
    titulo: 'Lenguajes y frameworks',
    lenguajes: 'Lenguajes de backend',
    despliegue: 'Del commit a producción',
    pasos: ['Código y revisión', 'Integración continua', 'Contenedores', 'Orquestación', 'Servidor', 'Nube y borde', 'Datos y colas', 'Observabilidad'],
  },

  agentes: {
    titulo: 'Mi visión en orquestar',
    herramientas: 'Modelos y herramientas de IA con las que trabajo',
    alt: 'Ilustración animada: Archye pasea tres perros robot llamados RAG, SQL y LLM. El perro LLM sale corriendo detrás de un bug y vuelve cuando Archye le baja la temperatura a 0.2.',
    globo: '¡vuelve, LLM!',
  },

  algoritmos: {
    titulo: 'Algoritmos en vivo',
    grupo: 'Algoritmo',
    sonido: 'Activar sonido',
    silencio: 'Silenciar',
    alt: (nombre) => `Animación de ${nombre}`,
    modos: {
      quicksort: { nombre: 'Quicksort', titulo: 'Ordenar', texto: 'Separa lo menor de lo mayor y repite en cada mitad.' },
      astar: { nombre: 'A*', titulo: 'El camino más corto', texto: 'Explora primero lo que más acerca a la meta.' },
      red: { nombre: 'Red neuronal', titulo: 'Decidir', texto: 'Lee un correo y elige a qué flujo enviarlo.' },
    },
    salidas: ['factura', 'soporte', 'spam'],
  },

  proyectos: {
    titulo: 'Proyectos',
    entrada: 'Diez proyectos, cada uno con una demo para probar.',
    cuenta: (n) => `${n} proyectos`,
    de: (nombre) => `Proyectos de ${nombre}`,
    boton: (nombre, n, abierta) => `Carpeta ${nombre}, ${n} proyectos. ${abierta ? 'Cerrar' : 'Abrir'}`,
    tecnologias: 'Tecnologías',
    enVivo: 'Demo en vivo',
    probar: 'abrir la demostración en otra pestaña',
    codigo: 'Código',
    carpetas: { backend: '~/proyectos/backend', frontend: '~/proyectos/frontend' },
    backend: [
      ['API multiempresa (SaaS)', 'Muchas empresas en una sola API, sin que ninguna vea los datos de otra.'],
      ['Documentos con IA', 'Responde sobre tus archivos y dice de qué página sale cada dato.'],
      ['Notificaciones en cola', 'Correos, webhooks y avisos que se reintentan solos si algo falla.'],
      ['Salas en tiempo real', 'Cursores, chat y presencia en vivo, repartidos en varios servidores.'],
      ['Análisis de ventas', 'Corrige archivos con errores y arma reportes con la tasa del día.'],
    ],
    frontend: [
      ['Espacio de trabajo con IA', 'Tareas y documentos con un asistente que subraya sus fuentes.'],
      ['Inventario sin conexión', 'Vende y lee códigos sin Internet; los equipos se igualan al volver.'],
      ['Tablero para equipos', 'Se ve en vivo quién tiene cada tarjeta, también con el teclado.'],
      ['Ventas en tiempo real', 'Dice con palabras si el día va bien o mal y avisa de lo raro.'],
      ['Portal de empleos y becas', 'Muestra qué requisitos cumples, qué te falta y cuándo cierra.'],
    ],
  },

  cv: {
    titulo: (nombre) => `Curriculum de ${nombre}`,
    vista: 'Vista previa del currículum, desplázate para ver las 2 páginas',
    abrir: (n) => `Abrir el currículum en otra pestaña (página ${n})`,
  },

  certificados: {
    nombres: {
      javascript: 'JavaScript Algorithms and Data Structures',
      'bases-de-datos': 'Bases de datos',
      rust: 'Rust',
      'agentes-ia': 'Agentes de IA',
      'sena-adso': 'Análisis y Desarrollo de Software (ADSO)',
    },
    titulo: 'Certificados',
    tipo: 'carrusel',
    uno: 'Certificado',
    alt: (t) => `Certificado: ${t}`,
    abrir: 'abrir en otra pestaña',
    anterior: 'Certificado anterior',
    siguiente: 'Certificado siguiente',
    ir: (n, t) => `Ir al certificado ${n}: ${t}`,
  },

  contacto: {
    titulo: 'Hablemos de tu proyecto',
    entrada: 'Escríbeme y te respondo yo.',
    whatsapp: 'Escribirme por WhatsApp',
    cv: 'Descargar mi CV',
    canales: 'Canales de contacto',
    correo: 'Correo',
    secciones: 'Secciones del portafolio',
    arriba: 'Volver arriba',
    creditos: 'Íconos de gilbarbara/logos (CC0) y VSCode Icons (MIT).',
    sticker: 'Escribirme por WhatsApp',
    burbuja: '¿Hablamos?',
  },
}
