// Simulación de la API de documentos: colecciones con acceso por miembros, procesamiento en segundo plano,
// búsqueda híbrida (sentido + palabras, combinadas con Reciprocal Rank Fusion) y respuestas con citas.
// Responde en «modo extractivo», el mismo que usa el servidor cuando no tiene clave de Claude.
const uuid = () => crypto.randomUUID()
const no = (estado, detail) => ({ estado, cuerpo: { detail } })
const ok = (cuerpo, estado = 200) => ({ estado, cuerpo })
const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const VACIAS = new Set('de la el los las un una y o a en que se si por para con del al es me mi su sus lo le cuanto cuando como cual donde hay mas'.split(' '))
const palabras = (t) => plano(t).match(/[a-z0-9]+/g)?.filter((p) => p.length > 2 && !VACIAS.has(p)) ?? []
// En el servidor esto lo hace un modelo de embeddings multilingüe; aquí, unas familias de sentido bastan para mostrarlo.
const SENTIDOS = [['reembolso', 'devolver', 'devuelv', 'devolucion', 'plata', 'dinero', 'reintegro'], ['plazo', 'dias', 'demora', 'tarda', 'tiempo'],
  ['multa', 'penalidad', 'atraso', 'tarde', 'mora'], ['garantia', 'dano', 'defecto', 'roto', 'falla'], ['envio', 'domicilio', 'despacho', 'llega']]
const sentido = (p) => SENTIDOS.findIndex((f) => f.some((x) => p.startsWith(x)))

const EJEMPLOS = {
  'politica-devoluciones.pdf': ['Los clientes pueden pedir la devolución de un producto dentro de los 30 días siguientes a la compra, con la factura.',
    'El reembolso se hace al mismo medio de pago en un plazo de 15 días hábiles después de recibir el producto en bodega.',
    'Los productos con defecto de fábrica tienen garantía de un año; el cambio se hace sin costo y el envío lo paga la tienda.'],
  'contrato-proveedor.docx': ['El proveedor entrega la mercancía en la bodega principal los lunes y jueves antes de las 10 de la mañana.',
    'Si la entrega llega tarde, se aplica una multa del 2 % del valor del pedido por cada día de atraso.',
    'El pago se hace a 45 días contra factura electrónica.'],
}

