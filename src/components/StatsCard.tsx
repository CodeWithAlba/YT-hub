import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { short } from '../lib/dates'

interface Day { day: string; subscribers: number; views: number; video_count: number }
interface Vid { yt_id: string; title: string; published_at: string; duration: string | null; thumbnail: string | null; views: number; likes: number; comments: number }
interface Insight { period_start: string | null; period_end: string | null; summary: string; created_at: string }

const GOAL = 1000
const fmt = (n: number) => n.toLocaleString('es-ES')
const seconds = (iso: string | null) => {
  const m = iso?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) : 0
}
/** YouTube cuenta los Shorts como vídeos: un Short dura como mucho 3 minutos */
const isShort = (v: { duration: string | null }) => seconds(v.duration) <= 180

/** Estadísticas: públicas cada mañana (YouTube) + resumen privado de Claude (vidIQ) */
export function StatsCard() {
  const [days, setDays] = useState<Day[] | null>(null)
  const [vids, setVids] = useState<Vid[]>([])
  const [prev, setPrev] = useState<Map<string, number>>(new Map())
  const [insight, setInsight] = useState<Insight | null>(null)

  useEffect(() => {
    (async () => {
      const { data: d } = await supabase.from('yt_channel_daily').select('day, subscribers, views, video_count').order('day', { ascending: false }).limit(60)
      const list = (d ?? []) as Day[]
      setDays(list)
      if (list.length) {
        const { data: v } = await supabase.from('yt_video_daily').select('yt_id, title, published_at, duration, thumbnail, views, likes, comments').eq('day', list[0].day)
        setVids(((v ?? []) as Vid[]).sort((a, b) => b.views - a.views))
        const old = list.find((x) => x.day <= addDaysIso(list[0].day, -7)) ?? list[list.length - 1]
        if (old && old.day !== list[0].day) {
          const { data: pv } = await supabase.from('yt_video_daily').select('yt_id, views').eq('day', old.day)
          setPrev(new Map(((pv ?? []) as { yt_id: string; views: number }[]).map((x) => [x.yt_id, x.views])))
        }
      }
      const { data: i } = await supabase.from('yt_insights').select('period_start, period_end, summary, created_at').order('created_at', { ascending: false }).limit(1)
      setInsight(((i ?? []) as Insight[])[0] ?? null)
    })()
  }, [])

  if (!days) return null
  const now = days[0]
  const weekAgo = days.find((x) => now && x.day <= addDaysIso(now.day, -7))
  const subsDelta = now && weekAgo ? now.subscribers - weekAgo.subscribers : null
  const viewsDelta = now && weekAgo ? now.views - weekAgo.views : null

  return (
    <>
      <section className="card" style={{ gap: 14 }}>
        <div className="between">
          <h2 className="h2">📊 Estadísticas</h2>
          {now && <span className="muted small">Actualizado {short(now.day)}</span>}
        </div>
        {!now ? (
          <p className="muted small" style={{ margin: 0 }}>Se actualizan solas cada mañana en cuanto esté puesta la clave de YouTube.</p>
        ) : (
          <>
            <div className="row wrap" style={{ gap: 8 }}>
              <Stat label="Suscriptores" value={fmt(now.subscribers)} delta={subsDelta} />
              <Stat label="Visitas totales" value={fmt(now.views)} delta={viewsDelta} />
              <Stat label="Vídeos" value={fmt(vids.length ? vids.filter((v) => !isShort(v)).length : now.video_count)} />
              {vids.length > 0 && <Stat label="Shorts" value={fmt(vids.filter(isShort).length)} />}
            </div>
            <div className="stack" style={{ gap: 6 }}>
              <div className="between small"><span style={{ fontWeight: 600 }}>Camino a {fmt(GOAL)}</span><span className="muted">{Math.round((now.subscribers / GOAL) * 100)} %</span></div>
              <span className="bar"><span style={{ width: `${Math.min(100, (now.subscribers / GOAL) * 100)}%` }} /></span>
            </div>
            {vids.length > 0 && (
              <div className="stack" style={{ gap: 0 }}>
                <span className="eyebrow" style={{ marginBottom: 6 }}>Tus vídeos</span>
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
          </>
        )}
      </section>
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

function Stat({ label, value, delta }: { label: string; value: string; delta?: number | null }) {
  return (
    <div className="stack" style={{ gap: 2, flex: "1 1 40%", minWidth: 0, background: 'var(--soft)', borderRadius: 16, padding: '12px 12px' }}>
      <span className="muted small">{label}</span>
      <b style={{ fontSize: 22, letterSpacing: '-.03em' }}>{value}</b>
      {delta != null && <span className="small" style={{ color: delta > 0 ? 'var(--ok)' : 'var(--muted)', fontWeight: 600 }}>{delta > 0 ? '+' : ''}{fmt(delta)} en 7 días</span>}
    </div>
  )
}

function addDaysIso(day: string, n: number) {
  const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}
