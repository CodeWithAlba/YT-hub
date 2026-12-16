import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, PencilSimple, Trash } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { short } from '../lib/dates'
import { SOURCE_EMOJI, SOURCE_LABEL, videoColor, STATUS_EMOJI, STATUS_LABEL } from '../lib/types'
import { openVideo } from '../lib/nav'
import { Md } from '../components/Md'
import { VideoForm } from '../components/VideoForm'

const FORMATS = ['Vídeo largo', 'Short', 'Serie']
const SEASONS = ['Cualquiera', 'Primavera', 'Verano', 'Otoño', 'Invierno']

/** Página de una idea: todo lo apuntado, editable, y el paso a vídeo */
export function IdeaPage({ id, go }: { id: string; go: (t: string) => void }) {
  const { ideas, videos, updateIdea, deleteIdea, loaded } = useStore()
  const idea = ideas.find((i) => i.id === id)
  const [name, setName] = useState(idea?.idea ?? '')
  const [description, setDescription] = useState(idea?.description ?? '')
  const [inspiration, setInspiration] = useState(idea?.inspiration ?? '')
  const [editInsp, setEditInsp] = useState(false)
  const [toVideo, setToVideo] = useState(false)
  const converting = useRef(false)

  useEffect(() => { if (idea) { setName(idea.idea); setDescription(idea.description ?? ''); setInspiration(idea.inspiration ?? '') } }, [idea?.id])
  // Al convertirla, abrir directamente la página del vídeo nuevo
  const video = videos.find((v) => v.id === idea?.video_id) ?? videos.find((v) => v.idea_id === id)
  useEffect(() => { if (converting.current && video) { converting.current = false; openVideo(video.id) } }, [video?.id])

  if (!idea) return loaded ? <p className="note">Esta idea ya no existe. <button className="btn ghost sm" onClick={() => go('ideas')}>Ir a Ideas</button></p> : null
  const save = (patch: Parameters<typeof updateIdea>[1]) => updateIdea(idea.id, patch)

  return (
    <>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onClick={() => go('ideas')}><ArrowLeft size={16} /> Ideas</button>

      <header className="stack" style={{ gap: 8 }}>
        <p className="eyebrow">{SOURCE_EMOJI[idea.source]} {SOURCE_LABEL[idea.source]} · {short(idea.created_on)}</p>
        <textarea className="page-title title-input" rows={1} value={name} onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name !== idea.idea && save({ idea: name.trim() })} aria-label="Idea" />
      </header>

      <div className="video-grid">
        <div className="stack" style={{ gap: 16 }}>
          <section className="card" style={{ gap: 12 }}>
            <div className="row wrap" style={{ gap: 10 }}>
              <label className="field" style={{ flex: '1 1 140px' }}>Formato
                <select value={idea.format ?? FORMATS[0]} onChange={(e) => save({ format: e.target.value })}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select>
              </label>
              <label className="field" style={{ flex: '1 1 140px' }}>Estación
                <select value={idea.season ?? SEASONS[0]} onChange={(e) => save({ season: e.target.value })}>{SEASONS.map((f) => <option key={f}>{f}</option>)}</select>
              </label>
            </div>
            {video ? (
              <button className="check-row" onClick={() => openVideo(video.id)} style={{ cursor: 'pointer', gap: 10 }}>
                <span style={{ width: 10, height: 10, borderRadius: 99, background: videoColor(video.id), flexShrink: 0 }} />
                <span className="stack" style={{ gap: 2, flex: 1 }}>
                  <b>Ya es un vídeo: «{video.title}»</b>
                  <span className="muted small">{STATUS_EMOJI[video.status]} {STATUS_LABEL[video.status]} · toca para abrirlo</span>
                </span>
                <span className="muted">›</span>
              </button>
            ) : (
              <button className="btn" onClick={() => { converting.current = true; setToVideo(true) }}>Convertir en vídeo</button>
            )}
          </section>

          <section className="card" style={{ gap: 8 }}>
            <label className="field">📝 Descripción
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} onBlur={() => description !== (idea.description ?? '') && save({ description })}
                placeholder="De qué va, qué saldría, cómo lo grabarías…" style={{ minHeight: 160 }} />
            </label>
          </section>
        </div>

        <section className="card" style={{ gap: 10 }}>
          <div className="between">
            <h2 className="h2">✨ Inspiración y por qué</h2>
            <button className="icon-btn" onClick={() => { if (editInsp && inspiration !== (idea.inspiration ?? '')) save({ inspiration }); setEditInsp((e) => !e) }} aria-label={editInsp ? 'Guardar' : 'Editar'}>
              <PencilSimple size={15} />
            </button>
          </div>
          {editInsp ? (
            <>
              <textarea value={inspiration} onChange={(e) => setInspiration(e.target.value)} style={{ minHeight: 200 }} placeholder="Un vídeo, una creadora, un dato…" />
              <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => { save({ inspiration }); setEditInsp(false) }}>Guardar</button>
            </>
          ) : idea.inspiration ? <Md text={idea.inspiration} /> : <p className="muted small" style={{ margin: 0 }}>Nada apuntado. Toca el lápiz para añadir un vídeo de referencia o de dónde salió la idea.</p>}
        </section>
      </div>

      <button className="btn ghost" style={{ alignSelf: 'center' }} onClick={() => { if (confirm('¿Borrar esta idea?')) { deleteIdea(idea.id); go('ideas') } }}><Trash size={18} /> Borrar idea</button>
      {toVideo && <VideoForm idea={idea} onClose={() => setToVideo(false)} />}
    </>
  )
}
