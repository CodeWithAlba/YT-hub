// Conector de Claude para YT Hub (MCP sobre HTTP, sin estado).
// La URL del conector lleva la clave: https://…/api/mcp?k=CLAVE
// Todo pasa por la función mcp() de Supabase, que comprueba la clave.

const SUPABASE_URL = 'https://ofliepzwibucidhsnacr.supabase.co'
const SUPABASE_KEY = 'sb_publishable_bjahKhTPvMGfCSafPjMnFQ_rW9OJ8jG'

const ESTADOS = ['idea', 'planificacion', 'grabacion', 'grabado', 'edicion', 'editado', 'listo', 'subido']
const fecha = { type: 'string', description: 'Fecha AAAA-MM-DD' }

const TOOLS = [
  {
    name: 'ver_yt_hub',
    description: 'Lee todo YT Hub de Alba: vídeos con sus pasos (y cuáles están hechos), fechas de publicación, estados, días de "hoy no", ideas y vídeos en riesgo. Llámala antes de cambiar nada.',
    inputSchema: { type: 'object', properties: {} },
    action: 'resumen',
  },
  {
    name: 'crear_video',
    description: 'Crea un vídeo o short con su checklist de pasos. tipo: grabado (ya grabado), nuevo (hay que planificar y grabar) o short. Estados (columnas del tablero): idea, planificacion, grabacion, grabado, edicion (= en la tablet, máximo uno), editado (falta miniatura/SEO), listo (listo para subir), subido. Ahora publica en miércoles salvo que ella diga otra cosa.',
    inputSchema: {
      type: 'object',
      required: ['titulo', 'tipo'],
      properties: {
        titulo: { type: 'string' },
        descripcion: { type: 'string' },
        tipo: { type: 'string', enum: ['grabado', 'nuevo', 'short'] },
        publica: fecha,
        estado: { type: 'string', enum: ESTADOS },
        notas: { type: 'string' },
        idea_id: { type: 'string', description: 'Si sale de una idea del banco' },
      },
    },
    action: 'crear_video',
  },
  {
    name: 'actualizar_video',
    description: 'Cambia título, descripción, fecha de publicación (null para quitarla), estado, notas o "lo que he aprendido" de un vídeo. Solo se cambian los campos que pases.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string' },
        titulo: { type: 'string' },
        descripcion: { type: 'string' },
        publica: { type: ['string', 'null'], description: 'AAAA-MM-DD o null' },
        estado: { type: 'string', enum: ESTADOS },
        notas: { type: 'string' },
        aprendido: { type: 'string' },
      },
    },
    action: 'actualizar_video',
  },
  {
    name: 'borrar_video',
    description: 'Borra un vídeo y sus pasos. Confirma con Alba antes.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    action: 'borrar_video',
  },
  {
    name: 'marcar_pasos',
    description: 'Marca (o desmarca con hecho=false) uno o varios pasos de la checklist por su id. Si un vídeo queda con todo hecho pasa a listo (listo para subir).',
    inputSchema: {
      type: 'object',
      required: ['ids'],
      properties: { ids: { type: 'array', items: { type: 'string' } }, hecho: { type: 'boolean', default: true } },
    },
    action: 'marcar_pasos',
  },
  {
    name: 'hoy_no',
    description: 'Registra un día en que Alba no edita (por defecto hoy), con el motivo. El plan se recoloca solo.',
    inputSchema: { type: 'object', properties: { dia: fecha, motivo: { type: 'string' }, nota: { type: 'string' } } },
    action: 'hoy_no',
  },
  {
    name: 'quitar_hoy_no',
    description: 'Quita un "hoy no" de un día.',
    inputSchema: { type: 'object', required: ['dia'], properties: { dia: fecha } },
    action: 'quitar_hoy_no',
  },
  {
    name: 'ver_canal',
    description: 'Lee la pantalla "Mi canal": secciones con el nicho, pilares, tono, esqueleto de vídeo, formatos, creadoras que inspiran a Alba (con enlaces) y pendientes del canal.',
    inputSchema: { type: 'object', properties: {} },
    action: 'canal',
  },
  {
    name: 'guardar_seccion_canal',
    description: 'Edita una sección de "Mi canal" (pasa id) o crea una nueva (sin id). contenido según formato: texto (párrafos), fichas ("Título: texto" por línea), sino ("+ " = sí, "- " = no), pasos ("Nombre: detalle" por línea), checklist, etiquetas (una por línea) o lista ("- "). Líneas con "* " salen como nota. Nada de viñetas por defecto: elige el formato que mejor se lea. Al editar, pasa el contenido completo.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, titulo: { type: 'string' }, emoji: { type: 'string' }, contenido: { type: 'string' }, formato: { type: 'string', enum: ['texto', 'fichas', 'sino', 'pasos', 'checklist', 'etiquetas', 'lista'] } } },
    action: 'guardar_seccion_canal',
  },
  {
    name: 'ver_inspiracion',
    description: 'Lee el tablero de inspiración de Alba (sección Inspiración). La categoría «Estilos de edición» guarda estilos de creadoras despiezados en pasos objetivos (planos, ritmo de corte, voz, texto, sonido, color) y para qué tipo de vídeo pegan; al hablar de un vídeo nuevo, propón el estilo que mejor encaje, por categorías, con enlaces y notas.',
    inputSchema: { type: 'object', properties: {} },
    action: 'inspiracion',
  },
  {
    name: 'guardar_inspiracion',
    description: 'Guarda una inspiración (sin id) o la edita (con id). Categorías: Creadoras, Tipos de vídeo, Edición, Ganchos y guion, Planos y estética, Música y sonido, Miniaturas y títulos. Guarda siempre el enlace si lo hay, para que pueda volver a verlo.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        categoria: { type: 'string', enum: ['Creadoras', 'Tipos de vídeo', 'Edición', 'Ganchos y guion', 'Planos y estética', 'Música y sonido', 'Miniaturas y títulos'] },
        titulo: { type: 'string' }, enlace: { type: 'string' }, nota: { type: 'string', description: 'Qué le gusta / qué quiere copiar' },
        origen: { type: 'string', enum: ['alba', 'claude', 'vidiq'], description: 'alba si te lo ha dicho ella; claude si lo propones tú; vidiq si sale de vidIQ' },
        formato: { type: 'string', enum: ['ambos', 'video', 'short'], description: 'Si la referencia es para vídeos largos, Shorts o los dos' },
        imagen: { type: 'string', description: 'URL pública de una imagen de referencia' },
      },
    },
    action: 'guardar_inspiracion',
  },
  {
    name: 'borrar_inspiracion',
    description: 'Borra una inspiración. Confirma con Alba antes.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    action: 'borrar_inspiracion',
  },
  {
    name: 'ver_estadisticas',
    description: 'Estadísticas públicas del canal guardadas cada mañana (suscriptores, visitas, vídeos con visitas/likes/comentarios) y los últimos resúmenes guardados.',
    inputSchema: { type: 'object', properties: {} },
    action: 'estadisticas',
  },
  {
    name: 'guardar_resumen_estadisticas',
    description: 'Guarda en la app (Mi canal › "Lo que dicen tus datos") un resumen corto y claro, en español, de las estadísticas privadas (p. ej. sacadas con vidIQ): qué ha ido bien, qué no y una cosa a probar. datos: los números en bruto, opcional.',
    inputSchema: { type: 'object', required: ['resumen'], properties: { resumen: { type: 'string' }, desde: fecha, hasta: fecha, datos: { type: 'object' } } },
    action: 'guardar_resumen_estadisticas',
  },
  {
    name: 'disponibilidad',
    description: 'Cambia los minutos que Alba tiene para editar en días concretos (vacaciones, días con más o menos tiempo; 0 = ese día nada). Sustituye al ritmo normal ese día. El plan se recoloca solo.',
    inputSchema: {
      type: 'object',
      required: ['dias'],
      properties: { dias: { type: 'array', items: { type: 'object', required: ['dia', 'minutos'], properties: { dia: fecha, minutos: { type: 'integer' }, nota: { type: 'string' } } } } },
    },
    action: 'disponibilidad',
  },
  {
    name: 'quitar_disponibilidad',
    description: 'Vuelve al ritmo normal en esos días.',
    inputSchema: { type: 'object', required: ['dias'], properties: { dias: { type: 'array', items: fecha } } },
    action: 'quitar_disponibilidad',
  },
  {
    name: 'crear_idea',
    description: 'Guarda una idea en el banco de ideas, estructurada, sin ejecutarla.',
    inputSchema: {
      type: 'object',
      required: ['idea'],
      properties: {
        idea: { type: 'string', description: 'Nombre corto' },
        descripcion: { type: 'string' },
        inspiracion: { type: 'string' },
        formato: { type: 'string', enum: ['Vídeo largo', 'Short', 'Serie'] },
        estacion: { type: 'string', enum: ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno'] },
        origen: { type: 'string', enum: ['alba', 'claude', 'vidiq'], description: 'De quién es la idea: alba (la ha dicho ella), claude (la propones tú) o vidiq (sale de un análisis de vidIQ). Si no lo pasas: vidiq si la inspiración menciona vidIQ, si no claude.' },
      },
    },
    action: 'crear_idea',
  },
  {
    name: 'actualizar_idea',
    description: 'Cambia los campos de una idea del banco.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string' }, idea: { type: 'string' }, descripcion: { type: 'string' }, inspiracion: { type: 'string' },
        formato: { type: 'string', enum: ['Vídeo largo', 'Short', 'Serie'] },
        estacion: { type: 'string', enum: ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno'] },
        origen: { type: 'string', enum: ['alba', 'claude', 'vidiq'] },
      },
    },
    action: 'actualizar_idea',
  },
  {
    name: 'ver_video',
    description: 'Lee la página completa de un vídeo: datos, pasos y todos sus apuntes (planes, decisiones, guion, pendientes, notas, enlaces). Úsalo antes de hablar con Alba de un vídeo concreto.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    action: 'ver_video',
  },
  {
    name: 'anotar_video',
    description: 'Guarda en la página de un vídeo lo que habláis: un plan, una decisión que ha tomado, el guion, algo pendiente, una nota o un enlace. Para editar uno que ya existe, pasa apunte_id (y el texto completo). Formato del texto: "### " subtítulo, "- " lista, "1. " numerada, "[ ] " casilla, "> " cita, tablas con "| a | b |" (la primera fila es la cabecera), **negrita**, ``` bloque. Apunta solo decisiones que ella haya tomado como decisiones; lo tuyo, como plan o propuesta.',
    inputSchema: {
      type: 'object',
      properties: {
        video_id: { type: 'string' },
        apunte_id: { type: 'string', description: 'Solo para editar un apunte existente' },
        tipo: { type: 'string', enum: ['ganchos', 'guion', 'plan', 'decision', 'pendiente', 'nota', 'enlace'], description: 'ganchos: 3-5 maneras de empezar el vídeo, una por línea como casilla «[ ] »; ella marca la elegida' },
        titulo: { type: 'string' },
        texto: { type: 'string' },
        origen: { type: 'string', enum: ['claude', 'alba', 'vidiq'] },
      },
    },
    action: 'anotar_video',
  },
  {
    name: 'borrar_apunte',
    description: 'Borra un apunte de la página de un vídeo.',
    inputSchema: { type: 'object', required: ['apunte_id'], properties: { apunte_id: { type: 'string' } } },
    action: 'borrar_apunte',
  },
  {
    name: 'ver_historias',
    description: 'Lee el diario de historias de Alba: cosas sueltas de su día a día. Úsalo para sacar ideas y ganchos que suenen a ella.',
    inputSchema: { type: 'object', properties: {} },
    action: 'historias',
  },
  {
    name: 'guardar_historia',
    description: 'Apunta en su diario algo que te cuente de su día y que tenga historia (un momento, algo que aprendió, un plan). Con sus palabras, corto.',
    inputSchema: { type: 'object', required: ['texto'], properties: { texto: { type: 'string' }, dia: fecha, origen: { type: 'string', enum: ['alba', 'claude'] } } },
    action: 'guardar_historia',
  },
  {
    name: 'ver_radar',
    description: 'Lee el radar de tendencias de las últimas semanas (lo que funciona en su nicho y en canales de su tamaño).',
    inputSchema: { type: 'object', properties: {} },
    action: 'radar',
  },
  {
    name: 'guardar_radar',
    description: 'Añade hallazgos al radar de tendencias. Cada uno: qué es, SIEMPRE con un vídeo o canal de ejemplo (enlace), su fecha, por qué funciona (con el dato) y cómo podría aportar Alba desde su nicho y su tono. Prioriza canales pequeños (menos de 10.000 suscriptores) y vídeos recientes. Úsalo tras mirar vidIQ (outliers, tendencias, canales parecidos) o lo que te cuente ella.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['titulo'],
            properties: {
              tipo: { type: 'string', enum: ['tema', 'video', 'creadora', 'formato'] },
              titulo: { type: 'string' },
              enlace: { type: 'string' },
              por_que: { type: 'string', description: 'Por qué está funcionando' },
              como_aportar: { type: 'string', description: 'Cómo lo haría Alba, en una o dos frases' },
              dato: { type: 'string', description: 'Ej.: "rindió 8 veces su media", "+40 % de búsquedas"' },
              fecha: { type: 'string', description: 'Fecha de publicación del vídeo de ejemplo (AAAA-MM-DD). Siempre que haya vídeo.' },
              canal: { type: 'string' },
              suscriptores_canal: { type: 'integer' },
              origen: { type: 'string', enum: ['claude', 'vidiq', 'alba'] },
              semana: fecha,
            },
          },
        },
      },
    },
    action: 'guardar_radar',
  },
  {
    name: 'borrar_radar',
    description: 'Borra un hallazgo del radar.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    action: 'borrar_radar',
  },
  {
    name: 'ver_comentarios',
    description: 'Últimos comentarios del canal, con si ya están vistos o contestados. Sirve para ayudarla a contestar.',
    inputSchema: { type: 'object', properties: {} },
    action: 'comentarios',
  },
  {
    name: 'borrar_idea',
    description: 'Borra una idea del banco. Confirma con Alba antes.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    action: 'borrar_idea',
  },
]

