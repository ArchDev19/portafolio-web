// Simulación del backend de colaboración: dos servidores detrás de nginx comparten salas, presencia y mensajes
// a través de Redis. Ana está conectada al servidor A y Beto al B, y aun así se ven al instante.
// Las filas «EMIT» son eventos de Socket.IO; la respuesta es el acuse (ack) que devuelve el servidor.
const uuid = () => crypto.randomUUID()
const no = (estado, error) => ({ estado, cuerpo: { error } })
const ok = (cuerpo, estado = 200) => ({ estado, cuerpo })

export default {
  nombre: 'Colaboración en tiempo real',
  descripcion: 'Salas con mensajes, presencia y eventos en vivo. Funciona repartido en varios servidores: dos personas conectadas a máquinas distintas se ven como si estuvieran en la misma.',
  stack: ['Node.js 24', 'Socket.IO 4', 'Redis 8', 'PostgreSQL 17', 'TypeScript', 'nginx'],
  repo: 'https://github.com/ArchDev19/colaboracion-tiempo-real',
  color: '#6fe3c6',
  metodos: ['GET', 'POST', 'EMIT'],
  iniciar: () => ({ personas: new Map(), salas: [], clientes: new Map(), tokens: {} }),
  cabeceras: (s) => (s.tokens.Ana ? { Authorization: `Bearer ${s.tokens.Ana}` } : {}),

  recorrido: [
    { titulo: 'Ana abre sesión', explica: 'nginx la manda al servidor A.', peticion: { metodo: 'POST', ruta: '/sesion', cabeceras: {}, cuerpo: { nombre: 'Ana' } }, despues: (s, r) => { s.tokens.Ana = r.cuerpo.token } },
    { titulo: 'Beto abre sesión', explica: 'A él le toca el servidor B.', peticion: { metodo: 'POST', ruta: '/sesion', cabeceras: {}, cuerpo: { nombre: 'Beto' } }, despues: (s, r) => { s.tokens.Beto = r.cuerpo.token } },
    { titulo: 'Ana crea una sala', explica: 'Devuelve el código de invitación.', peticion: { metodo: 'POST', ruta: '/salas', cabeceras: (s) => como(s, 'Ana'), cuerpo: { nombre: 'Equipo de diseño' } } },
    { titulo: 'Beto se une con la invitación', explica: 'Queda como miembro en PostgreSQL.', peticion: { metodo: 'POST', ruta: '/salas/unirse', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ invitacion: s.salas[0]?.invitacion }) } },
    { titulo: 'Ana entra a la sala', explica: 'El acuse trae quién está y los últimos mensajes.', peticion: { metodo: 'EMIT', ruta: 'sala:entrar', cabeceras: (s) => como(s, 'Ana'), cuerpo: (s) => ({ sala: s.salas[0]?.id }) } },
    { titulo: 'Beto entra a la sala', explica: 'Ana lo ve conectado aunque estén en servidores distintos.', peticion: { metodo: 'EMIT', ruta: 'sala:entrar', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ sala: s.salas[0]?.id }) } },
    { titulo: 'Beto empieza a escribir', explica: 'Evento volátil: si se pierde no pasa nada, no se guarda.', peticion: { metodo: 'EMIT', ruta: 'vivo', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ sala: s.salas[0]?.id, tipo: 'escribiendo' }) } },
    { titulo: 'Beto envía un mensaje', explica: 'Lleva un id propio: si la red falla y lo reenvía, no se duplica.', peticion: { metodo: 'EMIT', ruta: 'mensaje:enviar', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ sala: s.salas[0]?.id, id: (s.ultimoId = uuid()), texto: 'Ya subí los bocetos nuevos' }) } },
    { titulo: 'El mismo mensaje llega dos veces', explica: 'Mismo id: el servidor contesta ok y no lo repite.', peticion: { metodo: 'EMIT', ruta: 'mensaje:enviar', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ sala: s.salas[0]?.id, id: s.ultimoId, texto: 'Ya subí los bocetos nuevos' }) } },
    { titulo: 'Beto sale de la sala', explica: 'La presencia se actualiza para todos.', peticion: { metodo: 'EMIT', ruta: 'sala:salir', cabeceras: (s) => como(s, 'Beto'), cuerpo: (s) => ({ sala: s.salas[0]?.id }) } },
  ],

  endpoints: [
    { metodo: 'GET', ruta: '/salas', resumen: 'Mis salas' },
    { metodo: 'EMIT', ruta: 'mensaje:enviar', resumen: 'Enviar un mensaje como Ana', cuerpo: (s) => ({ sala: s.salas[0]?.id, id: uuid(), texto: '¿Los revisamos a las 3?' }) },
    { metodo: 'EMIT', ruta: 'mensaje:historial', resumen: 'Mensajes anteriores', cuerpo: (s) => ({ sala: s.salas[0]?.id }) },
    { metodo: 'EMIT', ruta: 'vivo', resumen: 'Mover el cursor', cuerpo: (s) => ({ sala: s.salas[0]?.id, tipo: 'cursor', datos: { x: 0.42, y: 0.31 } }) },
    { metodo: 'GET', ruta: '/salud', resumen: 'Estado del servicio', cabeceras: {} },
  ],

  atender(s, { metodo, ruta, cabeceras, cuerpo }) {
    const yo = s.personas.get(String(cabeceras.Authorization ?? '').replace(/^Bearer /, ''))
    if (metodo === 'GET' && ruta === '/salud') return ok({ estado: 'ok', conexiones: s.clientes.size })
    if (metodo === 'POST' && ruta === '/sesion') {
      const nombre = String(cuerpo?.nombre ?? '').trim()
      if (!nombre || nombre.length > 40) return no(422, 'Escribe un nombre de hasta 40 letras')
      const persona = { id: uuid(), nombre }
      const token = `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ sub: persona.id })).replace(/=+$/, '')}.firma`
      s.personas.set(token, { ...persona, servidor: s.personas.size % 2 ? 'B' : 'A' })
      return ok({ persona, token })
    }
    if (!yo) return no(401, 'Token inválido o vencido')
    const sala = s.salas.find((x) => x.id === cuerpo?.sala)
    const miembro = sala?.miembros.has(yo.id)
    if (metodo === 'GET' && ruta === '/salas') return ok(s.salas.filter((x) => x.miembros.has(yo.id)).map(({ id, nombre, invitacion }) => ({ id, nombre, invitacion })))
    if (metodo === 'POST' && ruta === '/salas') {
      const x = { id: uuid(), nombre: cuerpo?.nombre ?? 'Sala', invitacion: Math.random().toString(36).slice(2, 10), miembros: new Set([yo.id]), presentes: new Map(), mensajes: [], vivo: new Map() }
      s.salas.push(x)
      return ok({ id: x.id, nombre: x.nombre, invitacion: x.invitacion }, 201)
    }
    if (metodo === 'POST' && ruta === '/salas/unirse') {
      const x = s.salas.find((y) => y.invitacion === cuerpo?.invitacion)
      if (!x) return no(404, 'Esa invitación no existe')
      x.miembros.add(yo.id)
      return ok({ id: x.id, nombre: x.nombre })
    }
    if (metodo !== 'EMIT') return no(404, 'No existe esa ruta')
    if (!sala || !miembro) return ok({ ok: false, error: 'No perteneces a esa sala' })
    if (ruta === 'sala:entrar') {
      sala.presentes.set(yo.id, yo)
      avisar(s, sala, yo, `${yo.nombre} se conectó`)
      return ok({ ok: true, presentes: [...sala.presentes.values()].map(({ id, nombre }) => ({ id, nombre })), historial: sala.mensajes.slice(-50) })
    }
    if (ruta === 'sala:salir') {
      sala.presentes.delete(yo.id)
      sala.vivo.delete(yo.id)
      avisar(s, sala, yo, `${yo.nombre} salió`)
      return ok({ ok: true })
    }
    if (ruta === 'mensaje:enviar') {
      const texto = String(cuerpo.texto ?? '').trim()
      if (!texto || texto.length > 4000 || !cuerpo.id) return ok({ ok: false, error: 'Datos inválidos' })
      sala.vivo.delete(yo.id)
      const previo = sala.mensajes.find((m) => m.id === cuerpo.id)
      if (previo) return ok({ ok: true, mensaje: previo, repetido: true })
      const mensaje = { id: cuerpo.id, autor: { id: yo.id, nombre: yo.nombre }, texto, creado: new Date().toISOString() }
      sala.mensajes.push(mensaje)
      avisar(s, sala, yo)
      return ok({ ok: true, mensaje })
    }
    if (ruta === 'mensaje:historial') return ok({ ok: true, mensajes: sala.mensajes.slice(-50) })
    if (ruta === 'vivo') {
      sala.vivo.set(yo.id, cuerpo.tipo === 'escribiendo' ? 'está escribiendo…' : `movió el cursor`)
      avisar(s, sala, yo)
      setTimeout(() => { sala.vivo.delete(yo.id); s.alCambiar?.() }, 4000)
      return { estado: 200, cuerpo: '(evento volátil: no hay acuse)' }
    }
    return ok({ ok: false, error: 'Evento desconocido' })
  },

  visual(s) {
    const gente = [...s.personas.values()]
    if (!gente.length) return '<p class="vacio">Nadie se ha conectado. Empieza por el paso 1.</p>'
    const sala = s.salas[0]
    return gente.map((p) => {
      const dentro = sala?.presentes.has(p.id)
      const otros = sala ? [...sala.vivo].filter(([id]) => id !== p.id).map(([id, t]) => `${gente.find((g) => g.id === id)?.nombre} ${t}`) : []
      return `<div class="caja"><h3>Pantalla de ${p.nombre} <span class="etq">servidor ${p.servidor}</span></h3>
        ${dentro ? `<div class="fila"><span>En la sala</span><span>${[...sala.presentes.values()].map((x) => x.nombre).join(', ')}</span></div>
        ${sala.mensajes.slice(-4).map((m) => `<div class="fila"><span><b>${m.autor.nombre}:</b> ${m.texto}</span></div>`).join('')}
        ${otros.length ? `<p class="suave" style="margin:.4rem 0 0">${otros.join('<br>')}</p>` : ''}` : '<p class="vacio">Fuera de la sala</p>'}
        ${(p.avisos ?? []).slice(-2).map((a) => `<p class="suave mono" style="margin:.3rem 0 0">${a}</p>`).join('')}</div>`
    }).join('') + '<p class="suave" style="font-size:.82rem">Los servidores A y B se pasan los eventos por Redis Streams; la presencia vive en Redis con un script Lua para que dos pestañas de la misma persona cuenten como una.</p>'
  },
}

const como = (s, nombre) => ({ Authorization: `Bearer ${s.tokens[nombre]}` })
function avisar(s, sala, de, texto) {
  for (const p of s.personas.values()) {
    if (p.id === de.id || !sala.presentes.has(p.id) || !texto) continue
    p.avisos = [...(p.avisos ?? []), `${texto} (llegó desde el servidor ${de.servidor} vía Redis)`]
  }
}
