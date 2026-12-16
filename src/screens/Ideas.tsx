import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { Sheet } from '../components/Sheet'
import { navigate } from '../lib/nav'
import { SOURCE_EMOJI, SOURCE_LABEL, type Idea, type Source } from '../lib/types'

const FORMATS = ['Vídeo largo', 'Short', 'Serie']
const SEASONS = ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno']

/** Banco de ideas: fecha, idea, inspiración, formato y estación */
export function Ideas() {
  const { ideas } = useStore()
  const [adding, setAdding] = useState(false)
  const [who, setWho] = useState<Source | 'todas'>('todas')
  const shown = who === 'todas' ? ideas : ideas.filter((i) => i.source === who)
  const free = shown.filter((i) => !i.video_id)
  const used = shown.filter((i) => i.video_id)
  const count = (s: Source) => ideas.filter((i) => i.source === s).length

  const card = (i: Idea) => (
    <button key={i.id} className="list-row" onClick={() => navigate(`idea/${i.id}`)}>
      <span className="stack" style={{ gap: 5, flex: 1, minWidth: 0 }}>
        <b className="list-title">{i.idea.replace(/^\s*short\s*[:·-]\s*/i, '')}</b>
        <span className="row wrap" style={{ gap: 5 }}>
          <span className={`pill xs src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source].replace('De ', '')}</span>
          {i.format && <span className="pill xs">{i.format === 'Short' ? '📱 Short' : i.format === 'Vídeo largo' ? '🎞️ Vídeo' : i.format}</span>}
          {i.season && i.season !== 'Cualquiera' && <span className="pill xs">{i.season}</span>}
          {i.video_id && <span className="pill xs ok">Ya es vídeo ✓</span>}
        </span>
      </span>
      <span className="muted">›</span>
    </button>
  )

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Banco de ideas</p>
        <h1 className="h1">Ideas</h1>
      </header>
      {!ideas.length && <p className="note">Aquí acabarán las ideas que le mandes a Claude por audio. También puedes apuntar una tú.</p>}
      {ideas.length > 0 && (
        <div className="seg sm">
          <button aria-pressed={who === 'todas'} onClick={() => setWho('todas')}>Todas · {ideas.length}</button>
          {(['alba', 'claude', 'vidiq'] as Source[]).filter((s) => count(s) > 0).map((s) => (
            <button key={s} aria-pressed={who === s} onClick={() => setWho(s)}>{SOURCE_EMOJI[s]} {s === 'alba' ? 'Mías' : s === 'claude' ? 'Claude' : 'vidIQ'} · {count(s)}</button>
          ))}
        </div>
      )}
      {free.length > 0 && <div className="card list-card">{free.map(card)}</div>}
      {used.length > 0 && <h2 className="h2" style={{ marginTop: 8 }}>Ya convertidas</h2>}
      {used.length > 0 && <div className="card list-card">{used.map(card)}</div>}
      <button className="fab" onClick={() => setAdding(true)} aria-label="Nueva idea"><Plus size={26} weight="bold" /></button>
      {adding && <IdeaForm onClose={() => setAdding(false)} />}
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
