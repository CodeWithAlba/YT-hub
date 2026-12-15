import { useState } from 'react'
import { useStore } from '../lib/store'
import { DAY_KIND } from '../lib/plan'
import { addDays, dayName, isoDow, parse, short, today } from '../lib/dates'
import { VideoSheet } from '../components/VideoSheet'
import type { Video } from '../lib/types'

/** Las próximas 4 semanas: qué paso cae cada día y qué sale cada domingo */
export function Calendario() {
  const { plan, videos, skips } = useStore()
  const [open, setOpen] = useState<Video | null>(null)
  const t = today()
  const days = Array.from({ length: 28 }, (_, i) => addDays(t, i))
  const weeks: string[][] = []
  for (const d of days) { if (!weeks.length || isoDow(d) === 1) weeks.push([]); weeks[weeks.length - 1].push(d) }

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Próximas 4 semanas</p>
        <h1 className="h1">Calendario</h1>
      </header>
      {weeks.map((w) => (
        <section key={w[0]} className="card" style={{ gap: 0 }}>
          <p className="eyebrow" style={{ marginBottom: 4 }}>Semana del {short(w[0])}</p>
          {w.map((d) => {
            const slots = plan.byDay.get(d) ?? []
            const out = videos.filter((v) => v.publish_date === d)
            const deadline = videos.filter((v) => v.publish_date && addDays(v.publish_date, -2) === d && (v.status === 'en_curso' || v.status === 'tablet'))
            const skip = skips.find((s) => s.day === d)
            if (!slots.length && !out.length && !skip && !deadline.length) return null
            return (
              <div key={d} className={`day ${d === t ? 'today' : ''}`}>
                <div className="date"><span className="muted small">{dayName(d).slice(0, 3)}</span><b>{parse(d).getDate()}</b></div>
                <div className="stack" style={{ gap: 6, flex: 1, minWidth: 0 }}>
                  {slots.length > 0 && <span className="muted small">{DAY_KIND[isoDow(d)] ?? 'Extra de finde (solo porque hace falta)'}</span>}
                  {skip && <span className="pill">Hoy no · {skip.reason}</span>}
                  {slots.map(({ step, video }) => (
                    <button key={step.id} onClick={() => setOpen(video)} className="row" style={{ border: 'none', background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontSize: 15 }}>
                      <span className="pill accent">{step.size === 'tarde' ? 'Tarde' : 'Ratito'}</span>
                      <span style={{ minWidth: 0 }}>{step.name} <span className="muted">· {video.title}</span></span>
                    </button>
                  ))}
                  {deadline.map((v) => <span key={v.id} className="small">{isoDow(d) === 5 ? '☕' : '⏰'} Dejar programado «{v.title}»</span>)}
                  {out.map((v) => (
                    <button key={v.id} onClick={() => setOpen(v)} className="pill ok wrap-pill" style={{ border: 'none', cursor: 'pointer' }}>📺 Sale «{v.title}»</button>
                  ))}
                </div>
              </div>
            )
          })}
        </section>
      ))}
      {open && <VideoSheet video={open} onClose={() => setOpen(null)} />}
    </>
  )
}
