import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../lib/store'
import { nice } from '../lib/dates'
import { STATUS_EMOJI, STATUS_LABEL, type Status, type Video } from '../lib/types'
import { VideoSheet } from '../components/VideoSheet'
import { VideoForm } from '../components/VideoForm'

const ORDER: Status[] = ['tablet', 'en_curso', 'programado', 'subido']

export function Tablero() {
  const { videos, steps, plan } = useStore()
  const [open, setOpen] = useState<Video | null>(null)
  const [adding, setAdding] = useState(false)

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Todos tus vídeos</p>
        <h1 className="h1">Tablero</h1>
      </header>
      {ORDER.map((st) => {
        const list = videos.filter((v) => v.status === st)
        if (!list.length && st !== 'tablet') return null
        return (
          <section key={st} className="stack">
            <div className="between">
              <h2 className="h2">{STATUS_EMOJI[st]} {STATUS_LABEL[st]}</h2>
              {st === 'tablet' && <span className="muted small">máx. 1</span>}
            </div>
            {!list.length && <p className="note" style={{ margin: 0 }}>La tablet está libre. Cuando empieces a editar un vídeo, muévelo aquí.</p>}
            {list.map((v) => {
              const mine = steps.filter((s) => s.video_id === v.id)
              const done = mine.filter((s) => s.done_at).length
              const risky = plan.risky.some((r) => r.id === v.id)
              return (
                <button key={v.id} className="video-row" onClick={() => setOpen(v)}>
                  <span className="emoji">{v.kind === 'short' ? '📱' : '🎞️'}</span>
                  <span className="stack" style={{ gap: 6, flex: 1, minWidth: 0 }}>
                    <span className="between">
                      <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.title}</b>
                      {risky && <span className="pill warn">Peligra</span>}
                    </span>
                    <span className="muted small">{v.publish_date ? `Sale el ${nice(v.publish_date)}` : 'Sin fecha · se va construyendo'}</span>
                    {mine.length > 0 && st !== 'subido' && <span className="bar"><span style={{ width: `${(done / mine.length) * 100}%` }} /></span>}
                  </span>
                </button>
              )
            })}
          </section>
        )
      })}
      <button className="fab" onClick={() => setAdding(true)} aria-label="Nuevo vídeo"><Plus size={26} weight="bold" /></button>
      {open && <VideoSheet video={open} onClose={() => setOpen(null)} />}
      {adding && <VideoForm onClose={() => setAdding(false)} />}
    </>
  )
}