export default {
  nombre: 'API para consultar documentos con IA',
  descripcion: 'Sube PDF, Word o texto y haz preguntas. Cada respuesta indica de qué documento y página sale, y solo usa las colecciones a las que tienes acceso.',
  stack: ['Python 3.13', 'FastAPI', 'PostgreSQL 17', 'pgvector', 'Claude API', 'Docker'],
  repo: 'https://github.com/ArchDev19/documentos-ia-api',
  color: '#b9a3ff',
  iniciar: () => ({ usuarios: new Map(), sesiones: new Map(), colecciones: [], documentos: [], ultima: null, token: '', tokenB: '' }),
  cabeceras: (s) => (s.token ? { Authorization: `Bearer ${s.token}` } : {}),

  recorrido: [
    { titulo: 'Crear una cuenta', explica: 'Devuelve el token para las demás peticiones.',
      peticion: { metodo: 'POST', ruta: '/acceso/registro', cabeceras: {}, cuerpo: { email: 'ana@tienda.co', clave: 'una-clave-larga' } }, despues: (s, r) => { s.token = r.cuerpo.access_token } },
    { titulo: 'Crear una colección', explica: 'Los documentos viven en colecciones; solo sus miembros pueden consultarlas.',
      peticion: { metodo: 'POST', ruta: '/colecciones', cuerpo: { nombre: 'Atención al cliente' } } },
    { titulo: 'Subir dos documentos', explica: 'Responde 202 al instante: el procesador los parte en fragmentos en segundo plano.',
      peticion: { metodo: 'POST', ruta: (s) => `/colecciones/${s.colecciones[0]?.id}/documentos`, cuerpo: { archivos: ['politica-devoluciones.pdf', 'contrato-proveedor.docx'] } },
    },
    { titulo: 'Ver el estado', explica: 'Pasan de «pendiente» a «listo» con su número de fragmentos.',
      peticion: { metodo: 'GET', ruta: (s) => `/colecciones/${s.colecciones[0]?.id}/documentos` } },
    { titulo: 'Preguntar con otras palabras', explica: '«devolverme la plata» encuentra «reembolso»: la búsqueda entiende el sentido.',
      peticion: { metodo: 'POST', ruta: '/preguntas', cuerpo: (s) => ({ coleccion_id: s.colecciones[0]?.id, pregunta: '¿En cuánto tiempo me devuelven la plata?' }) } },
    { titulo: 'Preguntar por una cifra', explica: 'La búsqueda por palabras acierta con números y nombres.',
      peticion: { metodo: 'POST', ruta: '/preguntas', cuerpo: (s) => ({ coleccion_id: s.colecciones[0]?.id, pregunta: '¿Cuánto es la multa si el proveedor llega tarde?' }) } },
    { titulo: 'Entrar con otra cuenta', explica: 'Beto no es miembro de la colección de Ana.',
      peticion: { metodo: 'POST', ruta: '/acceso/registro', cabeceras: {}, cuerpo: { email: 'beto@otra.co', clave: 'otra-clave-larga' } }, despues: (s, r) => { s.tokenB = r.cuerpo.access_token } },
    { titulo: 'Intentar preguntar en esa colección', explica: 'Responde 404, no 403: ni siquiera confirma que existe.',
      peticion: { metodo: 'POST', ruta: '/preguntas', cabeceras: (s) => ({ Authorization: `Bearer ${s.tokenB}` }), cuerpo: (s) => ({ coleccion_id: s.colecciones[0]?.id, pregunta: '¿Cuál es el plazo de reembolso?' }) } },
  ],

  endpoints: [
    { metodo: 'POST', ruta: '/acceso/entrar', resumen: 'Iniciar sesión', cabeceras: {}, cuerpo: { email: 'ana@tienda.co', clave: 'una-clave-larga' } },
    { metodo: 'GET', ruta: '/colecciones', resumen: 'Mis colecciones' },
    { metodo: 'PUT', ruta: '/colecciones/{id}/miembros', resumen: 'Agregar un miembro', ejemplo: (s) => `/colecciones/${s.colecciones[0]?.id ?? '{id}'}/miembros`, cuerpo: { email: 'beto@otra.co', rol: 'lector' } },
    { metodo: 'GET', ruta: '/colecciones/{id}/buscar?q=garantía', resumen: 'Buscar fragmentos', ejemplo: (s) => `/colecciones/${s.colecciones[0]?.id ?? '{id}'}/buscar?q=garantía` },
    { metodo: 'POST', ruta: '/preguntas', resumen: 'Hacer una pregunta', cuerpo: (s) => ({ coleccion_id: s.colecciones[0]?.id, pregunta: '¿Qué pasa si el producto llega dañado?' }) },
    { metodo: 'GET', ruta: '/salud', resumen: 'Estado del servicio' },
  ],

  atender(s, { metodo, ruta, cabeceras, cuerpo, consulta }) {
    if (ruta === '/salud') return ok({ estado: 'ok', modo: 'extractivo' })
    if (metodo === 'POST' && ruta === '/acceso/registro') {
      if (s.usuarios.has(cuerpo?.email)) return no(409, 'Ya existe una cuenta con ese correo')
      if ((cuerpo?.clave ?? '').length < 10) return no(422, 'clave: al menos 10 caracteres')
      s.usuarios.set(cuerpo.email, { id: uuid(), email: cuerpo.email, clave: cuerpo.clave })
      return ok(entrar(s, cuerpo.email), 201)
    }
    if (metodo === 'POST' && ruta === '/acceso/entrar') {
      const u = s.usuarios.get(cuerpo?.email)
      if (!u || u.clave !== cuerpo?.clave) return no(401, 'Correo o clave incorrectos')
      return ok(entrar(s, u.email))
    }
    const yo = s.sesiones.get(String(cabeceras.Authorization ?? '').replace(/^Bearer /, ''))
    if (!yo) return no(401, 'Falta el token de acceso')
    const mia = (id) => s.colecciones.find((c) => c.id === id && c.miembros[yo])
    let m
    if (metodo === 'POST' && ruta === '/colecciones') {
      const c = { id: uuid(), nombre: cuerpo?.nombre ?? 'Sin nombre', miembros: { [yo]: 'dueño' } }
      s.colecciones.push(c)
      return ok({ id: c.id, nombre: c.nombre, mi_rol: 'dueño' }, 201)
    }
    if (metodo === 'GET' && ruta === '/colecciones') return ok(s.colecciones.filter((c) => c.miembros[yo]).map((c) => ({ id: c.id, nombre: c.nombre, mi_rol: c.miembros[yo], documentos: s.documentos.filter((d) => d.coleccion === c.id).length })))
    if ((m = /^\/colecciones\/([^/]+)\/miembros$/.exec(ruta)) && metodo === 'PUT') {
      const c = mia(m[1])
      if (!c) return no(404, 'Colección no encontrada')
      if (c.miembros[yo] !== 'dueño') return no(403, 'Solo el dueño agrega miembros')
      if (!s.usuarios.has(cuerpo?.email)) return no(404, 'No hay una cuenta con ese correo')
      c.miembros[cuerpo.email] = cuerpo.rol === 'editor' ? 'editor' : 'lector'
      return { estado: 204 }
    }
    if ((m = /^\/colecciones\/([^/]+)\/documentos$/.exec(ruta))) {
      const c = mia(m[1])
      if (!c) return no(404, 'Colección no encontrada')
      if (metodo === 'GET') return ok(s.documentos.filter((d) => d.coleccion === c.id).map(({ fragmentos, ...d }) => ({ ...d, fragmentos: d.estado === 'listo' ? fragmentos.length : 0 })))
      if (c.miembros[yo] === 'lector') return no(403, 'Los lectores no suben documentos')
      const nombres = cuerpo?.archivos ?? []
      if (!nombres.length) return no(422, 'Envía al menos un archivo')
      const nuevos = nombres.map((nombre) => {
        const textos = EJEMPLOS[nombre] ?? [`Contenido de ${nombre}.`]
        const d = { id: uuid(), coleccion: c.id, nombre, estado: 'pendiente', paginas: textos.length, fragmentos: textos.map((texto, i) => ({ texto, pagina: i + 1 })) }
        s.documentos.push(d)
        setTimeout(() => { d.estado = 'procesando'; s.alCambiar?.() }, 500)
        setTimeout(() => { d.estado = 'listo'; s.alCambiar?.() }, 1400)
        return { id: d.id, nombre, estado: d.estado }
      })
      return ok(nuevos, 202)
    }
    if ((m = /^\/colecciones\/([^/]+)\/buscar$/.exec(ruta)) && metodo === 'GET') {
      const c = mia(m[1])
      if (!c) return no(404, 'Colección no encontrada')
      return ok(buscar(s, c.id, consulta.get('q') ?? '').map(({ d, f, rrf }) => ({ documento: d.nombre, pagina: f.pagina, texto: f.texto, puntaje: +rrf.toFixed(4) })))
    }
    if (metodo === 'POST' && ruta === '/preguntas') {
      const c = mia(cuerpo?.coleccion_id)
      if (!c) return no(404, 'Colección no encontrada')
      const hallados = buscar(s, c.id, cuerpo.pregunta ?? '').filter((h) => h.relevante).slice(0, 2)
      s.ultima = { pregunta: cuerpo.pregunta, hallados: buscar(s, c.id, cuerpo.pregunta ?? '').slice(0, 4) }
      if (!hallados.length) return ok({ respuesta: 'No encontré información sobre eso en los documentos de esta colección.', citas: [], modo: 'extractivo' })
      return ok({
        respuesta: hallados.map((h, i) => `${h.f.texto} [${i + 1}]`).join(' '),
        citas: hallados.map((h, i) => ({ n: i + 1, documento: h.d.nombre, pagina: h.f.pagina, fragmento: h.f.texto })),
        modo: 'extractivo',
      })
    }
    return no(404, 'No existe esa ruta')
  },

  visual(s) {
    const docs = s.documentos.length ? s.documentos.map((d) => `<div class="fila"><span>${d.nombre}</span><span class="etq ${d.estado === 'listo' ? 'ok' : 'aviso'}">${d.estado}${d.estado === 'listo' ? `, ${d.fragmentos.length} fragmentos` : ''}</span></div>`).join('') : '<p class="vacio">Sin documentos</p>'
    const u = s.ultima
    const busq = u ? `<div class="caja"><h3>Última pregunta</h3><p class="suave" style="margin:0 0 6px">«${u.pregunta}»</p>
      ${u.hallados.map((h) => `<div class="fila"><span>${h.f.texto.slice(0, 58)}…<br><span class="suave mono">${h.d.nombre}, p. ${h.f.pagina}</span></span><span class="mono" title="Puesto por sentido / por palabras">sentido #${h.rv} · palabras #${h.rt}</span></div>`).join('')}</div>` : ''
    return `<div class="caja"><h3>Documentos</h3>${docs}</div>${busq}<p class="suave" style="font-size:.82rem">Los dos órdenes se combinan con Reciprocal Rank Fusion. El JOIN con los miembros está dentro del SQL de búsqueda: un fragmento ajeno nunca sale de la base.</p>`
  },
}

