import { useState } from 'react'
import { Plus, Trash } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { short } from '../lib/dates'
import { Sheet } from '../components/Sheet'
import { VideoForm } from '../components/VideoForm'
import { IdeaSheet } from '../components/IdeaSheet'
import { Linkify } from '../components/Bits'
import { Inspiracion } from './Inspiracion'
import { SOURCE_EMOJI, SOURCE_LABEL, type Idea, type Source } from '../lib/types'

const FORMATS = ['Vídeo largo', 'Short', 'Serie']
const SEASONS = ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno']

/** Banco de ideas: fecha, idea, inspiración, formato y estación */
export function Ideas() {
  const { ideas, deleteIdea } = useStore()
  const [adding, setAdding] = useState(false)
  const [toVideo, setToVideo] = useState<Idea | null>(null)
  const [openIdea, setOpenIdea] = useState<Idea | null>(null)
  const [view, setView] = useState<'ideas' | 'insp'>(() => (window.location.hash.includes('inspiracion') ? 'insp' : 'ideas'))
  const [who, setWho] = useState<Source | 'todas'>('todas')
  const shown = who === 'todas' ? ideas : ideas.filter((i) => i.source === who)
  const free = shown.filter((i) => !i.video_id)
  const used = shown.filter((i) => i.video_id)
  const count = (s: Source) => ideas.filter((i) => i.source === s).length

  const card = (i: Idea) => (
    <article key={i.id} className="card" style={{ gap: 10, cursor: 'pointer' }} onClick={() => setOpenIdea(i)}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <b style={{ fontSize: 16 }}>{i.idea}</b>
        <button className="btn ghost sm" onClick={(e) => { e.stopPropagation(); if (confirm('¿Borrar esta idea?')) deleteIdea(i.id) }} aria-label="Borrar idea"><Trash size={16} /></button>
      </div>
      {i.description && <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.45 }}>{i.description}</p>}
      {i.inspiration && <p className="muted small" style={{ margin: 0 }}>Inspiración: <Linkify text={i.inspiration} /></p>}
      <div className="row wrap">
        <span className={`pill src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source]}</span>
        <span className="pill">{short(i.created_on)}</span>
        {i.format && <span className="pill accent">{i.format}</span>}
        {i.season && i.season !== 'Cualquiera' && <span className="pill">{i.season}</span>}
        {i.video_id ? <span className="pill ok">Ya es vídeo ✓</span>
          : <button className="btn secondary sm" onClick={(e) => { e.stopPropagation(); setToVideo(i) }}>Convertir en vídeo</button>}
      </div>
    </article>
  )

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">{view === 'ideas' ? 'Banco de ideas' : 'Lo que me inspira'}</p>
        <h1 className="h1">{view === 'ideas' ? 'Ideas' : 'Inspiración'}</h1>
      </header>
      <div className="seg">
        <button aria-pressed={view === 'ideas'} onClick={() => setView('ideas')}>💡 Ideas</button>
        <button aria-pressed={view === 'insp'} onClick={() => setView('insp')}>✨ Inspiración</button>
      </div>
      {view === 'insp' ? <Inspiracion /> : <>
      {!ideas.length && <p className="note">Aquí acabarán las ideas que le mandes a Claude por audio. También puedes apuntar una tú.</p>}
      {ideas.length > 0 && (
        <div className="row wrap" style={{ gap: 6 }}>
          <button className="chip" aria-pressed={who === 'todas'} onClick={() => setWho('todas')}>Todas · {ideas.length}</button>
          {(['alba', 'claude', 'vidiq'] as Source[]).filter((s) => count(s) > 0).map((s) => (
            <button key={s} className="chip" aria-pressed={who === s} onClick={() => setWho(s)}>{SOURCE_EMOJI[s]} {SOURCE_LABEL[s]} · {count(s)}</button>
          ))}
        </div>
      )}
      {free.map(card)}
      {used.length > 0 && <h2 className="h2" style={{ marginTop: 8 }}>Ya convertidas</h2>}
      {used.map(card)}
      <button className="fab" onClick={() => setAdding(true)} aria-label="Nueva idea"><Plus size={26} weight="bold" /></button>
      </>}
      {adding && <IdeaForm onClose={() => setAdding(false)} />}
      {openIdea && <IdeaSheet idea={openIdea} onClose={() => setOpenIdea(null)} onToVideo={setToVideo} />}
      {toVideo && <VideoForm idea={toVideo} onClose={() => setToVideo(null)} />}
    </>
  )
}

function IdeaForm({ onClose }: { onClose: () => void }) {
  const { addIdea } = useStore()
  const [idea, setIdea] = useState('')
  const [description, setDescription] = useState('')
  const [inspiration, setInspiration] = useState('')
  const [format, setFormat] = useState(FORMATS[0])
  const [season, setSeason] = useState(SEASONS[0])
  const [busy, setBusy] = useState(false)
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    await addIdea({ idea: idea.trim(), description: description.trim() || null, inspiration: inspiration.trim() || null, format, season })
    setBusy(false); onClose()
  }
  return (
    <Sheet onClose={onClose} label="Nueva idea">
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <h2 className="h2">Nueva idea</h2>
        <label className="field">Idea
          <input required value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Reset de primavera" />
        </label>
        <label className="field">Descripción
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Comprar flores, decorar la casa, cambiar la ropa de cama…" />
        </label>
        <label className="field">Inspiración (opcional)
          <input value={inspiration} onChange={(e) => setInspiration(e.target.value)} placeholder="Un vídeo de Clarisse…" />
        </label>
        <label className="field">Formato
          <select value={format} onChange={(e) => setFormat(e.target.value)}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select>
        </label>
        <label className="field">Estación
          <select value={season} onChange={(e) => setSeason(e.target.value)}>{SEASONS.map((f) => <option key={f}>{f}</option>)}</select>
        </label>
        <button className="btn" disabled={busy || !idea.trim()}>Guardar idea</button>
      </form>
    </Sheet>
  )
}
