import { useEffect, useState } from 'react'
import { ArrowLeft, CaretDown, Check, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { ENOUGH } from '../lib/flows'
import { addDays, nice } from '../lib/dates'
import { FLOW_LABEL, SOURCE_EMOJI, STATUS_EMOJI, STATUS_LABEL, STATUS_ORDER, isActive, videoColor, type Source, type Status, type Video } from '../lib/types'
import { Md, toggleLine } from '../components/Md'
import { Sheet } from '../components/Sheet'
import { ShortMaker } from '../components/ShortMaker'

type Kind = 'ganchos' | 'guion' | 'plan' | 'decision' | 'pendiente' | 'nota' | 'enlace'
interface Entry { id: string; video_id: string; kind: Kind; title: string | null; body: string; sort: number; source: Source; created_at: string }
const KIND: Record<Kind, string> = { ganchos: '🪝 Ganchos', plan: '🗺️ Plan', decision: '✅ Decisión', guion: '🎙️ Guion', pendiente: '📌 Pendiente', nota: '📝 Nota', enlace: '🔗 Enlace' }
const KINDS = Object.keys(KIND) as Kind[]

/** Página de un vídeo: pasos, fecha, estado y todos sus apuntes (planes, decisiones, guion…) */
export function VideoPage({ id, go }: { id: string; go: (t: string) => void }) {
  const { videos, steps, plan, updateVideo, deleteVideo, toggleStep, loaded } = useStore()
  const video = videos.find((v) => v.id === id)
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [filter, setFilter] = useState<Kind | 'todo'>('todo')
  const [edit, setEdit] = useState<Entry | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    const { data } = await supabase.from('video_entries').select('*').eq('video_id', id).order('sort').order('created_at')
    setEntries((data ?? []) as Entry[])
  }
  useEffect(() => { load() }, [id])

  if (!video) return loaded ? <p className="note">Este vídeo ya no existe. <button className="btn ghost sm" onClick={() => go('tablero')}>Ir al tablero</button></p> : null

  const set = async (patch: Partial<Video>) => { setError(await updateVideo(video.id, patch)) }
  const mine = steps.filter((s) => s.video_id === video.id).sort((a, b) => a.idx - b.idx)
  const done = mine.filter((s) => s.done_at).length
  const ready = plan.readyOn.get(video.id)
  const risky = plan.risky.some((v) => v.id === video.id)
  const color = videoColor(video.id)
  const shown = (entries ?? []).filter((e) => filter === 'todo' || e.kind === filter).sort((a, b) => (a.kind === 'ganchos' ? -1 : 0) - (b.kind === 'ganchos' ? -1 : 0))
  const setBody = async (e: Entry, body: string) => {
    setEntries((xs) => (xs ?? []).map((x) => (x.id === e.id ? { ...x, body } : x)))
    await supabase.from('video_entries').update({ body, updated_at: new Date().toISOString() }).eq('id', e.id)
  }
  const newList = async (title: string, kind: Kind) => {
    await supabase.from('video_entries').insert({ video_id: video.id, kind, title, body: '', sort: -1 })
    load()
  }
  const toggleCheck = async (e: Entry, line: number) => {
    const body = toggleLine(e.body, line)
    setEntries((xs) => (xs ?? []).map((x) => (x.id === e.id ? { ...x, body } : x)))
    await supabase.from('video_entries').update({ body, updated_at: new Date().toISOString() }).eq('id', e.id)
  }

  return (
    <>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onClick={() => go('videos')}><ArrowLeft size={16} /> Vídeos</button>

      <header className="stack" style={{ gap: 8 }}>
        <p className="eyebrow" style={{ color }}>{video.kind === 'short' ? '📱 Short' : '🎞️ Vídeo'} · {FLOW_LABEL[video.flow]}</p>
        <TitleInput video={video} onSave={(title) => set({ title })} />
        <DescInput video={video} onSave={(description) => set({ description })} />
      </header>

      <div className="video-grid">
        <div className="stack" style={{ gap: 16 }}>
          <section className="card" style={{ gap: 12 }}>
            <div className="row wrap" style={{ gap: 10 }}>
              <label className="field" style={{ flex: '1 1 150px' }}>Estado
                <select value={video.status} onChange={(e) => set({ status: e.target.value as Status })}>
                  {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_EMOJI[s]} {STATUS_LABEL[s]}</option>)}
                </select>
              </label>
              <label className="field" style={{ flex: '1 1 150px' }}>Sale el
                <input type="date" value={video.publish_date ?? ''} onChange={(e) => set({ publish_date: e.target.value || null })} />
              </label>
            </div>
            {error && <div className="error">{error}</div>}
            {risky && video.publish_date && (
              <div className="stack" style={{ gap: 6, background: 'var(--warn-bg)', borderRadius: 14, padding: 12 }}>
                <span style={{ color: 'var(--warn)', fontWeight: 600, fontSize: 14 }}>No da tiempo a dejarlo programado 2 días antes con tu ritmo.</span>
                <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => set({ publish_date: addDays(video.publish_date!, 14) })}>Plan B: publicar el {nice(addDays(video.publish_date, 14))}</button>
              </div>
            )}
          </section>

          <section className="card" style={{ gap: 6 }}>
            <div className="between">
              <h2 className="h2">Pasos</h2>
              <span className="pill accent">{done}/{mine.length}</span>
            </div>
            <div className="bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%`, background: color }} /></div>
            {mine.map((s) => (
              <div key={s.id} className="check-row top">
                <button className={`box ${s.done_at ? 'on' : ''}`} onClick={() => toggleStep(s)} aria-label={s.done_at ? `Desmarcar: ${s.name}` : `Marcar: ${s.name}`}>{s.done_at && <Check size={15} weight="bold" />}</button>
                <div className="stack" style={{ gap: 2, flex: 1 }}>
                  <span className={s.done_at ? 'done' : ''} style={{ fontWeight: 600 }}>{s.name}</span>
                  {!s.done_at && ENOUGH[s.name] && <span className="enough">Suficiente: {ENOUGH[s.name]}</span>}
                </div>
              </div>
            ))}
            {ready && isActive(video.status) && <p className="muted small" style={{ margin: 0 }}>Con tu ritmo, listo el {nice(ready)}.</p>}
          </section>

          <section className="card" style={{ gap: 10 }}>
            <AutoText label="📝 Bloc de notas" value={video.notes} placeholder="Lo que se te ocurra: qué hay grabado, ideas sueltas…" onSave={(notes) => set({ notes })} />
            <AutoText label="✨ Lo que he aprendido" value={video.learned} placeholder="La soltura también cuenta: qué te ha salido más fácil esta vez" onSave={(learned) => set({ learned })} />
          </section>

          {video.kind === 'short' && <ShortMaker videoId={video.id} title={video.title} />}
        </div>

        <div className="stack" style={{ gap: 12 }}>
          <div className="between">
            <h2 className="h2">Apuntes</h2>
            <button className="btn secondary sm" onClick={() => setEdit('new')}><Plus size={15} weight="bold" /> Apunte</button>
          </div>
          <div className="scroller">
            <button className="chip sm" aria-pressed={filter === 'todo'} onClick={() => setFilter('todo')}>Todo</button>
            {KINDS.filter((k) => entries?.some((e) => e.kind === k)).map((k) => (
              <button key={k} className="chip sm" aria-pressed={filter === k} onClick={() => setFilter(k)}>{KIND[k]}</button>
            ))}
          </div>
          {entries && !entries.some((e) => e.kind === 'ganchos') && (
            <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => newList('Ganchos', 'ganchos')}>🪝 Añadir lista de ganchos</button>
          )}
          {entries && !entries.length && <p className="note">Aquí irán los planes, decisiones y el guion de este vídeo. Cuando lo hables con Claude, lo apunta aquí.</p>}
          {shown.map((e) => isList(e)
            ? <ListCard key={e.id} e={e} onEdit={() => setEdit(e)} onToggle={(line) => toggleCheck(e, line)} onChange={(body) => setBody(e, body)} />
            : <EntryCard key={e.id} e={e} onEdit={() => setEdit(e)} onToggle={(line) => toggleCheck(e, line)} />)}
        </div>
      </div>

      <button className="btn ghost" style={{ alignSelf: 'center' }} onClick={() => { if (confirm('¿Borrar este vídeo, sus pasos y sus apuntes?')) { deleteVideo(video.id); go('tablero') } }}>
        <Trash size={18} /> Borrar vídeo
      </button>
      {edit && <EntryForm entry={edit === 'new' ? null : edit} preset={edit !== 'new' && !edit.id ? edit : null} videoId={video.id} next={(entries?.length ?? 0)} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

/** Una lista es un apunte de ganchos/pendientes o uno que solo tiene casillas */
const isList = (e: Entry) => e.kind === 'ganchos' || e.kind === 'pendiente' || (e.body.trim() !== '' && e.body.split('\n').filter((l) => l.trim()).every((l) => /^\s*\[( |x|X)\]/.test(l) || l.startsWith('* ')))

/** Lista simple: tocas para tachar, escribes para añadir, × para quitar */
function ListCard({ e, onEdit, onToggle, onChange }: { e: Entry; onEdit: () => void; onToggle: (line: number) => void; onChange: (body: string) => void }) {
  const [text, setText] = useState('')
  const lines = e.body.split('\n')
  const items = lines.map((l, i) => ({ l, i, m: l.match(/^\s*\[( |x|X)\]\s?(.*)$/) })).filter((x) => x.m && x.m[2].trim())
  const notes = lines.filter((l) => l.startsWith('* ')).map((l) => l.slice(2))
  const add = (ev: React.FormEvent) => {
    ev.preventDefault(); const t = text.trim(); if (!t) return
    const kept = lines.filter((l) => !/^\s*\[( |x|X)\]\s*$/.test(l))
    const lastItem = kept.map((l) => /^\s*\[( |x|X)\]/.test(l)).lastIndexOf(true)
    kept.splice(lastItem + 1, 0, `[ ] ${t}`)
    onChange(kept.join('\n').replace(/^\n+/, '')); setText('')
  }
  const remove = (i: number) => onChange(lines.filter((_, j) => j !== i).join('\n'))
  return (
    <article className="card entry" style={{ gap: 6 }}>
      <div className="between" style={{ alignItems: 'center', gap: 8 }}>
        <span className="stack" style={{ gap: 1 }}>
          <span className="muted small" style={{ fontWeight: 600 }}>{KIND[e.kind]}{e.source !== 'alba' ? ` · ${SOURCE_EMOJI[e.source]}` : ''}</span>
          <b style={{ fontSize: 16 }}>{e.title || 'Lista'}</b>
        </span>
        <button className="icon-btn" onClick={onEdit} aria-label="Editar lista"><PencilSimple size={15} /></button>
      </div>
      {items.map(({ i, m }) => {
        const on = m![1] !== ' '
        return (
          <div key={i} className="li-row">
            <button className={`box ${on ? 'on' : ''}`} onClick={() => onToggle(i)} aria-label={on ? `Desmarcar: ${m![2]}` : `Marcar: ${m![2]}`}>{on && <Check size={14} weight="bold" />}</button>
            <span className={on ? 'done' : ''} style={{ flex: 1, fontSize: 15 }}>{m![2]}</span>
            <button className="li-x" onClick={() => remove(i)} aria-label={`Quitar: ${m![2]}`}>×</button>
          </div>
        )
      })}
      <form className="li-add" onSubmit={add}>
        <Plus size={15} className="muted" />
        <input value={text} onChange={(ev) => setText(ev.target.value)} placeholder="Añadir…" aria-label={`Añadir a ${e.title || 'la lista'}`} />
      </form>
      {notes.map((n, k) => <p key={k} className="muted small" style={{ margin: 0 }}>{n}</p>)}
    </article>
  )
}

function EntryCard({ e, onEdit, onToggle }: { e: Entry; onEdit: () => void; onToggle: (line: number) => void }) {
  const long = e.body.length > 420 || e.body.split('\n').length > 9
  const [open, setOpen] = useState(!long || e.kind === 'pendiente')
  return (
    <article className="card entry" style={{ gap: 8 }}>
      <div className="between" style={{ alignItems: 'flex-start', gap: 8 }}>
        <button className="entry-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="muted small" style={{ fontWeight: 600 }}>{KIND[e.kind]}{e.source !== 'alba' ? ` · ${SOURCE_EMOJI[e.source]}` : ''}</span>
          <b style={{ fontSize: 16 }}>{e.title || 'Sin título'}</b>
        </button>
        <span className="row" style={{ gap: 4 }}>
          <button className="icon-btn" onClick={onEdit} aria-label="Editar apunte"><PencilSimple size={15} /></button>
          {long && <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Plegar' : 'Desplegar'}><CaretDown size={15} style={{ transform: open ? 'rotate(180deg)' : undefined }} /></button>}
        </span>
      </div>
      <div className={open ? '' : 'clamp'}>
        <Md text={e.body} onToggle={onToggle} />
      </div>
      {!open && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Ver todo</button>}
    </article>
  )
}

function EntryForm({ entry: e0, preset, videoId, next, onClose, onSaved }: { entry: Entry | null; preset?: Entry | null; videoId: string; next: number; onClose: () => void; onSaved: () => void }) {
  const entry = preset ? null : e0
  const base = preset ?? e0
  const [kind, setKind] = useState<Kind>(base?.kind ?? 'nota')
  const [title, setTitle] = useState(base?.title ?? '')
  const [body, setBody] = useState(base?.body ?? '')
  const [busy, setBusy] = useState(false)
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true)
    if (entry) await supabase.from('video_entries').update({ kind, title: title || null, body, updated_at: new Date().toISOString() }).eq('id', entry.id)
    else await supabase.from('video_entries').insert({ video_id: videoId, kind, title: title || null, body, sort: next })
    setBusy(false); onSaved(); onClose()
  }
  const del = async () => {
    if (!entry || !confirm('¿Borrar este apunte?')) return
    await supabase.from('video_entries').delete().eq('id', entry.id); onSaved(); onClose()
  }
  return (
    <Sheet onClose={onClose} label="Apunte">
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <h2 className="h2">{entry ? 'Editar apunte' : 'Nuevo apunte'}</h2>
        <label className="field">Tipo
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>{KINDS.map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</select>
        </label>
        <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Estructura de edición" /></label>
        <label className="field">Texto
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 260 }} />
          <span className="muted small" style={{ fontWeight: 400 }}>«- » lista · «[ ] » casilla · «### » subtítulo · «&gt; » cita · **negrita**</span>
        </label>
        <button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        {entry && <button type="button" className="btn ghost" onClick={del}><Trash size={16} /> Borrar apunte</button>}
      </form>
    </Sheet>
  )
}

function TitleInput({ video, onSave }: { video: Video; onSave: (t: string) => void }) {
  const [v, setV] = useState(video.title)
  useEffect(() => setV(video.title), [video.title])
  return <textarea className="page-title title-input" rows={1} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v.trim() && v !== video.title && onSave(v.trim())} aria-label="Título" />
}
function DescInput({ video, onSave }: { video: Video; onSave: (t: string) => void }) {
  const [v, setV] = useState(video.description ?? '')
  useEffect(() => setV(video.description ?? ''), [video.description])
  return <textarea className="desc" rows={3} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (video.description ?? '') && onSave(v)} placeholder="De qué va el vídeo, qué cuentas…" aria-label="Descripción" />
}
function AutoText({ label, value, placeholder, onSave }: { label: string; value: string | null; placeholder: string; onSave: (t: string) => void }) {
  const [v, setV] = useState(value ?? '')
  useEffect(() => setV(value ?? ''), [value])
  return (
    <label className="field">{label}
      <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (value ?? '') && onSave(v)} placeholder={placeholder} style={{ minHeight: 110 }} />
    </label>
  )
}
