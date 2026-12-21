// Simulación de la API multiempresa: cada empresa solo ve lo suyo, el stock no baja de cero y una venta
// repetida con la misma Idempotency-Key no cobra dos veces. El servidor real usa FastAPI y PostgreSQL con RLS.
const uuid = () => crypto.randomUUID()
const token = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/[+/=]/g, '')
const no = (estado, detail) => ({ estado, cuerpo: { detail } })
const PERMISOS = { dueño: ['todo'], admin: ['productos', 'inventario', 'empleados', 'usuarios'], vendedor: ['ver productos', 'vender'], auditor: ['leer todo'] }

export default {
  nombre: 'API multiempresa (SaaS)',
  descripcion: 'Varias empresas comparten la API y la base de datos para gestionar productos, inventario y ventas; ninguna puede ver los datos de otra.',
  stack: ['Python 3.13', 'FastAPI', 'PostgreSQL 17', 'Row-Level Security', 'SQLAlchemy 2', 'Docker'],
  repo: 'https://github.com/ArchDev19/saas-multiempresa-api',
  color: '#7ccbff',
  iniciar: () => ({ empresas: new Map(), sesiones: new Map(), token: '', tokenB: '', llave: uuid() }),
  cabeceras: (s) => (s.token ? { Authorization: `Bearer ${s.token}` } : {}),

  recorrido: [
    { titulo: 'Registrar una empresa', explica: 'Crea la empresa y su dueño; devuelve los tokens de acceso.',
      peticion: { metodo: 'POST', ruta: '/acceso/registro', cabeceras: {}, cuerpo: { empresa: 'Café Montaña', slug: 'cafe-montana', nombre: 'Laura Díaz', email: 'laura@cafemontana.co', clave: 'una-clave-larga' } },
      despues: (s, r) => { s.token = r.cuerpo.access_token } },
    { titulo: 'Crear un producto', explica: 'Con 5 unidades en stock.',
      peticion: { metodo: 'POST', ruta: '/productos', cuerpo: { sku: 'CAF-500', nombre: 'Café molido 500 g', precio: 28000, stock_inicial: 5, stock_minimo: 2 } } },
    { titulo: 'Vender dos unidades', explica: 'Con Idempotency-Key: si la red falla y se repite, no se cobra dos veces.',
      peticion: { metodo: 'POST', ruta: '/ventas', cabeceras: (s) => ({ Authorization: `Bearer ${s.token}`, 'Idempotency-Key': s.llave }), cuerpo: (s) => ({ items: [{ producto_id: primerProducto(s), cantidad: 2 }] }) } },
    { titulo: 'Repetir la misma venta', explica: 'Misma llave: devuelve la venta anterior y el stock no cambia.',
      peticion: { metodo: 'POST', ruta: '/ventas', cabeceras: (s) => ({ Authorization: `Bearer ${s.token}`, 'Idempotency-Key': s.llave }), cuerpo: (s) => ({ items: [{ producto_id: primerProducto(s), cantidad: 2 }] }) } },
    { titulo: 'Vender más de lo que hay', explica: 'Quedan 3: pedir 10 se rechaza sin tocar nada.',
      peticion: { metodo: 'POST', ruta: '/ventas', cabeceras: (s) => ({ Authorization: `Bearer ${s.token}`, 'Idempotency-Key': uuid() }), cuerpo: (s) => ({ items: [{ producto_id: primerProducto(s), cantidad: 10 }] }) } },
    { titulo: 'Registrar otra empresa', explica: 'Panadería Sol, con su propio dueño.',
      peticion: { metodo: 'POST', ruta: '/acceso/registro', cabeceras: {}, cuerpo: { empresa: 'Panadería Sol', slug: 'panaderia-sol', nombre: 'Andrés Rojas', email: 'andres@panaderiasol.co', clave: 'otra-clave-larga' } },
      despues: (s, r) => { s.tokenB = r.cuerpo.access_token } },
    { titulo: 'Mirar productos desde la otra empresa', explica: 'Con el token de Panadería Sol no aparece el café: el aislamiento lo aplica PostgreSQL.',
      peticion: { metodo: 'GET', ruta: '/productos', cabeceras: (s) => ({ Authorization: `Bearer ${s.tokenB}` }) } },
    { titulo: 'Ver la auditoría', explica: 'Cada cambio queda registrado en la misma transacción, con los campos que cambiaron.',
      peticion: { metodo: 'GET', ruta: '/auditoria' } },
  ],

  endpoints: [
    { metodo: 'POST', ruta: '/acceso/entrar', resumen: 'Iniciar sesión', cabeceras: {}, cuerpo: { slug: 'cafe-montana', email: 'laura@cafemontana.co', clave: 'una-clave-larga' } },
    { metodo: 'GET', ruta: '/acceso/yo', resumen: 'Quién soy y qué puedo hacer' },
    { metodo: 'GET', ruta: '/productos', resumen: 'Listar productos' },
    { metodo: 'POST', ruta: '/productos', resumen: 'Crear producto', cuerpo: { sku: 'TE-100', nombre: 'Té verde 100 g', precio: 15000, stock_inicial: 10 } },
    { metodo: 'POST', ruta: '/inventario/movimientos', resumen: 'Entrada o salida de inventario', cuerpo: (s) => ({ producto_id: primerProducto(s), tipo: 'entrada', cantidad: 12, motivo: 'Compra al proveedor' }) },
    { metodo: 'POST', ruta: '/ventas', resumen: 'Registrar venta', cuerpo: (s) => ({ items: [{ producto_id: primerProducto(s), cantidad: 1 }] }) },
    { metodo: 'GET', ruta: '/ventas', resumen: 'Listar ventas' },
    { metodo: 'POST', ruta: '/usuarios', resumen: 'Crear usuario con rol', cuerpo: { nombre: 'Mateo', email: 'mateo@cafemontana.co', clave: 'clave-de-mateo', rol: 'vendedor' } },
    { metodo: 'GET', ruta: '/reportes/inventario', resumen: 'Stock y productos por reponer' },
    { metodo: 'GET', ruta: '/auditoria', resumen: 'Historial de cambios' },
  ],

  atender(s, { metodo, ruta, cabeceras, cuerpo }) {
    if (metodo === 'POST' && ruta === '/acceso/registro') {
      if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(cuerpo?.slug ?? '')) return no(422, 'slug: solo minúsculas, números y guiones')
      if ([...s.empresas.values()].some((e) => e.slug === cuerpo.slug)) return no(409, 'Ese identificador de empresa ya existe')
      if ((cuerpo.clave ?? '').length < 10) return no(422, 'clave: al menos 10 caracteres')
      const e = { id: uuid(), nombre: cuerpo.empresa, slug: cuerpo.slug, usuarios: [], productos: [], ventas: [], auditoria: [], llaves: new Map() }
      const u = { id: uuid(), nombre: cuerpo.nombre, email: cuerpo.email, clave: cuerpo.clave, rol: 'dueño', activo: true }
      e.usuarios.push(u)
      s.empresas.set(e.id, e)
      auditar(e, u, 'crear', 'empresa', e.id, { nombre: e.nombre })
      return { estado: 201, cuerpo: sesion(s, e, u) }
    }
    if (metodo === 'POST' && ruta === '/acceso/entrar') {
      const e = [...s.empresas.values()].find((x) => x.slug === cuerpo?.slug)
      const u = e?.usuarios.find((x) => x.email === cuerpo?.email && x.clave === cuerpo?.clave)
      if (!u) return no(401, 'Empresa, correo o clave incorrectos')
      const t = sesion(s, e, u)
      s.token = t.access_token
      return { estado: 200, cuerpo: t }
    }
    const quien = s.sesiones.get(String(cabeceras.Authorization ?? cabeceras.authorization ?? '').replace(/^Bearer /, ''))
    if (!quien) return no(401, 'Falta el token de acceso o ya venció')
    const { e, u } = quien
    const puede = (...roles) => roles.includes(u.rol) || u.rol === 'dueño'

    if (metodo === 'GET' && ruta === '/acceso/yo') return ok({ ...publico(u), empresa_id: e.id, permisos: PERMISOS[u.rol] })
    if (metodo === 'GET' && ruta === '/productos') return ok({ total: e.productos.length, items: e.productos })
    if (metodo === 'POST' && ruta === '/productos') {
      if (!puede('admin')) return no(403, 'Tu rol no puede crear productos')
      if (!cuerpo?.sku || !cuerpo?.nombre || !(cuerpo.precio >= 0)) return no(422, 'Faltan sku, nombre o precio')
      if (e.productos.some((p) => p.sku === cuerpo.sku)) return no(409, 'Ya hay un producto con ese SKU')
      const p = { id: uuid(), sku: cuerpo.sku, nombre: cuerpo.nombre, precio: String(cuerpo.precio), stock: cuerpo.stock_inicial ?? 0, stock_minimo: cuerpo.stock_minimo ?? 0, activo: true }
      e.productos.push(p)
      auditar(e, u, 'crear', 'producto', p.id, { sku: p.sku, precio: p.precio, stock: p.stock })
      return { estado: 201, cuerpo: p }
    }
    if (metodo === 'POST' && ruta === '/inventario/movimientos') {
      if (!puede('admin')) return no(403, 'Tu rol no puede mover inventario')
      const p = e.productos.find((x) => x.id === cuerpo?.producto_id)
      if (!p) return no(404, 'Producto no encontrado')
      const delta = cuerpo.tipo === 'salida' ? -cuerpo.cantidad : cuerpo.cantidad
      if (p.stock + delta < 0) return no(409, `Stock insuficiente: hay ${p.stock}`)
      p.stock += delta
      auditar(e, u, 'movimiento', 'producto', p.id, { stock: p.stock })
      return { estado: 201, cuerpo: { id: uuid(), producto_id: p.id, tipo: cuerpo.tipo, cantidad: cuerpo.cantidad, stock_resultante: p.stock } }
    }
    if (metodo === 'POST' && ruta === '/ventas') {
      const llave = cabeceras['Idempotency-Key'] ?? cabeceras['idempotency-key']
      if (llave && e.llaves.has(llave)) return ok(e.ventas.find((v) => v.id === e.llaves.get(llave)))
      const items = cuerpo?.items ?? []
      if (!items.length) return no(422, 'La venta necesita al menos un producto')
      // Se revisa todo antes de tocar nada: en el servidor, los productos se bloquean con FOR UPDATE en orden.
      for (const it of items) {
        const p = e.productos.find((x) => x.id === it.producto_id)
        if (!p) return no(404, 'Producto no encontrado')
        if (p.stock < it.cantidad) return no(409, `Stock insuficiente para ${p.nombre}: hay ${p.stock}, pediste ${it.cantidad}`)
      }
      const lineas = items.map((it) => {
        const p = e.productos.find((x) => x.id === it.producto_id)
        p.stock -= it.cantidad
        return { producto_id: p.id, nombre: p.nombre, cantidad: it.cantidad, precio_unitario: p.precio, subtotal: String(Number(p.precio) * it.cantidad) }
      })
      const v = { id: uuid(), vendedor: u.nombre, total: String(lineas.reduce((n, l) => n + Number(l.subtotal), 0)), items: lineas, creada: new Date().toISOString() }
      e.ventas.push(v)
      if (llave) e.llaves.set(llave, v.id)
      auditar(e, u, 'crear', 'venta', v.id, { total: v.total })
      return { estado: 201, cuerpo: v }
    }
    if (metodo === 'GET' && ruta === '/ventas') return ok({ total: e.ventas.length, items: e.ventas })
    if (metodo === 'POST' && ruta === '/usuarios') {
      if (!puede('admin')) return no(403, 'Tu rol no puede crear usuarios')
      if (cuerpo?.rol === 'dueño' || (cuerpo?.rol === 'admin' && u.rol !== 'dueño')) return no(403, 'Solo el dueño gestiona administradores')
      if (!PERMISOS[cuerpo?.rol]) return no(422, 'rol: vendedor, auditor o admin')
      const n = { id: uuid(), nombre: cuerpo.nombre, email: cuerpo.email, clave: cuerpo.clave, rol: cuerpo.rol, activo: true }
      e.usuarios.push(n)
      auditar(e, u, 'crear', 'usuario', n.id, { rol: n.rol })
      return { estado: 201, cuerpo: publico(n) }
    }
    if (metodo === 'GET' && ruta === '/reportes/inventario') return ok({ productos: e.productos.length, unidades: e.productos.reduce((n, p) => n + p.stock, 0), por_reponer: e.productos.filter((p) => p.stock <= p.stock_minimo).map((p) => ({ sku: p.sku, stock: p.stock, minimo: p.stock_minimo })) })
    if (metodo === 'GET' && ruta === '/auditoria') {
      if (!puede('auditor', 'admin')) return no(403, 'Tu rol no puede ver la auditoría')
      return ok({ total: e.auditoria.length, items: [...e.auditoria].reverse() })
    }
    return no(404, 'No existe esa ruta')
  },

  visual(s) {
    if (!s.empresas.size) return '<p class="vacio">Aún no hay empresas. Empieza por el paso 1.</p>'
    return [...s.empresas.values()].map((e) => `
      <div class="caja"><h3>${e.nombre} <span class="etq">empresa_id ${e.id.slice(0, 8)}</span></h3>
        ${e.productos.length ? e.productos.map((p) => `<div class="fila"><span>${p.nombre}</span><span class="mono">stock ${p.stock}</span></div>`).join('') : '<p class="vacio">Sin productos</p>'}
        <div class="fila"><span>Ventas</span><span class="mono">${e.ventas.length}</span></div>
        <div class="fila"><span>Auditoría</span><span class="mono">${e.auditoria.length} registros</span></div>
      </div>`).join('') + '<p class="suave" style="font-size:.82rem">Cada consulta corre con <span class="mono">set_config(\'app.empresa_id\', …)</span>: una política de PostgreSQL filtra las filas aunque el código olvide el WHERE.</p>'
  },
}

function sesion(s, e, u) {
  const t = { access_token: token(), refresh_token: token(), token_type: 'bearer' }
  s.sesiones.set(t.access_token, { e, u })
  return t
}
const ok = (cuerpo) => ({ estado: 200, cuerpo })
const publico = ({ clave: _c, ...u }) => u
const primerProducto = (s) => [...s.empresas.values()][0]?.productos[0]?.id ?? '(primero crea un producto)'
function auditar(e, u, accion, entidad, id, cambios) {
  e.auditoria.push({ id: e.auditoria.length + 1, usuario: u.email, accion, entidad, entidad_id: id, cambios, fecha: new Date().toISOString() })
}
