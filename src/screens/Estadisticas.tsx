import { useEffect, useState } from 'react'
import { ArrowSquareOut, Check } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { short } from '../lib/dates'
import { GOAL, addDaysIso, fmt, isNew, replyUrl, subsSince, useChannel, type Comment } from '../lib/channel'

interface Vid { yt_id: string; title: string; published_at: string; duration: string | null; thumbnail: string | null; views: number; likes: number; comments: number }
interface Insight { period_start: string | null; period_end: string | null; summary: string; created_at: string }

const seconds = (iso: string | null) => {
  const m = iso?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) : 0
}
/** YouTube cuenta los Shorts como vídeos: un Short dura como mucho 3 minutos */
const isShort = (v: { duration: string | null }) => seconds(v.duration) <= 180
const ago = (iso: string) => {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3600000)
  if (h < 1) return 'ahora'
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} días`
}

/** Estadísticas: suscriptores, comentarios para contestar y cómo va cada vídeo */
export function Estadisticas() {
  const { days, comments, markSeen, setAnswered } = useChannel()
  const [vids, setVids] = useState<Vid[]>([])
  const [prev, setPrev] = useState<Map<string, number>>(new Map())
  const [insight, setInsight] = useState<Insight | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [more, setMore] = useState(false)

  useEffect(() => {
    if (!days?.length) return
    (async () => {
      const { data: v } = await supabase.from('yt_video_daily').select('yt_id, title, published_at, duration, thumbnail, views, likes, comments').eq('day', days[0].day)
      setVids(((v ?? []) as Vid[]).sort((a, b) => b.views - a.views))
      const old = days.find((x) => x.day <= addDaysIso(days[0].day, -7)) ?? days[days.length - 1]
      if (old && old.day !== days[0].day) {
        const { data: pv } = await supabase.from('yt_video_daily').select('yt_id, views').eq('day', old.day)
        setPrev(new Map(((pv ?? []) as { yt_id: string; views: number }[]).map((x) => [x.yt_id, x.views])))
      }
    })()
  }, [days])
  useEffect(() => {
    supabase.from('yt_insights').select('period_start, period_end, summary, created_at').order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => setInsight(((data ?? []) as Insight[])[0] ?? null))
  }, [])

  if (!days) return null
  const now = days[0]
  const pct = now ? Math.min(100, (now.subscribers / GOAL) * 100) : 0
  const d1 = subsSince(days, 1)
  const d7 = subsSince(days, 7)
  const d30 = subsSince(days, 30)
  const weekAgo = now && days.find((x) => x.day <= addDaysIso(now.day, -7))
  const fresh = comments.filter(isNew)
  const pending = comments.filter((c) => !c.answered)
  const base = showAll ? comments : pending
  const list = more ? base : base.slice(0, 2)

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">@albaruii{now ? ` · actualizado ${short(now.day)}` : ''}</p>
        <h1 className="h1">Estadísticas</h1>
      </header>

      {!now ? (
        <p className="note">Aún no hay datos: se actualizan solos cada 3 horas.</p>
      ) : (
        <section className="card hero-stats">
          <span className="muted small" style={{ fontWeight: 600 }}>Suscriptores</span>
          <div className="row" style={{ alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <b className="big-num">{fmt(now.subscribers)}</b>
            {d1 != null && d1 !== 0 && <span className={`pill ${d1 > 0 ? 'ok' : ''}`}>{d1 > 0 ? '+' : ''}{d1} desde ayer</span>}
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <span className="bar thick"><span style={{ width: `${pct}%` }} /></span>
            <div className="between small">
              <b>{pct < 10 ? pct.toFixed(1).replace('.', ',') : Math.round(pct)} % del camino a {fmt(GOAL)}</b>
              <span className="muted">faltan {fmt(Math.max(0, GOAL - now.subscribers))}</span>
            </div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <Mini label="Esta semana" value={d7 == null ? '—' : `${d7 > 0 ? '+' : ''}${d7}`} />
            <Mini label="Este mes" value={d30 == null ? '—' : `${d30 > 0 ? '+' : ''}${d30}`} />
          </div>
        </section>
      )}

      <section className="card" style={{ gap: 4 }}>
        <div className="between" style={{ marginBottom: 6 }}>
          <h2 className="h2">💬 Comentarios {fresh.length > 0 && <span className="pill accent" style={{ marginLeft: 4 }}>{fresh.length} {fresh.length === 1 ? 'nuevo' : 'nuevos'}</span>}</h2>
          {fresh.length > 0 && <button className="btn ghost sm" onClick={() => markSeen(fresh.map((c) => c.id))}>Marcar vistos</button>}
        </div>
        {!comments.length && <p className="muted small" style={{ margin: 0 }}>No hay comentarios de los últimos 3 meses. Cuando te escriban, saldrán aquí.</p>}
        {comments.length > 0 && !list.length && <p className="muted small" style={{ margin: 0 }}>Todo contestado 🩷</p>}
        {list.map((c) => <CommentRow key={c.id} c={c} onSeen={() => markSeen([c.id])} onAnswered={(v) => setAnswered(c.id, v)} />)}
        <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
          {base.length > 2 && <button className="btn secondary sm" onClick={() => setMore((m) => !m)}>{more ? 'Ver menos' : `Ver más (${base.length - 2})`}</button>}
          {comments.length > pending.length && <button className="btn ghost sm" onClick={() => setShowAll((s) => !s)}>{showAll ? 'Solo los pendientes' : 'Incluir contestados'}</button>}
        </div>
      </section>

      {now && (
        <section className="card" style={{ gap: 12 }}>
          <h2 className="h2">📈 El canal</h2>
          <div className="row wrap" style={{ gap: 8 }}>
            <Mini label="Visitas totales" value={fmt(now.views)} sub={weekAgo ? `+${fmt(now.views - weekAgo.views)} en 7 días` : undefined} />
            <Mini label="Vídeos" value={fmt(vids.length ? vids.filter((v) => !isShort(v)).length : now.video_count)} />
            {vids.length > 0 && <Mini label="Shorts" value={fmt(vids.filter(isShort).length)} />}
          </div>
          {vids.length > 0 && (
            <div className="stack" style={{ gap: 0 }}>
              <span className="eyebrow" style={{ margin: '4px 0 6px' }}>Tus vídeos, de más a menos vistos</span>
              {vids.map((v) => {
                const p = prev.get(v.yt_id)
                return (
                  <a key={v.yt_id} href={`https://youtu.be/${v.yt_id}`} target="_blank" rel="noreferrer" className="check-row" style={{ textDecoration: 'none', color: 'inherit', gap: 12, padding: '10px 0' }}>
                    {v.thumbnail && <img src={v.thumbnail} alt="" width={72} height={40} style={{ borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />}
                    <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isShort(v) ? '📱 ' : ''}{v.title}</span>
                      <span className="muted small">{fmt(v.views)} visitas{p !== undefined && v.views > p ? ` (+${fmt(v.views - p)} esta semana)` : ''} · {fmt(v.likes)} ♥ · {fmt(v.comments)} 💬</span>
                    </span>
                  </a>
                )
              })}
            </div>
          )}
        </section>
      )}

      {insight && (
        <section className="card" style={{ gap: 8 }}>
          <div className="between">
            <h2 className="h2">✨ Lo que dicen tus datos</h2>
            <span className="muted small">{insight.period_end ? `hasta ${short(insight.period_end)}` : short(insight.created_at.slice(0, 10))}</span>
          </div>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, color: 'var(--ink-2)', whiteSpace: 'pre-line' }}>{insight.summary}</p>
        </section>
      )}
    </>
  )
}

