import { useEffect, useState } from 'react'
import { PencilSimple, Plus } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { Sheet } from '../components/Sheet'
import { Linkify } from '../components/Bits'

type Layout = 'texto' | 'lista' | 'fichas' | 'sino' | 'pasos' | 'checklist' | 'etiquetas'
interface Section { id: string; sort: number; emoji: string | null; title: string; body: string; layout: Layout }

const LAYOUTS: { id: Layout; label: string; hint: string }[] = [
  { id: 'texto', label: 'Texto', hint: 'Párrafos normales.' },
  { id: 'fichas', label: 'Fichas', hint: 'Una ficha por línea: «Título: lo que sea».' },
  { id: 'sino', label: 'Sí / No', hint: 'Líneas con «+ » van a Sí y con «- » a No.' },
  { id: 'pasos', label: 'Pasos', hint: 'Un paso por línea: «Nombre: detalle».' },
  { id: 'checklist', label: 'Checklist', hint: 'Una comprobación por línea.' },
  { id: 'etiquetas', label: 'Etiquetas', hint: 'Una etiqueta por línea.' },
  { id: 'lista', label: 'Lista', hint: 'Líneas con «- » como viñetas.' },
]

/** Canal: la identidad del canal (nicho, pilares, tono, creadoras que me inspiran…). Editable aquí y por Claude. */
export function Canal() {
  const [sections, setSections] = useState<Section[] | null>(null)
  const [edit, setEdit] = useState<Section | 'new' | null>(null)

  const load = async () => {
    const { data } = await supabase.from('canal_sections').select('id, sort, emoji, title, body, layout').order('sort')
    setSections((data ?? []) as Section[])
  }
  useEffect(() => { load() }, [])

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">@albaruii</p>
        <h1 className="h1">Mi canal</h1>
        <p className="muted small" style={{ margin: 0 }}>Quién eres en el canal y cómo lo haces. Para mirarlo antes de planificar, titular o editar un vídeo.</p>
      </header>
      {sections?.map((s) => (
        <section key={s.id} className="card" style={{ gap: 10 }}>
          <div className="between">
            <h2 className="h2">{s.emoji ? `${s.emoji} ` : ''}{s.title}</h2>
            <button className="icon-btn" onClick={() => setEdit(s)} aria-label={`Editar ${s.title}`}><PencilSimple size={16} /></button>
          </div>
          <Body text={s.body} layout={s.layout} />
        </section>
      ))}
      {sections && <button className="btn secondary" onClick={() => setEdit('new')}><Plus size={18} /> Añadir sección</button>}
      {edit && <SectionForm section={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

const split = (l: string) => { const k = l.indexOf(': '); return k > 0 && k < 48 ? [l.slice(0, k), l.slice(k + 2)] : [l, ''] }
const P = { margin: 0, fontSize: 14.5, lineHeight: 1.55, color: 'var(--ink-2)' } as const

/** Cada sección se pinta según su formato. Las líneas con «* » son una nota al pie. */
function Body({ text, layout }: { text: string; layout: Layout }) {
  const all = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const notes = all.filter((l) => l.startsWith('* ')).map((l) => l.slice(2))
  const lines = all.filter((l) => !l.startsWith('* ')).map((l) => (layout !== 'sino' && l.startsWith('- ') ? l.slice(2) : l))
  const foot = notes.map((n, i) => <p key={`n${i}`} className="muted small" style={{ margin: 0, lineHeight: 1.5 }}><Linkify text={n} /></p>)

  let body: React.ReactNode
  if (layout === 'texto') body = lines.map((l, i) => <p key={i} style={{ ...P, fontSize: 15.5, color: 'var(--ink)' }}><Linkify text={l} /></p>)
  else if (layout === 'fichas') body = (
    <div className="tiles">{lines.map((l, i) => { const [t, d] = split(l); return (
      <div key={i} className="tile"><b>{t}</b>{d && <span><Linkify text={d} /></span>}</div>) })}</div>)
  else if (layout === 'sino') {
    const yes = lines.filter((l) => l.startsWith('+ ')).map((l) => l.slice(2))
    const no = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
    body = (
      <div className="yesno">
        <div className="yes"><b>✓ Sí</b>{yes.map((l, i) => <span key={i}><Linkify text={l} /></span>)}</div>
        <div className="no"><b>✕ No</b>{no.map((l, i) => <span key={i}><Linkify text={l} /></span>)}</div>
      </div>)
  } else if (layout === 'pasos') body = (
    <ol className="steps">{lines.map((l, i) => { const [t, d] = split(l); return (
      <li key={i}><span className="num">{i + 1}</span><span className="stack" style={{ gap: 2 }}><b>{t}</b>{d && <span style={P}><Linkify text={d} /></span>}</span></li>) })}</ol>)
  else if (layout === 'checklist') body = (
    <div className="stack" style={{ gap: 8 }}>{lines.map((l, i) => <div key={i} className="row" style={{ gap: 10, alignItems: 'flex-start' }}><span className="ring" /><span style={{ ...P, color: 'var(--ink)' }}><Linkify text={l} /></span></div>)}</div>)
  else if (layout === 'etiquetas') body = <div className="row wrap" style={{ gap: 6 }}>{lines.map((l, i) => <span key={i} className="pill" style={{ whiteSpace: 'normal' }}>{l}</span>)}</div>
  else body = <ul style={{ ...P, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>{lines.map((l, i) => <li key={i}><Linkify text={l} /></li>)}</ul>
  return <>{body}{foot}</>
}

function SectionForm({ section, onClose, onSaved }: { section: Section | null; onClose: () => void; onSaved: () => void }) {
  const [emoji, setEmoji] = useState(section?.emoji ?? '')
  const [title, setTitle] = useState(section?.title ?? '')
  const [body, setBody] = useState(section?.body ?? '')
  const [layout, setLayout] = useState<Layout>(section?.layout ?? 'texto')
  const [busy, setBusy] = useState(false)
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    if (section) await supabase.from('canal_sections').update({ emoji: emoji || null, title, body, layout, updated_at: new Date().toISOString() }).eq('id', section.id)
    else await supabase.from('canal_sections').insert({ emoji: emoji || null, title, body, layout, sort: 100 })
    setBusy(false); onSaved(); onClose()
  }
  const remove = async () => {
    if (!section || !confirm(`¿Borrar «${section.title}»?`)) return
    await supabase.from('canal_sections').delete().eq('id', section.id)
    onSaved(); onClose()
  }
  return (
    <Sheet onClose={onClose} label={section ? section.title : 'Nueva sección'}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <h2 className="h2">{section ? 'Editar sección' : 'Nueva sección'}</h2>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ width: 80 }}>Emoji<input value={emoji} onChange={(e) => setEmoji(e.target.value)} /></label>
          <label className="field" style={{ flex: 1 }}>Título<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        </div>
        <label className="field">Cómo se ve
          <select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}>{LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
          <span className="muted small" style={{ fontWeight: 400 }}>{LAYOUTS.find((l) => l.id === layout)?.hint} Las líneas con «* » salen como nota.</span>
        </label>
        <label className="field">Contenido
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 240 }} />
        </label>
        <button className="btn" disabled={busy || !title.trim()}>Guardar</button>
        {section && <button type="button" className="btn ghost" onClick={remove}>Borrar sección</button>}
      </form>
    </Sheet>
  )
}
