import { useState } from 'react'
import { Check, Trash } from '@phosphor-icons/react'
import { Sheet } from './Sheet'
import { useStore } from '../lib/store'
import { ENOUGH } from '../lib/flows'
import { addDays, nice } from '../lib/dates'
import { FLOW_LABEL, STATUS_EMOJI, STATUS_LABEL, type Status, type Video } from '../lib/types'

/** Ficha de un vídeo: checklist, fecha, estado y lo que he aprendido */
export function VideoSheet({ video: initial, onClose }: { video: Video; onClose: () => void }) {
  const { videos, steps, plan, updateVideo, deleteVideo, toggleStep } = useStore()
  const video = videos.find((v) => v.id === initial.id) ?? initial
  const mine = steps.filter((s) => s.video_id === video.id).sort((a, b) => a.idx - b.idx)
  const done = mine.filter((s) => s.done_at).length
  const ready = plan.readyOn.get(video.id)
  const risky = plan.risky.some((v) => v.id === video.id)
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState(video.notes ?? '')
  const [learned, setLearned] = useState(video.learned ?? '')
  const [title, setTitle] = useState(video.title)
  const [description, setDescription] = useState(video.description ?? '')

  const set = async (patch: Partial<Video>) => { setError(await updateVideo(video.id, patch)) }
  const planB = () => set({ publish_date: addDays(video.publish_date!, 14) })

  return (
    <Sheet onClose={onClose} label={video.title}>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">{STATUS_EMOJI[video.status]} {STATUS_LABEL[video.status]} · {FLOW_LABEL[video.flow]}</p>
        <input className="h2" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== video.title && set({ title: title.trim() })}
          style={{ border: 'none', background: 'none', padding: 0, width: '100%' }} aria-label="Título" />
        <textarea className="desc" value={description} onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== (video.description ?? '') && set({ description })}
          placeholder="Descripción: de qué va el vídeo, qué cuentas…" aria-label="Descripción" rows={2} />
      </div>

      {risky && video.publish_date && (
        <div className="card" style={{ background: 'var(--warn-bg)', boxShadow: 'none' }}>
          <p style={{ margin: 0, color: 'var(--warn)', fontWeight: 600 }}>Ni usando el finde da tiempo a dejarlo programado antes del {nice(addDays(video.publish_date, -2))} (2 días antes de que salga).</p>
          <p className="small" style={{ margin: 0 }}>Puedes meter alguna sesión extra o tirar del plan B sin culpa.</p>
          <button className="btn secondary sm" onClick={planB}>Plan B: publicar el {nice(addDays(video.publish_date, 14))}</button>
        </div>
      )}

      <section className="card">
        <div className="between">
          <h3 className="h3">Pasos</h3>
          <span className="pill accent">{done}/{mine.length}</span>
        </div>
        <div className="bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} /></div>
        <div>
          {mine.map((s) => (
            <div key={s.id}>
              <div className="row" style={{ gap: 0 }}>
                <button className="check-row" onClick={() => toggleStep(s)} aria-pressed={!!s.done_at}>
                  <span className={`box ${s.done_at ? 'on' : ''}`}>{s.done_at && <Check size={16} weight="bold" />}</span>
                  <span className={s.done_at ? 'done' : ''} style={{ flex: 1 }}>{s.name}</span>
                </button>
                {ENOUGH[s.name] && <button className="btn ghost sm" onClick={() => setOpen(open === s.id ? null : s.id)} aria-label="¿Cuándo está suficiente?">?</button>}
              </div>
              {open === s.id && <p className="enough" style={{ margin: '0 0 8px' }}>Suficiente: {ENOUGH[s.name]}</p>}
            </div>
          ))}
        </div>
        {ready && video.status !== 'programado' && video.status !== 'subido' && <p className="muted small" style={{ margin: 0 }}>Con el ritmo actual, listo el {nice(ready)}.</p>}
      </section>

      <section className="card">
        <label className="field">Se publica el
          <input type="date" value={video.publish_date ?? ''} onChange={(e) => set({ publish_date: e.target.value || null })} />
        </label>
        <label className="field">Estado
          <select value={video.status} onChange={(e) => set({ status: e.target.value as Status })}>
            {(['en_curso', 'tablet', 'programado', 'subido'] as Status[]).map((s) => (
              <option key={s} value={s}>{STATUS_EMOJI[s]} {STATUS_LABEL[s]}</option>
            ))}
          </select>
        </label>
        {error && <div className="error">{error}</div>}
      </section>

      <section className="card">
        <label className="field">Notas
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (video.notes ?? '') && set({ notes })} placeholder="Qué hay grabado, ideas para el gancho…" />
        </label>
        <label className="field">Lo que he aprendido con este vídeo ✨
          <textarea value={learned} onChange={(e) => setLearned(e.target.value)} onBlur={() => learned !== (video.learned ?? '') && set({ learned })} placeholder="La soltura también cuenta: qué te ha salido más fácil esta vez" />
        </label>
      </section>

      <button className="btn ghost" onClick={() => { if (confirm('¿Borrar este vídeo y sus pasos?')) { deleteVideo(video.id); onClose() } }}>
        <Trash size={18} /> Borrar vídeo
      </button>
    </Sheet>
  )
}
