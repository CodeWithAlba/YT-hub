import { useEffect, useState } from 'react'
import { Microphone, Plus, Trash } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { CLAUDE_URL } from '../lib/claude'
import { nice, today } from '../lib/dates'
import { Sheet } from '../components/Sheet'

export interface Story { id: string; day: string; body: string; source: 'alba' | 'claude'; used_in: string | null; created_at: string }

/** Diario de historias: cosas sueltas de tu día a día. De aquí salen ideas, ganchos y la rama Historias de tu cerebro. */
export function Diario() {
  const [items, setItems] = useState<Story[] | null>(null)
  const [adding, setAdding] = useState(false)
  const load = async () => {
    const { data } = await supabase.from('stories').select('*').order('day', { ascending: false }).order('created_at', { ascending: false })
    setItems((data ?? []) as Story[])
  }
  useEffect(() => { load() }, [])
  const del = async (id: string) => { if (!confirm('¿Borrar esta historia?')) return; await supabase.from('stories').delete().eq('id', id); load() }
  const days = [...new Set((items ?? []).map((s) => s.day))]

  return (
    <>
      <header className="stack" style={{ gap: 4 }}>
        <p className="eyebrow">Lo que te pasa</p>
        <h1 className="h1">Diario</h1>
        <p className="muted small" style={{ margin: 0 }}>Cosas sueltas de tu día, aunque parezcan pequeñas. De aquí salen ideas y ganchos que suenan a ti.</p>
      </header>

      <a className="card idea-cta" href={CLAUDE_URL} target="_blank" rel="noreferrer">
        <span className="idea-icon"><Microphone size={20} weight="fill" /></span>
        <span className="stack" style={{ gap: 2, flex: 1 }}>
          <b style={{ fontSize: 15.5 }}>Cuéntale tu día a Claude</b>
          <span className="muted small">Hablando. Ella apunta aquí lo que tenga historia.</span>
        </span>
        <span className="muted">›</span>
      </a>

      {items && !items.length && <p className="note">Aún vacío. Lo que le cuentes a Claude de tu día irá apareciendo aquí.</p>}
      {days.map((d) => (
        <section key={d} className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">{nice(d)}</span>
          <div className="card list-card">
            {(items ?? []).filter((s) => s.day === d).map((s) => (
              <div key={s.id} className="list-row" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                <span style={{ flex: 1, fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-line' }}>{s.body}</span>
                {s.used_in && <span className="pill xs ok">Usada ✓</span>}
                <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => del(s.id)} aria-label="Borrar"><Trash size={14} /></button>
              </div>
            ))}
          </div>
        </section>
      ))}

      <button className="fab" onClick={() => setAdding(true)} aria-label="Apuntar una historia"><Plus size={26} weight="bold" /></button>
      {adding && <StoryForm onClose={() => setAdding(false)} onSaved={load} />}
    </>
  )
}

function StoryForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [body, setBody] = useState('')
  const [day, setDay] = useState(today())
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    await supabase.from('stories').insert({ body: body.trim(), day })
    onSaved(); onClose()
  }
  return (
    <Sheet onClose={onClose} label="Historia">
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <h2 className="h2">Apuntar una historia</h2>
        <label className="field">Qué ha pasado<textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Lo que sea: algo que te hizo gracia, un plan, algo que aprendiste…" style={{ minHeight: 160 }} autoFocus /></label>
        <label className="field">Día<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <button className="btn" disabled={!body.trim()}>Guardar</button>
      </form>
    </Sheet>
  )
}
