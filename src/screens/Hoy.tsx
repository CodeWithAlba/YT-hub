import { useState } from 'react'
import { Check, GearSix } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND, localDay } from '../lib/plan'
import { ENOUGH } from '../lib/flows'
import { addDays, diffDays, isoDow, nice, parse, today } from '../lib/dates'
import { SkipSheet } from '../components/SkipSheet'
import { VideoSheet } from '../components/VideoSheet'
import { VideoPill } from '../components/Bits'
import { STATUS_EMOJI, STATUS_LABEL, videoColor, type Video } from '../lib/types'

const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Hoy: la semana arriba (toca un día para ver qué toca) y, debajo, los pasos de ese día */
export function Hoy({ go }: { go: (t: string) => void }) {
  const { loaded, plan, steps, videos, skips, caps, toggleStep, undoSkip } = useStore()
  const t = today()
  const [sel, setSel] = useState(t)
  const [skipping, setSkipping] = useState(false)
  const [openVideo, setOpenVideo] = useState<Video | null>(null)
  const [weekOffset, setWeekOffset] = useState(0)
  const vid = (id: string) => videos.find((v) => v.id === id)

  const monday = addDays(t, 1 - isoDow(t) + weekOffset * 7)
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))

  const header = (
    <header className="between" style={{ alignItems: 'flex-start' }}>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">{nice(t)}</p>
        <h1 className="h1">Hoy toca</h1>
      </div>
      <button className="icon-btn" onClick={() => go('ajustes')} aria-label="Ajustes"><GearSix size={20} /></button>
    </header>
  )
  if (!loaded) return header

  const isToday = sel === t
  const slots = plan.byDay.get(sel) ?? []
  const skip = skips.find((s) => s.day === sel)
  const doneHere = isToday ? steps.filter((s) => s.done_at && localDay(s.done_at) === t) : []
  const out = videos.filter((v) => v.publish_date === sel)
  const capNote = caps.find((c) => c.day === sel)?.note
  const kind = capNote ?? (slots.length ? (DAY_KIND[isoDow(sel)] ?? 'Extra de finde (porque hace falta)') : null)
  const upcoming = videos.filter((v) => v.publish_date && v.publish_date >= t && v.status !== 'subido').sort((a, b) => (a.publish_date! < b.publish_date! ? -1 : 1))[0]

  return (
    <>
      {header}

      {plan.risky.map((v) => (
        <button key={v.id} className="card" onClick={() => setOpenVideo(v)} style={{ background: 'var(--warn-bg)', boxShadow: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', gap: 6 }}>
          <span style={{ color: 'var(--warn)', fontWeight: 700 }}>Ojo con «{v.title}»</span>
          <span className="small">Ni usando el finde da tiempo a dejarlo programado 2 días antes. Toca para ver opciones.</span>
        </button>
      ))}

      {/* Semana: selector de días */}
      <section className="card" style={{ gap: 10, padding: '14px 12px' }}>
        <div className="between" style={{ padding: '0 6px' }}>
          <button className="btn ghost sm" onClick={() => setWeekOffset(weekOffset - 1)} aria-label="Semana anterior">‹</button>
          <span className="small" style={{ fontWeight: 600 }}>{weekOffset === 0 ? 'Esta semana' : weekOffset === 1 ? 'La semana que viene' : `Semana del ${parse(monday).getDate()}`}</span>
          <button className="btn ghost sm" onClick={() => setWeekOffset(weekOffset + 1)} aria-label="Semana siguiente">›</button>
        </div>
        <div className="week">
          {week.map((d, i) => {
            const sl = plan.byDay.get(d) ?? []
            const pub = videos.find((v) => v.publish_date === d)
            const colors = [...new Set(sl.map((s) => videoColor(s.video.id)))]
            return (
              <button key={d} className={`wday ${d === t ? 'today' : ''} ${d === sel ? 'sel' : ''}`} onClick={() => setSel(d)} aria-pressed={d === sel}>
                {DOW[i]}
                <b>{parse(d).getDate()}</b>
                <span className="dots">
                  {pub && <i style={{ background: videoColor(pub.id), outline: `2px solid ${videoColor(pub.id)}55`, outlineOffset: 1 }} />}
                  {colors.slice(0, 3).map((c) => <i key={c} style={{ background: c }} />)}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Lo del día elegido */}
      <section className="card" style={{ gap: 4 }}>
        <div className="between" style={{ marginBottom: 6 }}>
          <div className="stack" style={{ gap: 2 }}>
            <h2 className="h2">{isToday ? 'Hoy' : cap(nice(sel))}</h2>
            {kind && !skip && <span className="muted small">{kind}</span>}
          </div>
          {isToday && slots.length > 0 && !skip && <button className="btn ghost sm" onClick={() => setSkipping(true)}>Hoy no</button>}
        </div>

        {out.map((v) => (
          <button key={v.id} className="check-row" onClick={() => setOpenVideo(v)} style={{ cursor: 'pointer', fontWeight: 600 }}>
            <span style={{ width: 36, textAlign: 'center' }}>📺</span>
            <span style={{ flex: 1 }}>Sale «{v.title}»</span>
          </button>
        ))}

        {skip ? (
          <div className="stack" style={{ gap: 8 }}>
            <p className="muted" style={{ margin: 0 }}>Hoy no · {skip.reason}{skip.note ? ` · ${skip.note}` : ''}. El plan ya se ha recolocado.</p>
            {isToday && <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => undoSkip(t)}>Al final sí me pongo</button>}
          </div>
        ) : slots.map(({ step, video }, i) => (
          <div key={step.id} className="check-row">
            <button className="box" onClick={() => toggleStep(step)} aria-label={`Marcar como hecho: ${step.name}`} />
            <div className="stack" style={{ gap: 5, flex: 1, minWidth: 0 }}>
              <p className="step-name">{step.name}</p>
              <span><VideoPill video={video} onClick={() => setOpenVideo(video)} /></span>
              {isToday && i === 0 && ENOUGH[step.name] && <p className="enough">Suficiente: {ENOUGH[step.name]}</p>}
            </div>
          </div>
        ))}

        {doneHere.map((s) => (
          <div key={s.id} className="check-row">
            <button className="box on" onClick={() => toggleStep(s)} aria-label={`Desmarcar: ${s.name}`}><Check size={15} weight="bold" /></button>
            <div className="stack" style={{ gap: 5, flex: 1, minWidth: 0 }}>
              <p className="step-name done" style={{ textDecoration: 'line-through', color: '#8A8A8A' }}>{s.name}</p>
              {vid(s.video_id) && <span><VideoPill video={vid(s.video_id)!} /></span>}
            </div>
          </div>
        ))}

        {!slots.length && !out.length && !skip && !doneHere.length && (
          <p className="muted" style={{ margin: '4px 0' }}>
            {videos.length === 0 ? 'Aún no hay vídeos. Cuéntaselo a Claude y lo organiza aquí.' : isToday ? 'Hoy libre 🩷' : 'Nada este día.'}
          </p>
        )}
      </section>

      {/* El próximo vídeo que sale */}
      {upcoming && (() => {
        const mine = steps.filter((s) => s.video_id === upcoming.id)
        const done = mine.filter((s) => s.done_at).length
        const days = diffDays(t, upcoming.publish_date!)
        const c = videoColor(upcoming.id)
        return (
          <button className="card" onClick={() => setOpenVideo(upcoming)} style={{ border: 'none', textAlign: 'left', cursor: 'pointer', gap: 10 }}>
            <span className="eyebrow">Lo próximo que sale · {days === 0 ? 'hoy' : days === 1 ? 'mañana' : `en ${days} días`}</span>
            <span className="h2" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><i style={{ width: 10, height: 10, borderRadius: 9, background: c, flexShrink: 0 }} />{upcoming.title}</span>
            <span className="muted small">{cap(nice(upcoming.publish_date!))} · {STATUS_EMOJI[upcoming.status]} {STATUS_LABEL[upcoming.status]} · {done}/{mine.length} pasos</span>
            <span className="bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%`, background: c }} /></span>
          </button>
        )
      })()}

      {skipping && <SkipSheet onClose={() => setSkipping(false)} />}
      {openVideo && <VideoSheet video={openVideo} onClose={() => setOpenVideo(null)} />}
    </>
  )
}