function entrar(s, email) {
  const t = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/[+/=]/g, '')
  s.sesiones.set(t, email)
  return { access_token: t, token_type: 'bearer' }
}
function buscar(s, coleccion, pregunta) {
  const q = palabras(pregunta)
  const todos = s.documentos.filter((d) => d.coleccion === coleccion && d.estado === 'listo').flatMap((d) => d.fragmentos.map((f) => ({ d, f })))
  const porTexto = todos.map((x) => ({ x, p: q.filter((w) => palabras(x.f.texto).some((t) => t === w || (w.length > 4 && t.startsWith(w.slice(0, 5))))).length }))
  const porSentido = todos.map((x) => ({ x, p: q.reduce((n, w) => n + (sentido(w) < 0 ? 0 : palabras(x.f.texto).filter((t) => sentido(t) === sentido(w)).length), 0) }))
  const puesto = (lista) => new Map([...lista].sort((a, b) => b.p - a.p).map((e, i) => [e.x, e.p > 0 ? i + 1 : 99]))
  const rt = puesto(porTexto), rv = puesto(porSentido)
  return todos.map((x) => ({ ...x, rt: rt.get(x), rv: rv.get(x), rrf: 1 / (60 + rt.get(x)) + 1 / (60 + rv.get(x)), relevante: rt.get(x) < 99 || rv.get(x) < 99 }))
    .sort((a, b) => b.rrf - a.rrf)
}
