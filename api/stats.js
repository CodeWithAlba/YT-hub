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
  // Comentarios recientes (públicos): ¿los ha contestado ya ella?
  const comments = []
  try {
    const titles = new Map(videos.map((v) => [v.id, v.title]))
    const ct = await yt('commentThreads', { part: 'snippet,replies', allThreadsRelatedToChannelId: c.id, maxResults: '50', order: 'time', textFormat: 'plainText' })
    for (const t of ct.items ?? []) {
      const top = t.snippet.topLevelComment.snippet
      if (top.authorChannelId?.value === c.id) continue // los suyos no
      const replies = t.replies?.comments ?? []
      comments.push({
        id: t.id,
        videoId: t.snippet.videoId,
        videoTitle: titles.get(t.snippet.videoId) ?? null,
        author: top.authorDisplayName,
        authorImage: top.authorProfileImageUrl,
        text: top.textDisplay,
        publishedAt: top.publishedAt,
        likes: top.likeCount ?? 0,
        replies: t.snippet.totalReplyCount ?? 0,
        answered: replies.some((r) => r.snippet.authorChannelId?.value === c.id),
      })
    }
  } catch { /* si fallan los comentarios, las estadísticas siguen */ }

  return {
    comments,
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
    const { channel, videos, comments } = await collect()
    // Creadoras de Inspiración sin enlace: buscar su canal (una vez)
    const creators = []
    try {
      const pr = await fetch(`${SUPABASE_URL}/rest/v1/rpc/stats_pending_creators`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_secret: body.secret }),
      })
      const pending = pr.ok ? await pr.json() : []
      for (const p of (pending ?? []).slice(0, 10)) {
        const q = p.title.replace(/·.*$/, '').replace(/\(.*\)/, '').trim()
        const s = await yt('search', { part: 'snippet', type: 'channel', q, maxResults: '1' })
        const id = s.items?.[0]?.snippet?.channelId
        if (id) creators.push({ id: p.id, url: `https://www.youtube.com/channel/${id}`, found: s.items[0].snippet.channelTitle })
      }
    } catch { /* no pasa nada */ }
    // Radar: fecha de cada vídeo, su canal y cuántos suscriptores tiene
    let radar = []
    try {
      const pr = await fetch(`${SUPABASE_URL}/rest/v1/rpc/stats_pending_radar`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_secret: body.secret }),
      })
      const pending = pr.ok ? await pr.json() : []
      const vidOf = (u) => u.match(/youtu\.be\/([\w-]{11})/)?.[1] ?? u.match(/[?&]v=([\w-]{11})/)?.[1] ?? u.match(/shorts\/([\w-]{11})/)?.[1]
      const chOf = (u) => u.match(/channel\/(UC[\w-]{22})/)?.[1]
      const vids = [...new Set((pending ?? []).map((p) => vidOf(p.url)).filter(Boolean))]
      const vmap = new Map()
      if (vids.length) {
        const vr = await yt('videos', { part: 'snippet,statistics', id: vids.slice(0, 50).join(',') })
        for (const v of vr.items ?? []) vmap.set(v.id, v)
      }
      const chans = [...new Set([...(pending ?? []).map((p) => chOf(p.url)), ...[...vmap.values()].map((v) => v.snippet.channelId)].filter(Boolean))]
      const cmap = new Map()
      if (chans.length) {
        const cr = await yt('channels', { part: 'snippet,statistics', id: chans.slice(0, 50).join(',') })
        for (const ch of cr.items ?? []) cmap.set(ch.id, ch)
      }
      for (const p of pending ?? []) {
        const v = vmap.get(vidOf(p.url))
        const ch = cmap.get(v?.snippet.channelId ?? chOf(p.url))
        if (!v && !ch) continue
        radar.push({
          id: p.id,
          date: v ? v.snippet.publishedAt.slice(0, 10) : null,
          views: v ? Number(v.statistics.viewCount ?? 0) : null,
          channel: ch?.snippet.title ?? v?.snippet.channelTitle ?? null,
          subs: ch && !ch.statistics.hiddenSubscriberCount ? Number(ch.statistics.subscriberCount ?? 0) : null,
        })
      }
      if (radar.length) await fetch(`${SUPABASE_URL}/rest/v1/rpc/stats_radar_ingest`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_secret: body.secret, p_items: radar }),
      })
    } catch { radar = [] }
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/stats_ingest`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: body.secret, p_channel: channel, p_videos: videos, p_comments: comments, p_creators: creators }),
    })
    const out = await r.json().catch(() => null)
    return Response.json({ ok: r.ok, supabase: out, subscribers: channel.subscribers, videos: videos.length, comments: comments.length, creators, radar: radar.length }, { status: r.ok ? 200 : 500 })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export const POST = handler