function CommentRow({ c, onSeen, onAnswered }: { c: Comment; onSeen: () => void; onAnswered: (v: boolean) => void }) {
  return (
    <div className="comment">
      {c.author_image ? <img src={c.author_image} alt="" className="avatar" /> : <span className="avatar" />}
      <div className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
        <span className="small"><b>{c.author ?? 'Alguien'}</b> <span className="muted">· {ago(c.published_at)}{isNew(c) ? ' · nuevo' : ''}</span></span>
        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.45, overflowWrap: 'anywhere' }}>{c.body}</p>
        {c.video_title && <span className="muted small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>en «{c.video_title}»</span>}
        <div className="row wrap" style={{ gap: 6, marginTop: 2 }}>
          <a className="btn secondary sm" href={replyUrl(c)} target="_blank" rel="noreferrer" onClick={onSeen}><ArrowSquareOut size={15} /> Contestar en YouTube</a>
          <button className={`btn sm ${c.answered ? 'secondary' : 'ghost'}`} onClick={() => onAnswered(!c.answered)}>
            {c.answered ? <><Check size={15} weight="bold" /> Contestado</> : 'Ya lo he contestado'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stack" style={{ gap: 2, flex: '1 1 30%', minWidth: 0, background: 'var(--soft)', borderRadius: 16, padding: '12px' }}>
      <span className="muted small">{label}</span>
      <b style={{ fontSize: 20, letterSpacing: '-.03em' }}>{value}</b>
      {sub && <span className="small" style={{ color: 'var(--ok)', fontWeight: 600 }}>{sub}</span>}
    </div>
  )
}
