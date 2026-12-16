// Monta un primer borrador de un Short con los clips, la voz y la música que Alba sube a YT Hub.
// La app sube los archivos a Supabase Storage y nos pasa enlaces firmados (de bajada y uno de subida
// para el resultado), así aquí no hace falta ninguna clave secreta. Solo acepta enlaces de nuestro Supabase
// y solo si quien llama tiene sesión iniciada en YT Hub.
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import ffmpegPath from 'ffmpeg-static'
import { renderShort } from './_render.js'

const SUPABASE_URL = 'https://ofliepzwibucidhsnacr.supabase.co'
const SUPABASE_KEY = 'sb_publishable_bjahKhTPvMGfCSafPjMnFQ_rW9OJ8jG'
const OURS = `${SUPABASE_URL}/storage/v1/`

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } })

async function download(url, file) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`No se ha podido bajar un archivo (${r.status})`)
  await writeFile(file, Buffer.from(await r.arrayBuffer()))
  return file
}

async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  // ¿Es Alba? (sesión de YT Hub)
  const auth = req.headers.get('authorization') ?? ''
  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: auth } })
  if (!who.ok) return json(401, { error: 'Inicia sesión en YT Hub' })

  let body
  try { body = await req.json() } catch { return json(400, { error: 'Petición rara' }) }
  const urls = [...(body.clips ?? []), body.voice, body.music, body.title, body.upload].filter(Boolean)
  if (!body.clips?.length || !body.upload) return json(400, { error: 'Faltan clips o el destino' })
  if (body.clips.length > 20) return json(400, { error: 'Como mucho 20 clips' })
  if (urls.some((u) => typeof u !== 'string' || !u.startsWith(OURS))) return json(400, { error: 'Enlace no permitido' })

  const dir = await mkdtemp(join(tmpdir(), 'in-'))
  const t0 = Date.now()
  try {
    const clips = []
    for (let i = 0; i < body.clips.length; i++) clips.push(await download(body.clips[i], join(dir, `clip${i}`)))
    const files = {
      clips,
      voice: body.voice ? await download(body.voice, join(dir, 'voice')) : undefined,
      music: body.music ? await download(body.music, join(dir, 'music')) : undefined,
      titlePng: body.title ? await download(body.title, join(dir, 'title.png')) : undefined,
    }
    const r = await renderShort(files, body.opts ?? {})
    try {
      const up = await fetch(body.upload, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'x-upsert': 'true' }, body: r.data })
      if (!up.ok) throw new Error(`No se ha podido guardar el vídeo (${up.status}): ${(await up.text()).slice(0, 200)}`)
    } finally { await r.cleanup() }
    return json(200, { ok: true, seconds: r.seconds, shots: r.shots, bytes: r.bytes, took: Math.round((Date.now() - t0) / 1000) })
  } catch (e) {
    return json(500, { error: String(e?.message ?? e).slice(0, 600) })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

// Comprobación: ¿está el programa de vídeo disponible?
export const GET = () => {
  const r = spawnSync(ffmpegPath, ['-version'])
  return json(r.status === 0 ? 200 : 500, { ffmpeg: (r.stdout?.toString() ?? String(r.error)).split('\n')[0] })
}
export const POST = handler
export const OPTIONS = handler
