// Simulación del servicio de notificaciones: la API responde 202 al instante y un trabajador las entrega en
// segundo plano. Los fallos temporales se reintentan con espera creciente; los definitivos fallan al primer intento.
// En el servidor real la cola es BullMQ sobre Redis y el estado vive en PostgreSQL.
const uuid = () => crypto.randomUUID()
const no = (estado, message) => ({ estado, cuerpo: { statusCode: estado, message } })
const ok = (cuerpo, estado = 200) => ({ estado, cuerpo })
const CLAVE = 'clave-local'
const MAX = 5

// Lo que responde cada destino de ejemplo: así se ven los reintentos y los fallos definitivos.
function entregar(n) {
  if (n.canal === 'webhook' && n.destino.includes('inestable')) return n.intentos < 3 ? { ok: false, temporal: true, error: '503 Service Unavailable' } : { ok: true }
  if (n.canal === 'webhook' && n.destino.includes('no-existe')) return { ok: false, temporal: false, error: '404 Not Found' }
  if (n.canal === 'correo' && n.destino.startsWith('nadie@')) return { ok: false, temporal: false, error: '550 El buzón no existe' }
  return { ok: true }
}

export default {
  nombre: 'Notificaciones y tareas en cola',
  descripcion: 'Recibe correos, webhooks y avisos internos, responde al instante y los entrega en segundo plano. Si algo falla, reintenta; si sigue fallando, queda registrado con su error.',
  stack: ['Node.js 24', 'NestJS', 'BullMQ', 'Redis 8', 'PostgreSQL 17', 'TypeScript'],
  repo: 'https://github.com/ArchDev19/notificaciones-colas',
  color: '#ffb86b',
  iniciar() {
    const s = { lista: [], claves: new Map(), bandeja: new Map(), reloj: 0 }
    // El trabajador: toma hasta 3 a la vez, como un proceso con concurrencia 3.
    setInterval(() => {
      s.reloj++
      let cambio = false
      for (const n of s.lista.filter((x) => x.estado === 'enviando')) {
        n.intentos++
        const r = entregar(n)
        if (r.ok) { n.estado = 'enviada'; n.enviada = new Date().toISOString(); if (n.canal === 'interna') s.bandeja.set(n.destino, [...(s.bandeja.get(n.destino) ?? []), n.id]) }
        else if (!r.temporal || n.intentos >= MAX) { n.estado = 'fallida'; n.error = r.error }
        else { n.estado = 'pendiente'; n.error = r.error; n.esperaHasta = s.reloj + 2 ** n.intentos } // espera creciente
        cambio = true
      }
      for (const n of s.lista.filter((x) => x.estado === 'pendiente' && (x.esperaHasta ?? 0) <= s.reloj).slice(0, 3)) { n.estado = 'enviando'; cambio = true }
      if (cambio) s.alCambiar?.()
    }, 450)
    return s
  },
  cabeceras: () => ({ 'x-api-key': CLAVE }),

  recorrido: [
    { titulo: 'Enviar un correo', explica: 'Responde 202 de inmediato; la entrega pasa después.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'correo', destino: 'ana@empresa.co', asunto: 'Tu pedido va en camino', cuerpo: 'Llega mañana entre 9 y 12.' } } },
    { titulo: 'Webhook a un servidor inestable', explica: 'Falla dos veces con 503 y se reintenta solo, esperando cada vez más.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'webhook', destino: 'https://tienda.ejemplo/webhooks/inestable', cuerpo: '{"evento":"pedido.pagado","pedido":1043}' } } },
    { titulo: 'Webhook a una ruta que no existe', explica: 'Un 404 no se arregla reintentando: falla al primer intento.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'webhook', destino: 'https://tienda.ejemplo/no-existe', cuerpo: '{"evento":"pedido.pagado"}' } } },
    { titulo: 'Repetir con la misma clave', explica: 'La misma «clave» devuelve la misma notificación: no se duplica.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'interna', destino: 'usuario-42', cuerpo: 'Tienes un nuevo comentario', clave: 'comentario-981' } } },
    { titulo: 'Repetirla otra vez', explica: 'Mira el id: es el mismo de antes.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'interna', destino: 'usuario-42', cuerpo: 'Tienes un nuevo comentario', clave: 'comentario-981' } } },
    { titulo: 'Webhook hacia la red interna', explica: 'Se rechaza: un webhook no puede apuntar a 127.0.0.1 ni a 192.168.x.x.',
      peticion: { metodo: 'POST', ruta: '/notificaciones', cuerpo: { canal: 'webhook', destino: 'http://192.168.0.10/admin', cuerpo: '{}' } } },
    { titulo: 'Enviar un lote de 30', explica: 'Se aceptan juntas y el trabajador las va sacando de 3 en 3.',
      peticion: { metodo: 'POST', ruta: '/notificaciones/lote', cuerpo: { notificaciones: Array.from({ length: 30 }, (_, i) => ({ canal: 'correo', destino: `cliente${i + 1}@correo.co`, asunto: 'Resumen semanal', cuerpo: 'Esta semana vendiste 12 % más.' })) } } },
    { titulo: 'Ver el resumen', explica: 'Cuántas hay en cada estado.',
      peticion: { metodo: 'GET', ruta: '/resumen' } },
  ],

  endpoints: [
    { metodo: 'GET', ruta: '/notificaciones?estado=fallida', resumen: 'Listar por estado' },
    { metodo: 'GET', ruta: '/notificaciones/{id}', resumen: 'Ver una, con sus intentos', ejemplo: (s) => `/notificaciones/${s.lista[1]?.id ?? '{id}'}` },
    { metodo: 'POST', ruta: '/notificaciones/{id}/reintentar', resumen: 'Reintentar una fallida', ejemplo: (s) => `/notificaciones/${s.lista.find((n) => n.estado === 'fallida')?.id ?? '{id}'}/reintentar` },
    { metodo: 'POST', ruta: '/notificaciones/{id}/cancelar', resumen: 'Cancelar una pendiente', ejemplo: (s) => `/notificaciones/${s.lista.find((n) => n.estado === 'pendiente')?.id ?? '{id}'}/cancelar` },
    { metodo: 'GET', ruta: '/bandeja/usuario-42', resumen: 'Bandeja interna de un usuario' },
    { metodo: 'POST', ruta: '/notificaciones', resumen: 'Correo a un buzón inexistente', cuerpo: { canal: 'correo', destino: 'nadie@correo.co', asunto: 'Hola', cuerpo: 'Prueba' } },
    { metodo: 'GET', ruta: '/salud', resumen: 'Estado del servicio', cabeceras: {} },
  ],

  atender(s, { metodo, ruta, cabeceras, cuerpo, consulta }) {
    if (ruta === '/salud') return ok({ estado: 'ok', postgres: 'ok', redis: 'ok' })
    if ((cabeceras['x-api-key'] ?? cabeceras['X-Api-Key']) !== CLAVE) return no(401, 'Falta la clave de la API o no es válida')
    let m
    if (metodo === 'POST' && ruta === '/notificaciones') {
      const r = crear(s, cuerpo)
      return r.error ? no(422, r.error) : ok(publica(r.n), 202)
    }
    if (metodo === 'POST' && ruta === '/notificaciones/lote') {
      const lista = cuerpo?.notificaciones ?? []
      if (!lista.length || lista.length > 1000) return no(422, 'Envía entre 1 y 1000 notificaciones')
      const errores = lista.map((x, i) => [i, crear(s, x, true).error]).filter(([, e]) => e)
      if (errores.length) return no(422, errores.map(([i, e]) => `notificaciones.${i}: ${e}`))
      return ok({ aceptadas: lista.map((x) => crear(s, x).n.id).length }, 202)
    }
    if (metodo === 'GET' && ruta === '/notificaciones') {
      const e = consulta.get('estado')
      const items = s.lista.filter((n) => !e || n.estado === e).slice(-50).reverse().map(publica)
      return ok({ total: items.length, items })
    }
    if ((m = /^\/notificaciones\/([^/]+)$/.exec(ruta)) && metodo === 'GET') {
      const n = s.lista.find((x) => x.id === m[1])
      return n ? ok(publica(n)) : no(404, 'No existe esa notificación')
    }
    if ((m = /^\/notificaciones\/([^/]+)\/(reintentar|cancelar)$/.exec(ruta)) && metodo === 'POST') {
      const n = s.lista.find((x) => x.id === m[1])
      if (!n) return no(404, 'No existe esa notificación')
      if (m[2] === 'reintentar') {
        if (n.estado !== 'fallida') return no(409, 'Solo se reintentan las fallidas')
        Object.assign(n, { estado: 'pendiente', intentos: 0, error: null, esperaHasta: 0 })
        return ok(publica(n), 202)
      }
      if (!['pendiente', 'programada'].includes(n.estado)) return no(409, 'Ya no se puede cancelar')
      n.estado = 'cancelada'
      return { estado: 204 }
    }
    if ((m = /^\/bandeja\/([^/]+)$/.exec(ruta)) && metodo === 'GET') return ok((s.bandeja.get(m[1]) ?? []).map((id) => publica(s.lista.find((n) => n.id === id))))
    if (metodo === 'GET' && ruta === '/resumen') return ok(Object.fromEntries(['pendiente', 'enviando', 'enviada', 'fallida', 'cancelada'].map((e) => [e, s.lista.filter((n) => n.estado === e).length])))
    return no(404, `Cannot ${metodo} ${ruta}`)
  },

  visual(s) {
    const carril = (titulo, estados, clase) => {
      const ns = s.lista.filter((n) => estados.includes(n.estado))
      return `<div class="carril"><h3>${titulo} (${ns.length})</h3>${ns.slice(-6).reverse().map((n) => `<div class="ficha">${n.canal} → ${n.destino.replace(/^https?:\/\//, '').slice(0, 26)}${n.intentos ? `<br><span class="etq ${clase}">intento ${n.intentos}${n.error ? `: ${n.error}` : ''}</span>` : ''}</div>`).join('')}</div>`
    }
    return `<div class="carriles">${carril('En cola', ['pendiente', 'programada'], 'aviso')}${carril('Enviando', ['enviando'], '')}${carril('Entregadas', ['enviada'], 'ok')}${carril('Fallidas', ['fallida'], 'mal')}</div>
      <p class="suave" style="font-size:.82rem">Primero se guarda en PostgreSQL y después se encola en Redis: si la cola se vacía, una tarea las vuelve a encolar. Cada webhook va firmado con HMAC-SHA256 y lleva x-notificacion-id para descartar repetidos.</p>`
  },
}

function crear(s, d, soloRevisar = false) {
  if (!['correo', 'webhook', 'interna'].includes(d?.canal)) return { error: 'canal debe ser correo, webhook o interna' }
  if (!d.destino) return { error: 'destino es obligatorio' }
  if (!d.cuerpo) return { error: 'cuerpo es obligatorio' }
  if (d.canal === 'correo' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.destino)) return { error: 'destino debe ser un correo válido' }
  if (d.canal === 'webhook') {
    let u
    try { u = new URL(d.destino) } catch { return { error: 'destino debe ser una URL' } }
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(u.hostname)) return { error: 'El webhook no puede apuntar a una dirección interna' }
  }
  if (soloRevisar) return {}
  if (d.clave && s.claves.has(d.clave)) return { n: s.lista.find((n) => n.id === s.claves.get(d.clave)) }
  const n = { id: uuid(), canal: d.canal, destino: d.destino, asunto: d.asunto ?? null, estado: 'pendiente', intentos: 0, error: null, creada: new Date().toISOString() }
  s.lista.push(n)
  if (d.clave) s.claves.set(d.clave, n.id)
  return { n }
}
const publica = ({ esperaHasta: _e, ...n }) => n
