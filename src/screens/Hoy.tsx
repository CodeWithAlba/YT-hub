import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CLAUDE_URL } from '../lib/claude'
import { isNew, subsSince, useChannel } from '../lib/channel'
import { Check, GearSix, Microphone } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND, localDay } from '../lib/plan'
import { ENOUGH } from '../lib/flows'
import { isoDow, nice, today } from '../lib/dates'
import { SkipSheet } from '../components/SkipSheet'
import { VideoSheet } from '../components/VideoSheet'
import { VideoPill } from '../components/Bits'
import { STATUS_EMOJI, STATUS_LABEL, videoColor, type Video } from '../lib/types'
import { openVideo } from '../lib/nav'


/** Hoy: solo lo de hoy, agrupado por vídeo */
export function Hoy({ go }: { go: (t: string) => void }) {
  const { loaded, plan, steps, videos, skips, caps, toggleStep, undoSkip } = useStore()
  const t = today()
  const sel = t
  const [skipping, setSkipping] = useState(false)
  const [openVideo, setOpenVideo] = useState<Video | null>(null)
  const vid = (id: string) => videos.find((v) => v.id === id)


  const header = (
    <header className="between" style={{ alignItems: 'flex-start' }}>
      <div className="stack" style={{ gap: 4 }}>
        <p className="eyebrow">{nice(t)}</p>
        <h1 className="greet">{greeting()}, Alba.<br /><span className="greet-sub">¿Qué toca hoy?</span></h1>
      </div>
      <button className="icon-btn" onClick={() => go('ajustes')} aria-label="Ajustes"><GearSix size={20} /></button>
    </header>
  )
  if (!loaded) return header

  const slots = plan.byDay.get(sel) ?? []
  const skip = skips.find((s) => s.day === sel)
  const doneHere = steps.filter((s) => s.done_at && localDay(s.done_at) === t)
  const out = videos.filter((v) => v.publish_date === sel)
  const capNote = caps.find((c) => c.day === sel)?.note
  const kind = capNote ?? (slots.length ? (DAY_KIND[isoDow(sel)] ?? 'Extra de finde (porque hace falta)') : null)
  // Pasos de hoy agrupados por vídeo
  const groups: { video: Video; items: typeof slots }[] = []
  for (const sl of slots) {
    const g = groups.find((x) => x.video.id === sl.video.id)
    if (g) g.items.push(sl); else groups.push({ video: sl.video, items: [sl] })
  }

  return (
    <>
      {header}
      <div className="two-col">
      <div className="stack col">
      <Novedades go={go} />

      {plan.risky.map((v) => (
        <button key={v.id} className="card" onClick={() => setOpenVideo(v)} style={{ background: 'var(--warn-bg)', boxShadow: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', gap: 6 }}>
          <span style={{ color: 'var(--warn)', fontWeight: 700 }}>Ojo con «{v.title}»</span>
          <span className="small">Ni usando el finde da tiempo a dejarlo programado 2 días antes. Toca para ver opciones.</span>
        </button>
      ))}

      </div>
      <div className="stack col">
      {/* Lo de hoy, agrupado por vídeo */}
      <section className="card" style={{ gap: 4 }}>
        <div className="between" style={{ marginBottom: 6 }}>
          <div className="stack" style={{ gap: 2 }}>
            <h2 className="h2">Hoy</h2>
            {kind && !skip && <span className="muted small">{kind}</span>}
          </div>
          {slots.length > 0 && !skip && <button className="btn secondary sm" onClick={() => setSkipping(true)}>Hoy no puedo</button>}
        </div>

        {out.map((v) => (
          <button key={v.id} className="check-row" onClick={() => setOpenVideo(v)} style={{ cursor: 'pointer', fontWeight: 600 }}>
            <span style={{ width: 36, textAlign: 'center' }}>📺</span>
            <span style={{ flex: 1 }}>Hoy sale «{v.title}»</span>
          </button>
        ))}

        {skip ? (
          <div className="stack" style={{ gap: 8 }}>
            <p className="muted" style={{ margin: 0 }}>Hoy no · {skip.reason}{skip.note ? ` · ${skip.note}` : ''}. El plan ya se ha recolocado.</p>
            <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => undoSkip(t)}>Al final sí me pongo</button>
          </div>
        ) : groups.map(({ video, items }) => (
          <div key={video.id} className="stack" style={{ gap: 0, paddingTop: 6 }}>
            <span><VideoPill video={video} onClick={() => setOpenVideo(video)} /></span>
            {items.map(({ step }, i) => (
              <div key={step.id} className="check-row top">
                <button className="box" onClick={() => toggleStep(step)} aria-label={`Marcar como hecho: ${step.name}`} />
                <div className="stack" style={{ gap: 3, flex: 1, minWidth: 0 }}>
                  <p className="step-name">{step.name}</p>
                  {i === 0 && ENOUGH[step.name] && <p className="enough">Suficiente: {ENOUGH[step.name]}</p>}
                </div>
              </div>
            ))}
          </div>
        ))}

        {doneHere.map((s) => (
          <div key={s.id} className="check-row top">
            <button className="box on" onClick={() => toggleStep(s)} aria-label={`Desmarcar: ${s.name}`}><Check size={15} weight="bold" /></button>
            <div className="stack" style={{ gap: 3, flex: 1, minWidth: 0 }}>
              <p className="step-name" style={{ textDecoration: 'line-through', color: '#8A8A8A' }}>{s.name}</p>
              {vid(s.video_id) && <span className="muted small">{vid(s.video_id)!.title}</span>}
            </div>
          </div>
        ))}

        {!slots.length && !out.length && !skip && !doneHere.length && (
          <p className="muted" style={{ margin: '4px 0' }}>
            {videos.length === 0 ? 'Aún no hay vídeos. Cuéntaselo a Claude y lo organiza aquí.' : 'Hoy libre 🩷'}
          </p>
        )}
      </section>

      <EnMarcha />
      </div>
      </div>

      <button className="btn ghost sm" style={{ alignSelf: 'center' }} onClick={() => go('calendario')}>Ver la semana en el calendario ›</button>

      {skipping && <SkipSheet onClose={() => setSkipping(false)} />}
      {openVideo && <VideoSheet video={openVideo} onClose={() => setOpenVideo(null)} />}
    </>
  )
}

/** Suscriptores nuevos y comentarios sin contestar: solo sale si hay algo */
function greeting() {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

/** Arriba de Hoy: contarle una idea a Claude y los avisos (solo si hay algo) */
function Novedades({ go }: { go: (t: string) => void }) {
  const { days, comments } = useChannel()
  const [trend, setTrend] = useState<{ id: string; title: string } | null>(null)
  useEffect(() => {
    supabase.from('radar_items').select('id, title').eq('status', 'nuevo').order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => setTrend(((data ?? []) as { id: string; title: string }[])[0] ?? null))
  }, [])
  const d1 = days ? subsSince(days, 1) ?? 0 : 0
  const fresh = comments.filter(isNew).length
  return (
    <>
      <a className="card idea-cta" href={CLAUDE_URL} target="_blank" rel="noreferrer">
        <span className="idea-icon"><Microphone size={20} weight="fill" /></span>
        <span className="stack" style={{ gap: 2, flex: 1 }}>
          <b style={{ fontSize: 15.5 }}>Cuéntale una idea a Claude</b>
          <span className="muted small">Háblale como te salga. Ella la ordena y la guarda aquí.</span>
        </span>
        <span className="muted">›</span>
      </a>
      {fresh > 0 && (
        <button className="alert-row" onClick={() => go('estadisticas')}>
          <span className="alert-dot" /><span style={{ flex: 1 }}><b>{fresh} {fresh === 1 ? 'comentario nuevo' : 'comentarios nuevos'}</b> <span className="muted">por contestar</span></span><span className="muted">›</span>
        </button>
      )}
      {d1 > 0 && (
        <button className="alert-row" onClick={() => go('estadisticas')}>
          <span className="alert-dot" style={{ background: 'var(--ok-dot)' }} /><span style={{ flex: 1 }}><b>+{d1} {d1 === 1 ? 'suscriptor' : 'suscriptores'}</b> <span className="muted">desde ayer 🎉</span></span><span className="muted">›</span>
        </button>
      )}
      {trend && (
        <button className="alert-row" onClick={() => go(`hallazgo/${trend.id}`)}>
          <span className="alert-dot" style={{ background: '#4C86E0' }} /><span style={{ flex: 1, minWidth: 0 }}><b>Tendencia:</b> <span className="muted">{trend.title}</span></span><span className="muted">›</span>
        </button>
      )}
    </>
  )
}

/** Acceso directo a los vídeos en los que estás trabajando */
function EnMarcha() {
  const { videos, steps, plan } = useStore()
  const t = today()
  const todayIds = (plan.byDay.get(t) ?? []).map((x) => x.video.id)
  const list = videos.filter((v) => v.status === 'edicion' || todayIds.includes(v.id))
    .sort((a, b) => (a.status === 'edicion' ? -1 : 0) - (b.status === 'edicion' ? -1 : 0) || (a.publish_date ?? '9').localeCompare(b.publish_date ?? '9'))
    .slice(0, 3)
  if (!list.length) return null
  return (
    <section className="card" style={{ gap: 6 }}>
      <h2 className="h2">En lo que estás</h2>
      {list.map((v) => {
        const mine = steps.filter((s) => s.video_id === v.id).sort((a, b) => a.idx - b.idx)
        const next = mine.find((s) => !s.done_at)
        const done = mine.length - mine.filter((s) => !s.done_at).length
        return (
          <button key={v.id} className="check-row" onClick={() => openVideo(v.id)} style={{ cursor: 'pointer', gap: 12, padding: '10px 0' }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: videoColor(v.id), flexShrink: 0 }} />
            <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
              <b style={{ fontSize: 15 }}>{v.title}</b>
              <span className="muted small">{STATUS_EMOJI[v.status]} {STATUS_LABEL[v.status]} · {done}/{mine.length} pasos{next ? ` · ahora: ${next.name}` : ''}</span>
            </span>
            <span className="muted">›</span>
          </button>
        )
      })}
    </section>
  )
}
