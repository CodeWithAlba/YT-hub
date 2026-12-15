// Estadísticas públicas del canal (YouTube Data API v3, gratis).
// Lo llama Supabase una vez al día (pg_cron → stats_call) con el secreto de los avisos.
// Necesita la variable de entorno YOUTUBE_API_KEY en Vercel.

const SUPABASE_URL = 'https://ofliepzwibucidhsnacr.supabase.co'
const SUPABASE_KEY = 'sb_publishable_bjahKhTPvMGfCSafPjMnFQ_rW9OJ8jG'
const HANDLE = '@albaruii'
const YT = 'https://www.googleapis.com/youtube/v3'

async function yt(path, params) {
  const url = new URL(`${YT}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  url.searchParams.set('key', process.env.YOUTUBE_API_KEY)
  const r = await fetch(url)
  const body = await r.json()
  if (!r.ok) throw new Error(body?.error?.message || `YouTube ${r.status}`)
  return body
}

async function collect() {
  const ch = await yt('channels', { part: 'statistics,contentDetails', forHandle: HANDLE })
  const c = ch.items?.[0]
  if (!c) throw new Error(`No encuentro el canal ${HANDLE}`)
  const uploads = c.contentDetails.relatedPlaylists.uploads

  // Todos los vídeos subidos (de 50 en 50)
  const ids = []
  let pageToken = ''
  do {
    const pl = await yt('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
    for (const it of pl.items ?? []) ids.push(it.contentDetails.videoId)
    pageToken = pl.nextPageToken ?? ''
  } while (pageToken && ids.length < 500)

  const videos = []
  for (let i = 0; i < ids.length; i += 50) {
    const vs = await yt('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') })
    for (const v of vs.items ?? []) {
      videos.push({
        id: v.id,
        title: v.snippet.title,
        publishedAt: v.snippet.publishedAt,
        duration: v.contentDetails.duration,
        thumbnail: v.snippet.thumbnails?.medium?.url ?? v.snippet.thumbnails?.default?.url ?? null,
        views: Number(v.statistics.viewCount ?? 0),
        likes: Number(v.statistics.likeCount ?? 0),
        comments: Number(v.statistics.commentCount ?? 0),
      })
    }
  }
  return {
    channel: { subscribers: Number(c.statistics.subscriberCount ?? 0), views: Number(c.statistics.viewCount ?? 0), videos: Number(c.statistics.videoCount ?? 0) },
    videos,
  }
}

async function handler(req) {
  let body = {}
  try { body = await req.json() } catch { /* vacío */ }
  if (!body.secret) return new Response('No autorizado', { status: 401 })
  if (!process.env.YOUTUBE_API_KEY) return Response.json({ error: 'Falta YOUTUBE_API_KEY en Vercel' }, { status: 500 })
  try {
    const { channel, videos } = await collect()
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/stats_ingest`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: body.secret, p_channel: channel, p_videos: videos }),
    })
    const out = await r.json().catch(() => null)
    return Response.json({ ok: r.ok, supabase: out, subscribers: channel.subscribers, videos: videos.length }, { status: r.ok ? 200 : 500 })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export const POST = handler
