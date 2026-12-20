import { useStore } from '../lib/store'
import { nice } from '../lib/dates'
import { openVideo } from '../lib/nav'
import { STATUS_EMOJI, STATUS_LABEL, videoColor, type Video } from '../lib/types'

/** Todos los vídeos: en marcha, listos, ideas convertidas y el histórico de subidos */
export function Videos() {
  const { videos, steps, loaded } = useStore()
  const by = (a: Video, b: Video) => (a.publish_date ?? '9999').localeCompare(b.publish_date ?? '9999')
  const groups: { title: string; list: Video[] }[] = [
    { title: 'En marcha', list: videos.filter((v) => ['planificacion', 'grabacion', 'grabado', 'edicion'].includes(v.status)).sort(by) },
    { title: 'Listos para subir', list: videos.filter((v) => ['editado', 'listo'].includes(v.status)).sort(by) },
    { title: 'Sin empezar', list: videos.filter((v) => v.status === 'idea').sort(by) },
    { title: 'Subidos', list: videos.filter((v) => v.status === 'subido').sort((a, b) => -by(a, b)) },
  ]
  return (
    <>
      <header className="stack" style={{ gap: 4 }}>
        <p className="eyebrow">Todos tus vídeos</p>
        <h1 className="h1">Vídeos</h1>
      </header>
      {loaded && !videos.length && <p className="note">Aún no hay vídeos.</p>}
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.title} className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">{g.title} · {g.list.length}</span>
          <div className="card list-card">
            {g.list.map((v) => {
              const mine = steps.filter((s) => s.video_id === v.id)
              const done = mine.filter((s) => s.done_at).length
              return (
                <button key={v.id} className="list-row" onClick={() => openVideo(v.id)}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: videoColor(v.id), flexShrink: 0 }} />
                  <span className="stack" style={{ gap: 3, flex: 1, minWidth: 0 }}>
                    <b className="list-title">{v.title}</b>
                    <span className="muted small">
                      {v.kind === 'short' ? '📱 Short' : '🎞️ Vídeo'} · {STATUS_EMOJI[v.status]} {STATUS_LABEL[v.status]}
                      {v.publish_date ? ` · ${v.status === 'subido' ? 'subido el' : 'sale el'} ${nice(v.publish_date)}` : ''}
                      {mine.length && v.status !== 'subido' ? ` · ${done}/${mine.length} pasos` : ''}
                    </span>
                  </span>
                  <span className="muted">›</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}
