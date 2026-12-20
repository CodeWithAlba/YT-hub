import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CLAUDE_URL } from '../lib/claude'
import { isNew, subsSince, useChannel } from '../lib/channel'
import { ArrowUp, Check, GearSix, Microphone } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND, localDay } from '../lib/plan'
import { ENOUGH } from '../lib/flows'
import { addDays, isoDow, nice, today } from '../lib/dates'
import { SkipSheet } from '../components/SkipSheet'
import { VideoSheet } from '../components/VideoSheet'
import { VideoPill } from '../components/Bits'
import { STATUS_EMOJI, STATUS_LABEL, videoColor, type Video } from '../lib/types'
import { openVideo } from '../lib/nav'


/** Hoy: solo lo de hoy, agrupado por vídeo */
export function Hoy({ go }: { go: (t: string) => void }) {
  const { loaded, plan, steps, videos, skips, caps, toggleStep, undoSkip, updateVideo } = useStore()
  const t = today()
  const sel = t
  const [skipping, setSkipping] = useState(false)
  const [openVideo, setOpenVideo] = useState<Video | null>(null)
  const vid = (id: string) => videos.find((v) => v.id === id)


  const header = (
    <header className="home-head">
      <div className="home-top">
        <span className="date-pill">{nice(t).charAt(0).toUpperCase() + nice(t).slice(1)}</span>
        <button className="icon-btn" onClick={() => go('ajustes')} aria-label="Ajustes"><GearSix size={20} /></button>
      </div>
      <h1 className="home-greet">{greeting()}, Alba.<span>¿Qué toca hoy?</span></h1>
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
      <HomeCards go={go} />
      <ClaudeBox />
      <Phases go={go} />
      <div className="two-col">
      <div className="stack col">
      <Novedades go={go} />

      {plan.risky.map((v) => {
        const ready = plan.readyOn.get(v.id)
        const newDate = ready ? addDays(ready, 2) : addDays(v.publish_date!, 14)
        return (
          <div key={v.id} className="card risk-card">
            <span className="risk-title">«{v.title}» no llega al {nice(v.publish_date!)}</span>
            <span className="small">Con el tiempo que tienes {ready ? `quedaría listo el ${nice(ready)}` : 'no da para terminarlo antes'}. Puedes moverlo o meterle más horas.</span>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn sm" onClick={() => updateVideo(v.id, { publish_date: newDate })}>Mover al {nice(newDate)}</button>
              <button className="btn secondary sm" onClick={() => go(`video/${v.id}`)}>Ver vídeo</button>
            </div>
          </div>
        )
      })}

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

      <WeekLine go={go} />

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

const thumbOf = (u: string | null) => {
  const id = u?.match(/youtu\.be\/([\w-]{11})/)?.[1] ?? u?.match(/[?&]v=([\w-]{11})/)?.[1] ?? u?.match(/shorts\/([\w-]{11})/)?.[1]
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null
}
const ACTIVE_ORDER = ['edicion', 'grabado', 'grabacion', 'planificacion', 'editado']

interface Card { key: string; label: string; title: string; foot: string; img?: string | null; emoji: string; tint: string; onClick: () => void }

/** Las 4 tarjetas de arriba: en qué estás, tendencia, de tu diario y lo siguiente */
function HomeCards({ go }: { go: (t: string) => void }) {
  const { videos, steps, ideas } = useStore()
  const [trend, setTrend] = useState<{ id: string; title: string; url: string | null; why: string | null } | null>(null)
  const [story, setStory] = useState<{ id: string; body: string } | null>(null)
  useEffect(() => {
    supabase.from('radar_items').select('id, title, url, why').eq('status', 'nuevo').order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => setTrend(((data ?? []) as typeof trend[])[0] ?? null))
    supabase.from('stories').select('id, body').order('day', { ascending: false }).limit(1)
      .then(({ data }) => setStory(((data ?? []) as { id: string; body: string }[])[0] ?? null))
  }, [])
  const active = videos.filter((v) => ACTIVE_ORDER.includes(v.status))
    .sort((a, b) => ACTIVE_ORDER.indexOf(a.status) - ACTIVE_ORDER.indexOf(b.status) || (a.publish_date ?? '9').localeCompare(b.publish_date ?? '9'))
  const now = active[0]
  const next = videos.filter((v) => v.id !== now?.id && v.publish_date && v.status !== 'subido' && v.status !== 'listo').sort((a, b) => a.publish_date!.localeCompare(b.publish_date!))[0]
  const nextStep = (v: Video) => steps.filter((s) => s.video_id === v.id && !s.done_at).sort((a, b) => a.idx - b.idx)[0]?.name
  const freeIdea = ideas.find((i) => !i.video_id)
  const cards: Card[] = []
  if (now) cards.push({ key: 'now', label: 'Sigue con esto', title: now.title, foot: nextStep(now) ? `Ahora: ${nextStep(now)}` : 'Casi listo', emoji: now.kind === 'short' ? '📱' : '🎞️', tint: videoColor(now.id), onClick: () => openVideo(now.id) })
  if (trend) cards.push({ key: 'trend', label: 'Tendencia de la semana', title: trend.title, foot: 'Del radar', img: thumbOf(trend.url), emoji: '📈', tint: '#4C86E0', onClick: () => go(`hallazgo/${trend.id}`) })
  if (story) cards.push({ key: 'story', label: 'De tu diario', title: story.body, foot: 'Puede ser un Short', emoji: '📖', tint: '#C9A27A', onClick: () => go('diario') })
  else if (freeIdea) cards.push({ key: 'idea', label: 'De tu banco de ideas', title: freeIdea.idea.replace(/^Short:\s*/i, ''), foot: 'Sin empezar', emoji: '💡', tint: '#E0B44C', onClick: () => go(`idea/${freeIdea.id}`) })
  if (next) cards.push({ key: 'next', label: 'Lo siguiente', title: next.title, foot: `Sale el ${nice(next.publish_date!)}`, emoji: next.kind === 'short' ? '📱' : '🎞️', tint: videoColor(next.id), onClick: () => openVideo(next.id) })
  if (!cards.length) return null
  return (
    <div className="home-cards">
      {cards.map((c, i) => (
        <button key={c.key} className="home-card" style={{ ['--tilt' as string]: `${[-2.5, 1.5, -1.5, 2.5][i]}deg` }} onClick={c.onClick}>
          <span className="home-card-label">{c.label}</span>
          <span className="home-card-img" style={{ background: c.img ? `#000 url(${c.img}) center/cover` : `linear-gradient(135deg, ${c.tint}33, ${c.tint}66)` }}>
            {!c.img && <span>{c.emoji}</span>}
          </span>
          <span className="home-card-title">{c.title}</span>
          <span className="home-card-foot">{c.foot}</span>
        </button>
      ))}
    </div>
  )
}

/** La caja para hablar con Claude (abre la conversación) */
function ClaudeBox() {
  return (
    <a className="claude-box" href={CLAUDE_URL} target="_blank" rel="noreferrer">
      <span className="claude-box-text">Cuéntamelo como te salga. Una idea, algo de hoy, un vídeo que has visto…</span>
      <span className="claude-box-row">
        <span className="chip sm">Vídeo</span><span className="chip sm">Short</span><span className="chip sm">No sé</span>
        <span style={{ flex: 1 }} />
        <Microphone size={18} className="muted" />
        <span className="claude-box-send"><ArrowUp size={16} weight="bold" /></span>
      </span>
    </a>
  )
}

/** Fila de fases: cuántos vídeos hay en cada una */
function Phases({ go }: { go: (t: string) => void }) {
  const { videos } = useStore()
  const n = (ss: string[]) => videos.filter((v) => ss.includes(v.status)).length
  const items = [
    { k: 'Planificando', n: n(['planificacion', 'grabacion', 'grabado']), sub: 'por planificar o editar' },
    { k: 'Editando', n: n(['edicion']), sub: 'en la tablet' },
    { k: 'Pendiente de subir', n: n(['editado', 'listo']), sub: 'listos o casi' },
  ]
  return (
    <div className="phases">
      {items.map((it, i) => (
        <button key={it.k} className="phase" onClick={() => go('tablero')}>
          <span className="phase-top"><span className="phase-num">{i + 1}</span>{it.k}</span>
          <span className="phase-sub"><b>{it.n}</b> {it.n === 1 ? 'vídeo' : 'vídeos'}</span>
        </button>
      ))}
    </div>
  )
}

/** Revisión semanal: una sola línea */
function WeekLine({ go }: { go: (t: string) => void }) {
  const { steps, videos } = useStore()
  const t = today()
  const monday = (() => { const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) })()
  const done = steps.filter((s) => s.done_at && localDay(s.done_at) >= monday).length
  const ready = videos.filter((v) => (v.status === 'listo' || v.status === 'subido') && v.publish_date && v.publish_date >= monday).length
  return (
    <button className="week-line" onClick={() => go('calendario')}>
      <b>Esta semana</b><span className="muted">{done} {done === 1 ? 'paso hecho' : 'pasos hechos'} · {ready} {ready === 1 ? 'vídeo programado' : 'vídeos programados'}</span>
      <span style={{ flex: 1 }} /><span className="muted">Ver calendario ›</span>
    </button>
  )
}
