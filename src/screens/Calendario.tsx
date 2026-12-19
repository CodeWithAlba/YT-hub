import { useEffect, useRef, useState } from 'react'
import { CaretLeft, CaretRight, Check } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { DAY_KIND } from '../lib/plan'
import { addDays, iso, isoDow, nice, parse, today } from '../lib/dates'
import { VideoSheet } from '../components/VideoSheet'
import { VideoPill } from '../components/Bits'
import { isActive, videoColor, type Video } from '../lib/types'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Calendario de verdad: verde = sale vídeo, aro rosa = toca editar. Toca un día para ver el detalle. */
export function Calendario({ initialDay }: { initialDay?: string }) {
  const { plan, videos, skips, caps, toggleStep } = useStore()
  const t = today()
  const [sel, setSel] = useState(initialDay ?? t)
  const [month, setMonth] = useState(() => { const d = parse(initialDay ?? t); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [open, setOpen] = useState<Video | null>(null)
  const touch = useRef<number | null>(null)
  const wide = useWide()

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const first = iso(month)
  const start = addDays(first, 1 - isoDow(first))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const weeks = days[35] && parse(days[35]).getMonth() !== month.getMonth() ? days.slice(0, 35) : days

  const pubOn = (d: string) => videos.filter((v) => v.publish_date === d)
  const deadlineOn = (d: string) => videos.filter((v) => v.publish_date && addDays(v.publish_date, -2) === d && isActive(v.status))

  const slots = plan.byDay.get(sel) ?? []
  const skip = skips.find((s) => s.day === sel)
  const out = pubOn(sel)
  const dl = deadlineOn(sel)

  const inMonth = weeks.filter((d) => parse(d).getMonth() === month.getMonth())
  const monthPubs = videos.filter((v) => v.publish_date && inMonth.includes(v.publish_date)).sort((a, b) => a.publish_date!.localeCompare(b.publish_date!))
  const monthSteps = inMonth.flatMap((d) => plan.byDay.get(d) ?? [])
  const detail = (
    <section className="card" style={{ gap: 12 }}>
      <div className="stack" style={{ gap: 4 }}>
        {sel === t && <p className="eyebrow">Hoy</p>}
        <h2 className="h2">{nice(sel).charAt(0).toUpperCase() + nice(sel).slice(1)}</h2>
        {(caps.find((c) => c.day === sel)?.note || slots.length > 0) && <span className="muted small">{caps.find((c) => c.day === sel)?.note ?? DAY_KIND[isoDow(sel)] ?? 'Extra de finde (solo porque hace falta)'}</span>}
      </div>
      {skip && <p className="note" style={{ margin: 0 }}>Hoy no · {skip.reason}{skip.note ? ` · ${skip.note}` : ''}</p>}
      {out.map((v) => (
        <button key={v.id} className="row" onClick={() => setOpen(v)} style={{ border: 'none', background: `${videoColor(v.id)}22`, borderRadius: 14, padding: '10px 12px', textAlign: 'left', cursor: 'pointer', fontWeight: 600 }}>
          📺 Sale «{v.title}»
        </button>
      ))}
      {dl.map((v) => <p key={v.id} className="small" style={{ margin: 0 }}>{isoDow(sel) === 5 ? '☕' : '⏰'} Dejar programado «{v.title}»</p>)}
      {slots.map(({ step, video }) => (
        <div key={step.id} className="row" style={{ alignItems: 'flex-start' }}>
          <button className={`box ${step.done_at ? 'on' : ''}`} onClick={() => toggleStep(step)} aria-label={`Marcar ${step.name}`} style={{ background: step.done_at ? undefined : '#fff', cursor: 'pointer', marginTop: -6 }}>
            {step.done_at && <Check size={16} weight="bold" />}
          </button>
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{step.name}</span>
            <span><VideoPill video={video} onClick={() => setOpen(video)} /></span>
          </div>
        </div>
      ))}
      {!slots.length && !out.length && !dl.length && !skip && <p className="muted" style={{ margin: 0 }}>Nada este día 🩷</p>}
    </section>
  )

  // Ordenador o tablet: mes grande con las tarjetas dentro y un panel con el resumen del mes
  if (wide) return (
    <>
      <header className="between" style={{ alignItems: 'flex-end' }}>
        <div className="stack" style={{ gap: 4 }}>
          <p className="eyebrow">Tu plan</p>
          <h1 className="h1" style={{ textTransform: 'capitalize' }}>Calendario <span className="greet-sub">{MESES[month.getMonth()]}</span></h1>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mes anterior"><CaretLeft size={18} /></button>
          <button className="btn secondary sm" onClick={() => { setMonth(new Date(parse(t).getFullYear(), parse(t).getMonth(), 1)); setSel(t) }}>Hoy</button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Mes siguiente"><CaretRight size={18} /></button>
        </div>
      </header>
      <div className="cal-wide">
        <section className="card" style={{ padding: 14, gap: 8 }}>
          <div className="bigcal">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => <span key={d} className="bigcal-dow">{d}</span>)}
            {weeks.map((d) => {
              const sl = plan.byDay.get(d) ?? []
              const pubs = pubOn(d)
              const cls = ['bigcal-day', parse(d).getMonth() !== month.getMonth() ? 'other' : '', d === t ? 'today' : '', d === sel ? 'sel' : ''].join(' ')
              return (
                <div key={d} className={cls} onClick={() => setSel(d)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSel(d) }}>
                  <span className="bigcal-num">{parse(d).getDate()}</span>
                  {pubs.map((v) => <span key={v.id} className="bigcal-item pub" style={{ background: videoColor(v.id) }} onClick={(e) => { e.stopPropagation(); setOpen(v) }}>▶ {v.title}</span>)}
                  {sl.slice(0, 3).map(({ step, video }) => (
                    <span key={step.id} className={`bigcal-item${step.done_at ? ' done' : ''}`} style={{ borderLeftColor: videoColor(video.id) }} title={`${step.name} · ${video.title}`}>{step.name}</span>
                  ))}
                  {sl.length > 3 && <span className="muted" style={{ fontSize: 11 }}>+{sl.length - 3} más</span>}
                </div>
              )
            })}
          </div>
        </section>
        <div className="stack cal-side" style={{ gap: 14 }}>
          <section className="card" style={{ gap: 12 }}>
            <span className="muted small" style={{ fontWeight: 600 }}>Este mes</span>
            <b style={{ fontSize: 20, letterSpacing: '-.03em' }}>{monthPubs.length} {monthPubs.length === 1 ? 'vídeo sale' : 'vídeos salen'}</b>
            <div className="row" style={{ gap: 8 }}>
              <div className="mini-stat"><b>{monthSteps.filter((s) => !s.step.done_at).length}</b><span>pasos por hacer</span></div>
              <div className="mini-stat"><b>{monthSteps.filter((s) => s.step.done_at).length}</b><span>hechos</span></div>
            </div>
            {monthPubs.map((v) => (
              <button key={v.id} className="list-row" style={{ padding: '8px 0' }} onClick={() => setOpen(v)}>
                <span style={{ width: 8, height: 8, borderRadius: 99, background: videoColor(v.id), flexShrink: 0 }} />
                <span className="stack" style={{ gap: 0, flex: 1, minWidth: 0 }}><b style={{ fontSize: 13.5 }}>{v.title}</b><span className="muted" style={{ fontSize: 12 }}>{nice(v.publish_date!)}</span></span>
              </button>
            ))}
          </section>
          {detail}
        </div>
      </div>
      {open && <VideoSheet video={open} onClose={() => setOpen(null)} />}
    </>
  )

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Tu plan</p>
        <h1 className="h1">Calendario</h1>
      </header>

      <section className="card" style={{ gap: 12 }}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 60) shift(dx < 0 ? 1 : -1); touch.current = null }}>
        <div className="cal-head">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mes anterior"><CaretLeft size={18} /></button>
          <h2 className="h2" style={{ textTransform: 'capitalize' }}>{MESES[month.getMonth()]} {month.getFullYear()}</h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Mes siguiente"><CaretRight size={18} /></button>
        </div>
        <div className="cal-grid">
          {DOW.map((d) => <span key={d} className="cal-dow">{d}</span>)}
          {weeks.map((d) => {
            const sl = plan.byDay.get(d) ?? []
            const pub = pubOn(d)[0]
            const colors = [...new Set(sl.map((s) => videoColor(s.video.id)))]
            const cls = ['cal-day', parse(d).getMonth() !== month.getMonth() ? 'other' : '', d === t ? 'today' : '', d === sel ? 'sel' : ''].join(' ')
            // Relleno = sale ese vídeo; aro = toca editar ese vídeo
            const numStyle = pub ? { background: videoColor(pub.id), color: '#fff' } : colors.length ? { boxShadow: `inset 0 0 0 2.5px ${colors[0]}` } : undefined
            return (
              <button key={d} className={cls} onClick={() => setSel(d)} aria-label={nice(d)} aria-pressed={d === sel}>
                <span className="num" style={numStyle}>{pub ? '▶' : parse(d).getDate()}</span>
                <span className="dots">{colors.slice(0, 3).map((c) => <span key={c} style={{ background: c }} />)}</span>
              </button>
            )
          })}
        </div>
        <div className="legend">
          <span><i style={{ background: '#8A8A8A', color: '#fff', fontSize: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>▶</i>Día de publicación</span>
          <span><i style={{ boxShadow: 'inset 0 0 0 2.5px #8A8A8A' }} />Día de edición</span>
        </div>
      </section>

      {detail}

      {open && <VideoSheet video={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function useWide() {
  const q = '(min-width: 700px)'
  const [w, setW] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const on = () => setW(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [])
  return w
}
