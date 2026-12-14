import { useState } from 'react'
import { Sheet } from './Sheet'
import { useStore } from '../lib/store'
import { FLOWS } from '../lib/flows'
import { nextSunday, isoDow, nice } from '../lib/dates'
import { FLOW_LABEL, type Flow, type Idea, type Status } from '../lib/types'

/** Nuevo vídeo (lo normal será que lo meta Claude; esto es por si acaso) */
export function VideoForm({ onClose, idea }: { onClose: () => void; idea?: Idea }) {
  const { addVideo, videos } = useStore()
  const [title, setTitle] = useState(idea?.idea ?? '')
  const [flow, setFlow] = useState<Flow>(idea?.format?.toLowerCase().includes('short') ? 'short' : 'grabado')
  const [date, setDate] = useState<string>(nextSunday(nextSunday()))
  const [noDate, setNoDate] = useState(false)
  const tabletBusy = videos.some((v) => v.status === 'tablet')
  const [status, setStatus] = useState<Status>('en_curso')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const err = await addVideo({ title: title.trim(), flow, publish_date: noDate ? null : date, status, idea_id: idea?.id ?? null })
    setBusy(false)
    if (err) setError(err); else onClose()
  }

  return (
    <Sheet onClose={onClose} label="Nuevo vídeo">
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <h2 className="h2">Nuevo vídeo</h2>
        <label className="field">Título (provisional vale)
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Londres · día 1" />
        </label>
        <div className="field">Tipo
          <div className="seg" style={{ ['--n' as string]: 3 }}>
            {(Object.keys(FLOWS) as Flow[]).map((f) => (
              <button type="button" key={f} aria-pressed={flow === f} onClick={() => setFlow(f)}>{FLOW_LABEL[f]}</button>
            ))}
          </div>
          <span className="muted small" style={{ fontWeight: 400 }}>{FLOWS[flow].length} pasos: {FLOWS[flow].map((s) => s.name).join(' → ')}</span>
        </div>
        <label className="field">Se publica el
          <input type="date" value={date} disabled={noDate} onChange={(e) => setDate(e.target.value)} />
          {!noDate && isoDow(date) !== 7 && <span className="muted small" style={{ fontWeight: 400 }}>Ojo: no es domingo ({nice(date)}).</span>}
        </label>
        <label className="row small" style={{ fontWeight: 600 }}>
          <input type="checkbox" checked={noDate} onChange={(e) => setNoDate(e.target.checked)} /> Sin fecha todavía (se va construyendo poco a poco)
        </label>
        <div className="field">¿Dónde está?
          <div className="seg">
            <button type="button" aria-pressed={status === 'en_curso'} onClick={() => setStatus('en_curso')}>🎬 En curso</button>
            <button type="button" aria-pressed={status === 'tablet'} disabled={tabletBusy} onClick={() => setStatus('tablet')}>✂️ En la tablet{tabletBusy ? ' (ocupada)' : ''}</button>
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy || !title.trim()}>{busy ? 'Guardando…' : 'Crear vídeo'}</button>
      </form>
    </Sheet>
  )
}
