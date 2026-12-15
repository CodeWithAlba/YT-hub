// Avisos de YT Hub (Web Push).
// Lo llama Supabase (pg_cron cada 30 min y el botón de prueba) con un secreto.
// Supabase decide a quién avisar y con qué texto (función push_due) y aquí solo se cifra y se envía.
export const config = { runtime: 'edge' }

const SUPABASE_URL = 'https://ofliepzwibucidhsnacr.supabase.co'
const SUPABASE_KEY = 'sb_publishable_bjahKhTPvMGfCSafPjMnFQ_rW9OJ8jG'

const enc = new TextEncoder()
const b64u = {
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)),
  enc: (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
}
const concat = (...arrs) => {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0))
  let i = 0
  for (const a of arrs) { out.set(a, i); i += a.length }
  return out
}
const hkdf = async (salt, ikm, info, len) => {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8))
}

/** Cifra el mensaje para una suscripción (RFC 8291, aes128gcm) */
export async function encrypt(payload, p256dh, auth) {
  const ua = b64u.dec(p256dh)
  const authSecret = b64u.dec(auth)
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256))
  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), ua, asPub), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const plain = concat(enc.encode(payload), new Uint8Array([2]))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain))
  const rs = new Uint8Array([0, 0, 16, 0]) // 4096
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, cipher)
}

/** Cabecera VAPID (JWT ES256 firmado con la clave privada) */
export async function vapidAuth(endpoint, jwk, pub, subject) {
  const aud = new URL(endpoint).origin
  const header = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64u.enc(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })))
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`))
  return `vapid t=${header}.${claims}.${b64u.enc(sig)}, k=${pub}`
}

const rpc = (fn, body) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

async function handler(req) {
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405 })
  let input
  try { input = await req.json() } catch { return new Response('JSON no válido', { status: 400 }) }
  const r = await rpc('push_due', { p_secret: input.secret ?? '', p_kind: input.kind ?? 'slot', p_ref: input.ref ?? null, p_test: input.test ?? null })
  if (!r.ok) return new Response('No autorizado', { status: 403 })
  const { vapid, messages } = await r.json()
  let sent = 0
  const gone = []
  const results = [] // para diagnosticar: estado que devuelve Apple/Google por cada envío
  for (const m of messages ?? []) {
    try {
      const body = await encrypt(JSON.stringify({ title: m.title, body: m.body, url: m.url ?? '/', tag: m.tag ?? 'yt-hub' }), m.p256dh, m.auth)
      const res = await fetch(m.endpoint, {
        method: 'POST',
        headers: {
          Authorization: await vapidAuth(m.endpoint, vapid.jwk, vapid.pub, vapid.subject),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: '3600',
          Urgency: 'normal',
        },
        body,
      })
      results.push({ host: new URL(m.endpoint).host, status: res.status, text: res.ok ? '' : (await res.text()).slice(0, 200) })
      if (res.status === 404 || res.status === 410) gone.push(m.endpoint)
      else if (res.ok) sent++
    } catch (e) { results.push({ error: String(e).slice(0, 200) }) /* una suscripción rota no para las demás */ }
  }
  if (gone.length) await rpc('push_gone', { p_secret: input.secret, p_endpoints: gone })
  return Response.json({ messages: (messages ?? []).length, sent, gone: gone.length, results })
}

export const POST = handler
