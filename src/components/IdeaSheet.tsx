import { useState } from 'react'
import { Sheet } from './Sheet'
import { useStore } from '../lib/store'
import { short } from '../lib/dates'
import { SOURCE_EMOJI, SOURCE_LABEL, type Idea } from '../lib/types'

const FORMATS = ['Vídeo largo', 'Short', 'Serie']
const SEASONS = ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno']

/** Ficha de una idea: todo editable */
export function IdeaSheet({ idea: initial, onClose, onToVideo }: { idea: Idea; onClose: () => void; onToVideo: (i: Idea) => void }) {
  const { ideas, updateIdea, deleteIdea, videos } = useStore()
  const idea = ideas.find((i) => i.id === initial.id) ?? initial
  const [name, setName] = useState(idea.idea)
  const [description, setDescription] = useState(idea.description ?? '')
  const [inspiration, setInspiration] = useState(idea.inspiration ?? '')
  const video = videos.find((v) => v.id === idea.video_id)
  const save = (patch: Partial<Idea>) => updateIdea(idea.id, patch)

  return (
    <Sheet onClose={onClose} label={idea.idea}>
      <p className="eyebrow">{SOURCE_EMOJI[idea.source]} {SOURCE_LABEL[idea.source]} · {short(idea.created_on)}</p>
      <input className="h2" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== idea.idea && save({ idea: name.trim() })}
        style={{ border: 'none', background: 'none', padding: 0, width: '100%' }} aria-label="Idea" />
      <section className="card">
        <label className="field">Descripción
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} onBlur={() => description !== (idea.description ?? '') && save({ description })} placeholder="De qué va, qué saldría…" />
        </label>
        <label className="field">Inspiración
          <input value={inspiration} onChange={(e) => setInspiration(e.target.value)} onBlur={() => inspiration !== (idea.inspiration ?? '') && save({ inspiration })} placeholder="Un vídeo, una creadora…" />
        </label>
        <div className="row">
          <label className="field" style={{ flex: 1 }}>Formato
            <select value={idea.format ?? FORMATS[0]} onChange={(e) => save({ format: e.target.value })}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select>
          </label>
          <label className="field" style={{ flex: 1 }}>Estación
            <select value={idea.season ?? SEASONS[0]} onChange={(e) => save({ season: e.target.value })}>{SEASONS.map((f) => <option key={f}>{f}</option>)}</select>
          </label>
        </div>
      </section>
      {video ? <p className="note" style={{ margin: 0 }}>Ya es el vídeo «{video.title}» ✓</p>
        : <button className="btn" onClick={() => { onClose(); onToVideo(idea) }}>Convertir en vídeo</button>}
      <button className="btn ghost" onClick={() => { if (confirm('¿Borrar esta idea?')) { deleteIdea(idea.id); onClose() } }}>Borrar idea</button>
    </Sheet>
  )
}
