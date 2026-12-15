import { useState } from 'react'
import { Check, GearSix } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND, localDay, nextUp } from '../lib/plan'
import { ENOUGH } from '../lib/flows'
import { addDays, isoDow, nice, today } from '../lib/dates'
import { SkipSheet } from '../components/SkipSheet'
import { VideoSheet } from '../components/VideoSheet'
import type { Video } from '../lib/types'

export function Hoy({ go }: { go: (t: string) => void }) {
  const { plan, steps, videos, skips, toggleStep, undoSkip } = useStore()
  const [skipping, setSkipping] = useState(false)
  const [openVideo, setOpenVideo] = useState<Video | null>(null)
  const t = today()
  const slots = plan.byDay.get(t) ?? []
  const skip = skips.find((s) => s.day === t)
  const doneToday = steps.filter((s) => s.done_at && localDay(s.done_at) === t)
  const next = nextUp(plan, addDays(t, 1))
  const kind = DAY_KIND[isoDow(t)]
  const vid = (id: string) => videos.find((v) => v.id === id)!

  return (
    <>
      <header className="between" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 6 }}>
          <p className="eyebrow">{nice(t)}{!skip && slots.length ? ` · ${kind ?? 'Extra de finde'}` : kind && !skip ? ` · ${kind}` : ''}</p>
          <h1 className="h1">Hoy toca</h1>
        </div>
        <button className="icon-btn" onClick={() => go('ajustes')} aria-label="Ajustes"><GearSix size={20} /></button>
      </header>

      {plan.risky.map((v) => (
        <button key={v.id} className="card" onClick={() => setOpenVideo(v)} style={{ background: 'var(--warn-bg)', boxShadow: 'none', border: 'none', textAlign: 'left', cursor: 'pointer' }}>
          <span style={{ color: 'var(--warn)', fontWeight: 700 }}>Ojo con «{v.title}»</span>
          <span className="small">Con tu ritmo no da tiempo a dejarlo programado 2 días antes de que salga. Toca para apretar o tirar del plan B.</span>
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
          {(() => {
            const { step } = slots[0]
            return (
              <section className="card accent">
                <div className="today-step">
                  <button className="big-check" onClick={() => toggleStep(step)} aria-label={`Marcar ${step.name} como hecho`}>
                    <Check size={30} weight="bold" />
                  </button>
                  <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                    <p className="step-name">{step.name}</p>
                    <button className="muted" onClick={() => setOpenVideo(vid(step.video_id))} style={{ border: 'none', background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontSize: 15 }}>
                      {vid(step.video_id).title} ›
                    </button>
                  </div>
                </div>
                <div className="row wrap">
                  <span className="pill accent">{step.size === 'tarde' ? 'Necesita una tarde' : 'Cabe en un ratito'}</span>
                </div>
                {ENOUGH[step.name] && <p className="enough" style={{ margin: 0 }}>Suficiente: {ENOUGH[step.name]}</p>}
              </section>
            )
          })()}
          {slots.length > 1 && (
            <section className="card" style={{ gap: 4 }}>
              <h3 className="h3">Después, si te queda energía</h3>
              {slots.slice(1).map(({ step }) => (
                <button key={step.id} className="check-row" onClick={() => toggleStep(step)}>
                  <span className="box" />
                  <span style={{ flex: 1, minWidth: 0 }}>{step.name} <span className="muted">· {vid(step.video_id).title}</span></span>
                  <span className="pill">{step.size === 'tarde' ? 'Tarde' : 'Ratito'}</span>
                </button>
              ))}
            </section>
          )}
          <button className="btn ghost" onClick={() => setSkipping(true)}>Hoy no</button>
        </>
      ) : (
        <section className="card accent">
          <h2 className="h2">{doneToday.length ? '¡Hecho por hoy! ✨' : 'Hoy descansas 🩷'}</h2>
          {next ? (
            <>
              <p style={{ margin: 0 }}>Próxima sesión: <b>{nice(next.day)}</b> · {next.step.name} de «{next.video.title}».</p>
              <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => toggleStep(next.step)}>Me apetece adelantarlo ✓</button>
            </>
          ) : videos.length === 0 ? (
            <p style={{ margin: 0 }}>Aún no hay vídeos. Mándale un audio a Claude con lo que tienes grabado y lo organiza aquí, o créalo en Tablero.</p>
          ) : (
            <p style={{ margin: 0 }}>No hay nada planificado. Ponle fecha de publicación a algún vídeo del Tablero.</p>
          )}
        </section>
      )}

      {doneToday.length > 0 && (
        <section className="card">
          <h3 className="h3">Hecho hoy</h3>
          {doneToday.map((s) => (
            <div key={s.id} className="row small"><span className="pill ok">✓</span>{s.name} · <span className="muted">{vid(s.video_id)?.title}</span></div>
          ))}
        </section>
      )}

      {skipping && <SkipSheet onClose={() => setSkipping(false)} />}
      {openVideo && <VideoSheet video={openVideo} onClose={() => setOpenVideo(null)} />}
    </>
  )
}
