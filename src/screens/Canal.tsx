import { useEffect, useState } from 'react'
import { PencilSimple, Plus } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { Sheet } from '../components/Sheet'
import { Linkify } from '../components/Bits'
import { StatsCard } from '../components/StatsCard'

interface Section { id: string; sort: number; emoji: string | null; title: string; body: string }

/** Canal: la identidad del canal (nicho, pilares, tono, creadoras que me inspiran…). Editable aquí y por Claude. */
export function Canal() {
  const [sections, setSections] = useState<Section[] | null>(null)
  const [edit, setEdit] = useState<Section | 'new' | null>(null)

  const load = async () => {
    const { data } = await supabase.from('canal_sections').select('id, sort, emoji, title, body').order('sort')
    setSections((data ?? []) as Section[])
  }
  useEffect(() => { load() }, [])

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">@albaruii</p>
        <h1 className="h1">Mi canal</h1>
      </header>
      <StatsCard />
      {sections?.map((s) => (
        <section key={s.id} className="card" style={{ gap: 10 }}>
          <div className="between">
            <h2 className="h2">{s.emoji ? `${s.emoji} ` : ''}{s.title}</h2>
            <button className="icon-btn" onClick={() => setEdit(s)} aria-label={`Editar ${s.title}`}><PencilSimple size={16} /></button>
          </div>
          <Body text={s.body} />
        </section>
      ))}
      {sections && <button className="btn secondary" onClick={() => setEdit('new')}><Plus size={18} /> Añadir sección</button>}
      {edit && <SectionForm section={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

/** Líneas que empiezan por "- " se pintan como lista */
function Body({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim())
  return (
    <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14.5, lineHeight: 1.5, color: 'var(--ink-2)' }}>
      {lines.map((l, i) => l.startsWith('- ')
        ? <li key={i}><Linkify text={l.slice(2)} /></li>
        : <p key={i} style={{ margin: '0 0 0 -18px' }}><Linkify text={l} /></p>)}
    </ul>
  )
}

function SectionForm({ section, onClose, onSaved }: { section: Section | null; onClose: () => void; onSaved: () => void }) {
  const [emoji, setEmoji] = useState(section?.emoji ?? '')
  const [title, setTitle] = useState(section?.title ?? '')
  const [body, setBody] = useState(section?.body ?? '')
  const [busy, setBusy] = useState(false)
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    if (section) await supabase.from('canal_sections').update({ emoji: emoji || null, title, body, updated_at: new Date().toISOString() }).eq('id', section.id)
    else await supabase.from('canal_sections').insert({ emoji: emoji || null, title, body, sort: 100 })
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
        <label className="field">Contenido <span className="muted" style={{ fontWeight: 400 }}>(líneas con "- " = lista; pega enlaces de vídeos y quedan clicables)</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 240 }} />
        </label>
        <button className="btn" disabled={busy || !title.trim()}>Guardar</button>
        {section && <button type="button" className="btn ghost" onClick={remove}>Borrar sección</button>}
      </form>
    </Sheet>
  )
}
