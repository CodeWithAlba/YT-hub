import { useState } from 'react'
import { ArrowLeft } from '@phosphor-icons/react'
import { Sheet } from './Sheet'
import { useStore } from '../lib/store'
import { FLOWS } from '../lib/flows'
import { addDays, isoDow, nice, today } from '../lib/dates'
import { STATUS_EMOJI, STATUS_LABEL, STATUS_ORDER, type Flow, type Idea, type Status } from '../lib/types'

/** Crear: primero vídeo o short; si es vídeo, ya grabado o nuevo */
export function VideoForm({ onClose, idea }: { onClose: () => void; idea?: Idea }) {
  const { addVideo, videos } = useStore()
  const guess = idea?.format?.toLowerCase().includes('short') ? 'short' : idea ? 'video' : null
  const [kind, setKind] = useState<'video' | 'short' | null>(guess)
  const [flow, setFlow] = useState<Flow>('grabado')
  const [title, setTitle] = useState(idea?.idea ?? '')
  const [description, setDescription] = useState(idea?.description ?? '')
  const [date, setDate] = useState<string>(() => { const t = today(); const d = (3 - isoDow(t) + 7) % 7 || 7; return addDays(t, d + 7) })
  const [noDate, setNoDate] = useState(false)
  const tabletBusy = videos.some((v) => v.status === 'edicion')
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const realFlow: Flow = kind === 'short' ? 'short' : flow

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const err = await addVideo({ title: title.trim(), description: description.trim() || null, flow: realFlow, publish_date: noDate ? null : date, status: status ?? (realFlow === 'nuevo' ? 'planificacion' : 'grabado'), idea_id: idea?.id ?? null })
    setBusy(false)
    if (err) setError(err); else onClose()
  }

  if (!kind) return (
    <Sheet onClose={onClose} label="Crear">
      <h2 className="h2">¿Qué quieres crear?</h2>
      <button className="choice" onClick={() => setKind('video')}><b>🎞️ Vídeo</b>Vídeo largo para el canal</button>
      <button className="choice" onClick={() => setKind('short')}><b>📱 Short</b>Vertical y cortito, con su flujo ligero</button>
    </Sheet>
  )

  return (
    <Sheet onClose={onClose} label={kind === 'short' ? 'Nuevo short' : 'Nuevo vídeo'}>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="row">
          {!idea && <button type="button" className="icon-btn" onClick={() => setKind(null)} aria-label="Volver"><ArrowLeft size={18} /></button>}
          <h2 className="h2">{kind === 'short' ? 'Nuevo short' : 'Nuevo vídeo'}</h2>
        </div>
        {kind === 'video' && (
          <div className="field">¿Ya está grabado?
            <div className="seg">
              <button type="button" aria-pressed={flow === 'grabado'} onClick={() => setFlow('grabado')}>Ya grabado</button>
              <button type="button" aria-pressed={flow === 'nuevo'} onClick={() => setFlow('nuevo')}>Nuevo: planificar y grabar</button>
            </div>
          </div>
        )}
        <label className="field">Título (provisional vale)
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'short' ? 'Haul de invierno' : 'Londres · día 1'} />
        </label>
        <label className="field">Descripción
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="De qué va, qué quieres contar…" />
        </label>
        <label className="field">Se publica el
          <input type="date" value={date} disabled={noDate} onChange={(e) => setDate(e.target.value)} />
          {!noDate && isoDow(date) !== 3 && <span className="muted small" style={{ fontWeight: 400 }}>Ojo: no es miércoles ({nice(date)}).</span>}
        </label>
        <label className="row small" style={{ fontWeight: 600 }}>
          <input type="checkbox" checked={noDate} onChange={(e) => setNoDate(e.target.checked)} /> Sin fecha todavía
        </label>
        <label className="field">¿Dónde está?
          <select value={status ?? (realFlow === 'nuevo' ? 'planificacion' : 'grabado')} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUS_ORDER.filter((s) => s !== 'subido').map((s) => (
              <option key={s} value={s} disabled={s === 'edicion' && tabletBusy}>{STATUS_EMOJI[s]} {STATUS_LABEL[s]}{s === 'edicion' && tabletBusy ? ' (tablet ocupada)' : ''}</option>
            ))}
          </select>
        </label>
        <p className="muted small" style={{ margin: 0 }}>Pasos: {FLOWS[realFlow].map((s) => s.name).join(' → ')}</p>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy || !title.trim()}>{busy ? 'Guardando…' : 'Crear'}</button>
      </form>
    </Sheet>
  )
}
