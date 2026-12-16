import { useEffect, useRef, useState } from 'react'
import { CaretDown, CaretRight, Plus } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { short } from '../lib/dates'
import { STATUS_EMOJI, STATUS_HINT, STATUS_LABEL, STATUS_ORDER, videoColor, type Status, type Video } from '../lib/types'
import { VideoSheet } from '../components/VideoSheet'
import { VideoForm } from '../components/VideoForm'

function useMobile() {
  const q = '(max-width: 899px)'
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

const FOLD_KEY = 'yt-hub:tablero-plegadas'
const loadFolded = (): Status[] => {
  try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) || 'null'); if (Array.isArray(v)) return v } catch { /* nada */ }
  return ['subido']
}

interface Drag { video: Video; x: number; y: number; dx: number; dy: number; w: number; over: Status | null }

/** Tablero tipo Trello: columnas por estado, que se pliegan, y tarjetas que se arrastran */
export function Tablero() {
  const { videos, steps, plan, updateVideo } = useStore()
  const [open, setOpen] = useState<Video | null>(null)
  const [adding, setAdding] = useState(false)
  const isMobile = useMobile()
  const [deskFolded, setDeskFolded] = useState<Status[]>(loadFolded)
  // En el móvil: abiertas solo las columnas con vídeos (salvo que las pliegues o abras tú)
  const [mobileToggled, setMobileToggled] = useState<Partial<Record<Status, boolean>>>({})
  const folded: Status[] = isMobile
    ? STATUS_ORDER.filter((st) => mobileToggled[st] ?? !videos.some((v) => v.status === st))
    : deskFolded
  const [drag, setDrag] = useState<Drag | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const press = useRef<{ timer: number; x: number; y: number; video: Video; el: HTMLElement; touch: boolean } | null>(null)
  const justDragged = useRef(false)

  const toggleFold = (st: Status) => {
    if (isMobile) { setMobileToggled((m) => ({ ...m, [st]: !folded.includes(st) })); return }
    setDeskFolded((f) => {
      const n = f.includes(st) ? f.filter((x) => x !== st) : [...f, st]
      try { localStorage.setItem(FOLD_KEY, JSON.stringify(n)) } catch { /* nada */ }
      return n
    })
  }

  // Al entrar, el tablero empieza en la primera columna con vídeos
  const scrolled = useRef(false)
  useEffect(() => {
    const b = boardRef.current
    if (scrolled.current || !b || !videos.length || isMobile) return
    scrolled.current = true
    const first = STATUS_ORDER.find((st) => videos.some((v) => v.status === st) && !folded.includes(st))
    const el = first && (b.querySelector(`[data-col="${first}"]`) as HTMLElement | null)
    if (el) b.scrollLeft = el.offsetLeft - b.offsetLeft - 20
  }, [videos, folded])

  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3500); return () => clearTimeout(t) }, [msg])

  // Mientras se arrastra, que el dedo no haga scroll
  useEffect(() => {
    const block = (e: TouchEvent) => { if (dragRef.current) e.preventDefault() }
    window.addEventListener('touchmove', block, { passive: false })
    return () => window.removeEventListener('touchmove', block)
  }, [])

  const colAt = (x: number, y: number): Status | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-col]') as HTMLElement | null
    return (el?.dataset.col as Status) ?? null
  }

  const startDrag = (p: NonNullable<typeof press.current>, x: number, y: number) => {
    const r = p.el.getBoundingClientRect()
    const d: Drag = { video: p.video, x, y, dx: x - r.left, dy: y - r.top, w: r.width, over: p.video.status }
    dragRef.current = d; setDrag(d)
    if (p.touch && navigator.vibrate) navigator.vibrate(15)
  }

  const onDown = (e: React.PointerEvent, video: Video) => {
    if (e.button !== 0) return
    const el = e.currentTarget as HTMLElement
    const touch = e.pointerType !== 'mouse'
    const p = { timer: 0, x: e.clientX, y: e.clientY, video, el, touch }
    press.current = p
    // En el móvil: mantener pulsado para coger la tarjeta (así el scroll sigue funcionando)
    if (touch) p.timer = window.setTimeout(() => { if (press.current === p) startDrag(p, p.x, p.y) }, 280)
  }

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current
      if (!p) return
      if (!dragRef.current) {
        const far = Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8
        if (p.touch) { if (far) { clearTimeout(p.timer); press.current = null } else { p.x = e.clientX; p.y = e.clientY } return }
        if (far) startDrag(p, e.clientX, e.clientY)
        else return
      }
      const d = { ...dragRef.current!, x: e.clientX, y: e.clientY, over: colAt(e.clientX, e.clientY) }
      dragRef.current = d; setDrag(d)
      // Llegar al borde mueve el tablero (en el móvil, la página)
      if (window.innerWidth < 900) {
        if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 12)
        else if (e.clientY < 90) window.scrollBy(0, -12)
      }
      const b = boardRef.current
      if (b && window.innerWidth >= 900) {
        const r = b.getBoundingClientRect()
        if (e.clientX > r.right - 40) b.scrollLeft += 14
        else if (e.clientX < r.left + 40) b.scrollLeft -= 14
      }
    }
    const up = async () => {
      const p = press.current
      if (p) clearTimeout(p.timer)
      press.current = null
      const d = dragRef.current
      if (!d) return
      dragRef.current = null; setDrag(null)
      justDragged.current = true; setTimeout(() => { justDragged.current = false }, 50)
      if (d.over && d.over !== d.video.status) {
        const to = d.over
        const err = await updateVideo(d.video.id, { status: to })
        if (err) setMsg(err)
        else setMobileToggled((m) => ({ ...m, [to]: false }))
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [updateVideo])

  const card = (v: Video, ghost = false) => {
    const mine = steps.filter((s) => s.video_id === v.id)
    const done = mine.filter((s) => s.done_at).length
    const risky = plan.risky.some((r) => r.id === v.id)
    return (
      <div
        key={v.id}
        className={`kcard${ghost ? ' ghost' : ''}${drag?.video.id === v.id && !ghost ? ' lifted' : ''}`}
        style={{ borderLeftColor: videoColor(v.id) }}
        onPointerDown={ghost ? undefined : (e) => onDown(e, v)}
        onClick={ghost ? undefined : () => { if (!justDragged.current) setOpen(v) }}
        onContextMenu={(e) => e.preventDefault()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter') setOpen(v) }}
      >
        <b className="kcard-title">{v.kind === 'short' ? '📱 ' : ''}{v.title}</b>
        <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="muted small">{v.publish_date ? `Sale el ${short(v.publish_date)}` : 'Sin fecha'}</span>
          {risky && <span className="pill warn">Peligra</span>}
        </span>
        {mine.length > 0 && v.status !== 'subido' && v.status !== 'idea' && <span className="bar"><span style={{ width: `${(done / mine.length) * 100}%` }} /></span>}
      </div>
    )
  }

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Todos tus vídeos</p>
        <h1 className="h1">Tablero</h1>
        <p className="muted small" style={{ margin: 0 }}>{isMobile ? 'Mantén pulsada una tarjeta y arrástrala a otro estado (también a uno plegado).' : 'Arrastra una tarjeta a otra columna. Toca el título de una columna para plegarla.'}</p>
      </header>

      <div className={`board${drag ? ' dragging' : ''}`} ref={boardRef}>
        {STATUS_ORDER.map((st) => {
          const list = videos.filter((v) => v.status === st).sort((a, b) => (a.publish_date ?? '9') < (b.publish_date ?? '9') ? -1 : 1)
          const isFolded = folded.includes(st)
          const over = drag?.over === st && drag.video.status !== st
          if (isFolded) return (
            <button key={st} data-col={st} className={`kcol folded${over ? ' over' : ''}`} onClick={() => toggleFold(st)} aria-label={`Desplegar ${STATUS_LABEL[st]}`}>
              {isMobile ? <CaretDown size={14} weight="bold" style={{ transform: 'rotate(-90deg)' }} /> : <CaretRight size={14} weight="bold" />}
              <span className="kcol-vert">{STATUS_EMOJI[st]} {STATUS_LABEL[st]} · {list.length}</span>
            </button>
          )
          return (
            <section key={st} data-col={st} className={`kcol${over ? ' over' : ''}`}>
              <button className="kcol-head" onClick={() => toggleFold(st)} aria-label={`Plegar ${STATUS_LABEL[st]}`}>
                <span className="stack" style={{ gap: 1, alignItems: 'flex-start' }}>
                  <b>{STATUS_EMOJI[st]} {STATUS_LABEL[st]} <span className="muted">· {list.length}</span></b>
                  {STATUS_HINT[st] && <span className="muted small" style={{ fontWeight: 400 }}>{STATUS_HINT[st]}</span>}
                </span>
                <CaretDown size={14} weight="bold" />
              </button>
              <div className="kcol-body">
                {list.map((v) => card(v))}
                {!list.length && <p className="muted small" style={{ margin: '4px 2px' }}>{st === 'edicion' ? 'La tablet está libre.' : 'Nada por aquí.'}</p>}
              </div>
            </section>
          )
        })}
      </div>

      {drag && (
        <div className="kdrag" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{card(drag.video, true)}</div>
      )}
      {msg && <div className="toast" role="status">{msg}</div>}

      <button className="fab" onClick={() => setAdding(true)} aria-label="Nuevo vídeo"><Plus size={26} weight="bold" /></button>
      {open && <VideoSheet video={open} onClose={() => setOpen(null)} />}
      {adding && <VideoForm onClose={() => setAdding(false)} />}
    </>
  )
}
