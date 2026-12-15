import { useState } from 'react'
import { Check, GearSix } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND, localDay, nextUp } from '../lib/plan'
import { ENOUGH } from '../lib/flows'
import { addDays, diffDays, isoDow, nice, parse, today } from '../lib/dates'
import { SkipSheet } from '../components/SkipSheet'
import { VideoSheet } from '../components/VideoSheet'
import { VideoPill } from '../components/Bits'
import { STATUS_EMOJI, STATUS_LABEL, videoColor, type Video } from '../lib/types'

const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export function Hoy({ go }: { go: (t: string) => void }) {
  const { loaded, plan, steps, videos, skips, toggleStep, undoSkip } = useStore()
  const [skipping, setSkipping] = useState(false)
  const [openVideo, setOpenVideo] = useState<Video | null>(null)
  const t = today()
  const vid = (id: string) => videos.find((v) => v.id === id)!

  if (!loaded) return <Header t={t} go={go} sub="" />

  const slots = plan.byDay.get(t) ?? []
  const skip = skips.find((s) => s.day === t)
  const doneToday = steps.filter((s) => s.done_at && localDay(s.done_at) === t)
  const next = nextUp(plan, addDays(t, 1))
  const kind = slots.length ? (DAY_KIND[isoDow(t)] ?? 'Extra de finde') : null
  // Próximo vídeo que sale
  const upcoming = videos.filter((v) => v.publish_date && v.publish_date >= t && v.status !== 'subido').sort((a, b) => (a.publish_date! < b.publish_date! ? -1 : 1))[0]
  // Semana actual (lunes a domingo)
  const monday = addDays(t, 1 - isoDow(t))
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))

  return (
    <>
      <Header t={t} go={go} sub={skip ? '' : kind ?? ''} />

      {plan.risky.map((v) => (
        <button key={v.id} className="card" onClick={() => setOpenVideo(v)} style={{ background: 'var(--warn-bg)', boxShadow: 'none', border: 'none', textAlign: 'left', cursor: 'pointer' }}>
          <span style={{ color: 'var(--warn)', fontWeight: 700 }}>Ojo con «{v.title}»</span>
          <span className="small">Ni usando el finde da tiempo a dejarlo programado 2 días antes. Toca para ver opciones.</span>
        </button>
      ))}

      {skip ? (
        <section className="card">
          <h2 className="h2">Hoy no 🩷</h2>
          <p className="muted" style={{ margin: 0 }}>Motivo: {skip.reason}{skip.note ? ` · ${skip.note}` : ''}. El plan ya se ha recolocado.</p>
          <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => undoSkip(t)}>Al final sí me pongo</button>
        </section>
      ) : slots.length > 0 ? (
        <>
          <section className="card accent">
            <div className="today-step">
              <button className="big-check" onClick={() => toggleStep(slots[0].step)} aria-label={`Marcar ${slots[0].step.name} como hecho`}>
                <Check size={30} weight="bold" />
              </button>
              <div className="stack" style={{ gap: 8, minWidth: 0 }}>
                <p className="step-name">{slots[0].step.name}</p>
                <div><VideoPill video={slots[0].video} onClick={() => setOpenVideo(slots[0].video)} /></div>
              </div>
            </div>
            {ENOUGH[slots[0].step.name] && <p className="enough" style={{ margin: 0 }}>Suficiente: {ENOUGH[slots[0].step.name]}</p>}
          </section>
          {slots.length > 1 && (
            <section className="card" style={{ gap: 4 }}>
              <h3 className="h3">Después, si te queda energía</h3>
              {slots.slice(1).map(({ step, video }) => (
                <div key={step.id} className="check-row" style={{ cursor: 'default' }}>
                  <button className="box" onClick={() => toggleStep(step)} aria-label={`Marcar ${step.name}`} style={{ background: 'none', cursor: 'pointer' }} />
                  <span className="stack" style={{ gap: 6, flex: 1, minWidth: 0 }}>
                    <span>{step.name}</span>
                    <span><VideoPill video={video} onClick={() => setOpenVideo(video)} /></span>
                  </span>
                </div>
              ))}
            </section>
          )}
          <button className="btn ghost" onClick={() => setSkipping(true)}>Hoy no</button>
        </>
      ) : (
        <section className="card accent">
          <h2 className="h2">{doneToday.length ? '¡Hecho por hoy! ✨' : 'Hoy libre 🩷'}</h2>
          {next ? (
            <div className="stack" style={{ gap: 8 }}>
              <span className="muted small">Próxima sesión · {nice(next.day)}</span>
              <b style={{ fontSize: 17 }}>{next.step.name}</b>
              <div><VideoPill video={next.video} onClick={() => setOpenVideo(next.video)} /></div>
            </div>
          ) : videos.length === 0 ? (
            <p style={{ margin: 0 }}>Aún no hay vídeos. Mándale un audio a Claude con lo que tienes grabado y lo organiza aquí.</p>
          ) : (
            <p style={{ margin: 0 }}>No hay nada planificado. Ponle fecha de publicación a algún vídeo del Tablero.</p>
          )}
        </section>
      )}

      {/* La semana de un vistazo */}
      <section className="card" style={{ gap: 10 }}>
        <div className="between"><h3 className="h3">Esta semana</h3><button className="btn ghost sm" onClick={() => go('calendario')}>Calendario ›</button></div>
        <div className="week">
          {week.map((d, i) => {
            const sl = plan.byDay.get(d) ?? []
            const pub = videos.find((v) => v.publish_date === d)
            const colors = [...new Set(sl.map((s) => videoColor(s.video.id)))]
            return (
              <button key={d} className={`wday ${d === t ? 'today' : ''}`} onClick={() => go(`calendario/${d}`)}>
                {DOW[i]}
                <b style={pub ? { background: 'var(--ok)', color: '#fff' } : sl.length ? { boxShadow: 'inset 0 0 0 2px var(--accent)' } : undefined}>{parse(d).getDate()}</b>
                <span className="row" style={{ gap: 2, height: 5 }}>{colors.slice(0, 3).map((c) => <i key={c} style={{ width: 5, height: 5, borderRadius: 9, background: c }} />)}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* El próximo vídeo que sale */}
      {upcoming && (() => {
        const mine = steps.filter((s) => s.video_id === upcoming.id)
        const done = mine.filter((s) => s.done_at).length
        const days = diffDays(t, upcoming.publish_date!)
        return (
          <button className="card" onClick={() => setOpenVideo(upcoming)} style={{ border: 'none', textAlign: 'left', cursor: 'pointer' }}>
            <span className="eyebrow">Lo próximo que sale · {days === 0 ? 'hoy' : days === 1 ? 'mañana' : `en ${days} días`}</span>
            <span className="h2">{upcoming.title}</span>
            <span className="muted small">{nice(upcoming.publish_date!)} · {STATUS_EMOJI[upcoming.status]} {STATUS_LABEL[upcoming.status]} · {done}/{mine.length} pasos</span>
            <span className="bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} /></span>
          </button>
        )
      })()}

      {doneToday.length > 0 && (
        <section className="card" style={{ gap: 4 }}>
          <h3 className="h3">Hecho hoy</h3>
          {doneToday.map((s) => (
            <button key={s.id} className="check-row" onClick={() => toggleStep(s)} aria-label={`Desmarcar ${s.name}`}>
              <span className="box on"><Check size={16} weight="bold" /></span>
              <span className="done" style={{ flex: 1 }}>{s.name}</span>
              <span className="muted small">{vid(s.video_id)?.title}</span>
            </button>
          ))}
          <span className="muted small">Toca uno para desmarcarlo.</span>
        </section>
      )}

      {skipping && <SkipSheet onClose={() => setSkipping(false)} />}
      {openVideo && <VideoSheet video={openVideo} onClose={() => setOpenVideo(null)} />}
    </>
  )
}

function Header({ t, go, sub }: { t: string; go: (x: string) => void; sub: string }) {
  return (
    <header className="between" style={{ alignItems: 'flex-start' }}>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">{nice(t)}{sub ? ` · ${sub}` : ''}</p>
        <h1 className="h1">Hoy toca</h1>
      </div>
      <button className="icon-btn" onClick={() => go('ajustes')} aria-label="Ajustes"><GearSix size={20} /></button>
    </header>
  )
}
