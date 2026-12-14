import { useState } from 'react'
import { Sheet } from './Sheet'
import { useStore } from '../lib/store'

const REASONS = ['Cansada', 'Planes', 'Mal día', 'Mucho curro', 'Otro']

/** "Hoy no": un toque y el plan se recoloca solo */
export function SkipSheet({ onClose }: { onClose: () => void }) {
  const { skipToday } = useStore()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (r: string) => { setBusy(true); await skipToday(r, note); setBusy(false); onClose() }
  return (
    <Sheet onClose={onClose} label="Hoy no">
      <h2 className="h2">Hoy no, y no pasa nada 🩷</h2>
      <p className="muted" style={{ margin: 0 }}>Lo de hoy se recoloca solo. Si quieres, dime por qué (es solo para ti).</p>
      <div className="row wrap">
        {REASONS.map((r) => (
          <button key={r} className="chip" aria-pressed={reason === r} disabled={busy}
            onClick={() => (r === 'Otro' ? setReason(r) : save(r))}>{r}</button>
        ))}
      </div>
      {reason === 'Otro' && (
        <>
          <label className="field">¿Qué ha pasado?
            <input value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </label>
          <button className="btn" disabled={busy} onClick={() => save('Otro')}>Guardar</button>
        </>
      )}
      <button className="btn ghost" disabled={busy} onClick={() => save('Sin motivo')}>Saltar sin motivo</button>
    </Sheet>
  )
}
