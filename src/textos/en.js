// English copy. Same keys as es.js.
export default {
  titulo: 'Archye, backend and AI',
  descripcion: 'Archye, backend and AI developer: APIs, agents, automation with Python and n8n, and deployments with Docker and Linux.',
  saltar: 'Skip to content',
  otraPestana: 'opens in a new tab',
  whatsappMensaje: 'Hi Archye, I saw your portfolio and would like to talk to you about a project.',

  nav: { etiqueta: 'Sections', menu: 'Menu', pausar: 'Pause motion', reanudar: 'Resume motion', idioma: 'Language' },
  secciones: {
    'sobre-mi': 'About me', 'como-trabajo': 'How I work', stack: 'Stack', agentes: 'Agents',
    algoritmos: 'Algorithms', proyectos: 'Projects', curriculum: 'Résumé',
  },

  portada: {
    hola: 'Hi, I’m',
    yo: 'I',
    maquina: [
      'design APIs that hold up in production.',
      'build AI agents with real tools.',
      'automate processes with Python and n8n.',
      'deploy on Vercel with Supabase behind it.',
      'live between Linux, Docker and the terminal.',
    ],
    entrada: 'Backend and AI end to end: from the endpoint and the database to the agent that uses them and the deployment that keeps them running.',
    terminal: 'Terminal output',
    proyectos: 'View projects',
    perfiles: 'Profiles and résumé',
    cv: 'Download résumé',
    carnet: ['access: production', 'sudo: granted'],
  },

  sobreMi: {
    alt: 'Portrait in an office suit; the bubble reveals a version in a hoodie, a hacker portrait on the left and a superhero one on the right',
    grupo: 'Photo with a bubble: move it with the cursor, your finger or the arrow keys',
    rol: 'Backend and AI · APIs, agents and automation',
    etiqueta: 'Portfolio',
    vineta: [
      'Hey! Yes, you with the cursor.',
      'Looking for the other me? Found me.',
      'Stop moving the bubble and hire him.',
      'I know you’re reading this at work.',
      'Keep scrolling. I’m staying here.',
    ],
    golpe: 'KNOCK!',
    titulo: 'The same person designs the API and finds out why the cron job failed.',
    texto: 'I’m at home both in the meeting that decides what to build and in the terminal where things get fixed.',
    bitacora: [
      ['Jan 2024', 'I start my degree in Software Analysis and Development at SENA.'],
      ['2025', 'Python certificate from freeCodeCamp; Java, JavaScript, React and MySQL every day.'],
      ['Nov 2025', 'Software Developer at SENA: I automate how institutional data is collected and validated.'],
      ['2026', 'a local PDF, Word and Excel converter, and an asset tracking app with evidence for audits.'],
      ['Nov 2026', 'Backend Developer at Jenny-Hires: integrations with external APIs and fewer repeated requests.'],
      ['today', 'backend, REST APIs and applied AI, from the database to deployment.'],
    ],
    combo: 'COMBO',
    comboPerdido: (n) => `×${n} combo lost`,
  },

  personaje: {
    alt: 'My 3D character catches a laptop and waves',
    frases: [
      'First I understand the problem. Then I open the editor.',
      'I explain technical things without jargon.',
      'AI writes fast. I decide what to build.',
      'Models, agents and n8n in a single system.',
      'I automate the repetitive work with Python.',
      'I integrate external APIs without wasted requests.',
      'From the database to deployment.',
      'If something fails, logs, alerts and rollback are ready.',
    ],
  },

  stack: {
    titulo: 'Languages and frameworks',
    lenguajes: 'Backend languages',
    despliegue: 'From commit to production',
    pasos: ['Code and review', 'Continuous integration', 'Containers', 'Orchestration', 'Server', 'Cloud and edge', 'Data and queues', 'Observability'],
  },

  agentes: {
    titulo: 'My vision for orchestration',
    herramientas: 'AI models and tools I work with',
    alt: 'Animated illustration: Archye walks three robot dogs named RAG, SQL and LLM. The LLM dog runs off after a bug and comes back when Archye lowers its temperature to 0.2.',
    globo: 'come back, LLM!',
  },

  algoritmos: {
    titulo: 'Algorithms, live',
    grupo: 'Algorithm',
    sonido: 'Turn sound on',
    silencio: 'Mute',
    alt: (nombre) => `${nombre} animation`,
    modos: {
      quicksort: { nombre: 'Quicksort', titulo: 'Sorting', texto: 'It splits small from large and repeats on each half.' },
      astar: { nombre: 'A*', titulo: 'The shortest path', texto: 'It explores what gets closest to the goal first.' },
      red: { nombre: 'Neural network', titulo: 'Deciding', texto: 'It reads an email and picks the workflow to send it to.' },
    },
    salidas: ['invoice', 'support', 'spam'],
  },

  proyectos: {
    titulo: 'Projects',
    entrada: 'Ten projects, each with a demo you can try.',
    cuenta: (n) => `${n} projects`,
    de: (nombre) => `${nombre} projects`,
    boton: (nombre, n, abierta) => `${nombre} folder, ${n} projects. ${abierta ? 'Close' : 'Open'}`,
    tecnologias: 'Technologies',
    enVivo: 'Live demo',
    probar: 'open the demo in a new tab',
    codigo: 'Code',
    carpetas: { backend: '~/projects/backend', frontend: '~/projects/frontend' },
    backend: [
      ['Multi-tenant SaaS API', 'Many companies on one API, and none can see another’s data.'],
      ['Documents with AI', 'Answers about your files and tells you which page each fact is from.'],
      ['Queued notifications', 'Emails, webhooks and alerts that retry on their own when something fails.'],
      ['Real-time rooms', 'Live cursors, chat and presence, spread across several servers.'],
      ['Sales analysis', 'Cleans up files with errors and builds reports at the day’s exchange rate.'],
    ],
    frontend: [
      ['AI workspace', 'Tasks and documents with an assistant that highlights its sources.'],
      ['Offline inventory', 'Sells and scans codes with no Internet; devices sync when it’s back.'],
      ['Team board', 'See live who is holding each card; it works with the keyboard too.'],
      ['Real-time sales', 'Says in words whether the day is going well and flags what looks odd.'],
      ['Jobs and scholarships portal', 'Shows which requirements you meet, what’s missing and when it closes.'],
    ],
  },

  cv: {
    titulo: (nombre) => `${nombre}’s résumé`,
    vista: 'Résumé preview in Spanish, scroll to see both pages',
    abrir: (n) => `Open the résumé in a new tab (page ${n})`,
  },

  certificados: {
    nombres: {
      javascript: 'JavaScript Algorithms and Data Structures',
      'bases-de-datos': 'Databases',
      rust: 'Rust',
      'agentes-ia': 'AI agents',
      'sena-adso': 'Software Analysis and Development (ADSO)',
    },
    titulo: 'Certificates',
    tipo: 'carousel',
    uno: 'Certificate',
    alt: (t) => `Certificate: ${t}`,
    abrir: 'open in a new tab',
    anterior: 'Previous certificate',
    siguiente: 'Next certificate',
    ir: (n, t) => `Go to certificate ${n}: ${t}`,
  },

  contacto: {
    titulo: 'Let’s talk about your project',
    entrada: 'Write to me and I’ll answer you myself.',
    whatsapp: 'Message me on WhatsApp',
    cv: 'Download my résumé',
    canales: 'Contact channels',
    correo: 'Email',
    secciones: 'Portfolio sections',
    arriba: 'Back to top',
    creditos: 'Icons from gilbarbara/logos (CC0) and VSCode Icons (MIT).',
    sticker: 'Message me on WhatsApp',
    burbuja: 'Let’s talk?',
  },
}