async function callSupabase(key, action, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/mcp`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: key, p_action: action, p_args: args ?? {} }),
  })
  const body = await r.json().catch(() => null)
  if (!r.ok) throw new Error(body?.message || `Error ${r.status}`)
  return body
}

async function handle(msg, key) {
  const { id, method, params } = msg
  const ok = (result) => ({ jsonrpc: '2.0', id, result })
  const fail = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } })

  if (method === 'initialize') {
    return ok({
      protocolVersion: params?.protocolVersion || '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'yt-hub', version: '1.0.0' },
      instructions: 'YT Hub es la app de Alba para su canal de YouTube. Claude organiza y ella ejecuta: mete vídeos, fechas, pasos e ideas aquí cuando ella lo cuente. Lee con ver_yt_hub antes de cambiar nada.',
    })
  }
  if (method === 'ping') return ok({})
  if (method === 'tools/list') return ok({ tools: TOOLS.map(({ action, ...t }) => t) })
  if (method === 'tools/call') {
    const tool = TOOLS.find((t) => t.name === params?.name)
    if (!tool) return fail(-32602, `Herramienta desconocida: ${params?.name}`)
    try {
      const data = await callSupabase(key, tool.action, params?.arguments)
      return ok({ content: [{ type: 'text', text: JSON.stringify(data) }] })
    } catch (e) {
      return ok({ content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true })
    }
  }
  if (id === undefined) return null // notificación
  return fail(-32601, `Método no soportado: ${method}`)
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }

async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405, headers: { ...CORS, Allow: 'POST' } })

  const key = new URL(req.url, 'https://yt-hub.local').searchParams.get('k')
  if (!key) return new Response('Falta la clave', { status: 401, headers: CORS })

  let body
  try { body = await req.json() } catch { return new Response('JSON no válido', { status: 400, headers: CORS }) }
  const msgs = Array.isArray(body) ? body : [body]
  const out = (await Promise.all(msgs.map((m) => handle(m, key)))).filter(Boolean)
  if (!out.length) return new Response(null, { status: 202, headers: CORS })
  return Response.json(Array.isArray(body) ? out : out[0], { headers: CORS })
}

// Firma web de Vercel: una función por método HTTP
export const POST = handler
export const OPTIONS = handler
export const GET = handler
