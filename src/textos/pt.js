// Textos em português do Brasil. Mesmas chaves de es.js.
export default {
  titulo: 'Archye, backend e IA',
  descripcion: 'Archye, desenvolvedor backend e IA: APIs, agentes, automação com Python e n8n, e deploys com Docker e Linux.',
  saltar: 'Pular para o conteúdo',
  otraPestana: 'abre em outra aba',
  whatsappMensaje: 'Olá, Archye! Vi seu portfólio e quero conversar com você sobre um projeto.',

  nav: { etiqueta: 'Seções', menu: 'Menu', pausar: 'Pausar movimento', reanudar: 'Retomar movimento', idioma: 'Idioma' },
  secciones: {
    'sobre-mi': 'Sobre mim', 'como-trabajo': 'Como trabalho', stack: 'Stack', agentes: 'Agentes',
    algoritmos: 'Algoritmos', proyectos: 'Projetos', curriculum: 'Currículo',
  },

  portada: {
    hola: 'Olá, eu sou',
    yo: 'Eu',
    maquina: [
      'projeto APIs que aguentam produção.',
      'construo agentes de IA com ferramentas reais.',
      'automatizo processos com Python e n8n.',
      'faço deploy na Vercel com Supabase por trás.',
      'vivo entre Linux, Docker e o terminal.',
    ],
    entrada: 'Backend e IA de ponta a ponta: do endpoint e do banco de dados ao agente que os usa e ao deploy que os mantém de pé.',
    terminal: 'Saída do terminal',
    proyectos: 'Ver projetos',
    perfiles: 'Perfis e currículo',
    cv: 'Baixar currículo',
    carnet: ['acesso: produção', 'sudo: concedido'],
  },

  sobreMi: {
    alt: 'Retrato de terno; com a bolha aparecem a versão de moletom, um retrato hacker à esquerda e um de super-herói à direita',
    grupo: 'Foto com bolha: mova com o cursor, o dedo ou as setas',
    rol: 'Backend e IA · APIs, agentes e automação',
    etiqueta: 'Portfólio',
    vineta: [
      'Ei! Você mesmo, o do cursor.',
      'Procurando meu outro eu? Achou.',
      'Pare de mexer na bolha e contrate ele.',
      'Sei que você está lendo isto no trabalho.',
      'O scroll continua. Eu fico aqui.',
    ],
    golpe: 'TOC!',
    titulo: 'A mesma pessoa projeta a API e descobre por que o cron falhou.',
    texto: 'Fico à vontade tanto na reunião que define o que construir quanto no terminal onde se conserta o que quebrou.',
    bitacora: [
      ['jan 2024', 'começo o curso de Análise e Desenvolvimento de Software no SENA.'],
      ['2025', 'certificado de Python no freeCodeCamp; Java, JavaScript, React e MySQL no dia a dia.'],
      ['nov 2025', 'Software Developer no SENA: automatizo a coleta e a validação de dados institucionais.'],
      ['2026', 'conversor local de PDF, Word e Excel, e um app de controle de ativos com evidências para auditoria.'],
      ['nov 2026', 'Backend Developer na Jenny-Hires: integrações com APIs externas e menos requisições repetidas.'],
      ['hoje', 'backend, APIs REST e IA aplicada, do banco de dados ao deploy.'],
    ],
    combo: 'COMBO',
    comboPerdido: (n) => `Combo ×${n} perdido`,
  },

  personaje: {
    alt: 'Meu personagem 3D recebe um notebook e acena',
    frases: [
      'Primeiro entendo o problema. Depois abro o editor.',
      'Explico o técnico sem jargão.',
      'A IA escreve rápido. Eu decido o que construir.',
      'Modelos, agentes e n8n em um só sistema.',
      'Automatizo o repetitivo com Python.',
      'Integro APIs externas sem requisições a mais.',
      'Do banco de dados ao deploy.',
      'Se algo falha, já há logs, alertas e rollback.',
    ],
  },

  stack: {
    titulo: 'Linguagens e frameworks',
    lenguajes: 'Linguagens de backend',
    despliegue: 'Do commit à produção',
    pasos: ['Código e revisão', 'Integração contínua', 'Contêineres', 'Orquestração', 'Servidor', 'Nuvem e borda', 'Dados e filas', 'Observabilidade'],
  },

  agentes: {
    titulo: 'Minha visão de orquestração',
    herramientas: 'Modelos e ferramentas de IA com que trabalho',
    alt: 'Ilustração animada: Archye passeia com três cães robôs chamados RAG, SQL e LLM. O cão LLM sai correndo atrás de um bug e volta quando Archye baixa a temperatura dele para 0.2.',
    globo: 'volta, LLM!',
  },

  algoritmos: {
    titulo: 'Algoritmos ao vivo',
    grupo: 'Algoritmo',
    sonido: 'Ativar som',
    silencio: 'Silenciar',
    alt: (nombre) => `Animação de ${nombre}`,
    modos: {
      quicksort: { nombre: 'Quicksort', titulo: 'Ordenar', texto: 'Separa o menor do maior e repete em cada metade.' },
      astar: { nombre: 'A*', titulo: 'O caminho mais curto', texto: 'Explora primeiro o que mais se aproxima da meta.' },
      red: { nombre: 'Rede neural', titulo: 'Decidir', texto: 'Lê um e-mail e escolhe para qual fluxo enviá-lo.' },
    },
    salidas: ['fatura', 'suporte', 'spam'],
  },

  proyectos: {
    titulo: 'Projetos',
    entrada: 'Dez projetos, cada um com uma demo para testar.',
    cuenta: (n) => `${n} projetos`,
    de: (nombre) => `Projetos de ${nombre}`,
    boton: (nombre, n, abierta) => `Pasta ${nombre}, ${n} projetos. ${abierta ? 'Fechar' : 'Abrir'}`,
    tecnologias: 'Tecnologias',
    enVivo: 'Demo ao vivo',
    probar: 'abrir a demonstração em outra aba',
    codigo: 'Código',
    carpetas: { backend: '~/projetos/backend', frontend: '~/projetos/frontend' },
    backend: [
      ['API multiempresa (SaaS)', 'Muitas empresas em uma só API, sem que uma veja os dados da outra.'],
      ['Documentos com IA', 'Responde sobre seus arquivos e diz de qual página sai cada dado.'],
      ['Notificações em fila', 'E-mails, webhooks e avisos que tentam de novo sozinhos se algo falha.'],
      ['Salas em tempo real', 'Cursores, chat e presença ao vivo, divididos em vários servidores.'],
      ['Análise de vendas', 'Corrige arquivos com erros e monta relatórios com o câmbio do dia.'],
    ],
    frontend: [
      ['Espaço de trabalho com IA', 'Tarefas e documentos com um assistente que destaca suas fontes.'],
      ['Estoque sem conexão', 'Vende e lê códigos sem Internet; os aparelhos se igualam ao voltar.'],
      ['Quadro para equipes', 'Mostra ao vivo quem está com cada cartão, também pelo teclado.'],
      ['Vendas em tempo real', 'Diz com palavras se o dia vai bem ou mal e avisa do que é estranho.'],
      ['Portal de vagas e bolsas', 'Mostra quais requisitos você cumpre, o que falta e quando fecha.'],
    ],
  },

  cv: {
    titulo: (nombre) => `Currículo de ${nombre}`,
    vista: 'Prévia do currículo em espanhol, role para ver as 2 páginas',
    abrir: (n) => `Abrir o currículo em outra aba (página ${n})`,
  },

  certificados: {
    nombres: {
      javascript: 'JavaScript Algorithms and Data Structures',
      'bases-de-datos': 'Bancos de dados',
      rust: 'Rust',
      'agentes-ia': 'Agentes de IA',
      'sena-adso': 'Análise e Desenvolvimento de Software (ADSO)',
    },
    titulo: 'Certificados',
    tipo: 'carrossel',
    uno: 'Certificado',
    alt: (t) => `Certificado: ${t}`,
    abrir: 'abrir em outra aba',
    anterior: 'Certificado anterior',
    siguiente: 'Próximo certificado',
    ir: (n, t) => `Ir para o certificado ${n}: ${t}`,
  },

  contacto: {
    titulo: 'Vamos falar do seu projeto',
    entrada: 'Escreva e eu mesmo respondo.',
    whatsapp: 'Falar comigo no WhatsApp',
    cv: 'Baixar meu currículo',
    canales: 'Canais de contato',
    correo: 'E-mail',
    secciones: 'Seções do portfólio',
    arriba: 'Voltar ao topo',
    creditos: 'Ícones de gilbarbara/logos (CC0) e VSCode Icons (MIT).',
    sticker: 'Falar comigo no WhatsApp',
    burbuja: 'Vamos conversar?',
  },
}
