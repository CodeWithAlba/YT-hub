import { useEffect } from 'react'
import { useStore } from '../lib/store'
import { videoColor, type Video } from '../lib/types'

/** Píldora con el vídeo al que pertenece un paso (cada vídeo tiene su color) */
export function VideoPill({ video, onClick }: { video: Video; onClick?: () => void }) {
  const c = videoColor(video.id)
  return (
    <button type="button" className="vpill" onClick={onClick} style={{ color: '#222', background: `${c}26`, cursor: onClick ? 'pointer' : 'default' }}>
      <span className="vdot" style={{ background: c }} />{video.title}
    </button>
  )
}

/** "Hecho ✓ · Deshacer" durante unos segundos tras marcar un paso */
export function UndoToast() {
  const { lastDone, clearLastDone, toggleStep } = useStore()
  useEffect(() => {
    if (!lastDone) return
    const t = setTimeout(clearLastDone, 5000)
    return () => clearTimeout(t)
  }, [lastDone, clearLastDone])
  if (!lastDone) return null
  return (
    <div className="toast" role="status">
      <span>✓ {lastDone.name}</span>
      <button onClick={() => { toggleStep(lastDone); clearLastDone() }}>Deshacer</button>
    </div>
  )
}

/** Texto con los enlaces clicables (para volver a ver un vídeo de referencia) */
export function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g)
  return <>{parts.map((p, i) => /^https?:\/\//.test(p)
    ? <a key={i} href={p} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: 'var(--yt)', fontWeight: 600, wordBreak: 'break-all' }}>{p.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}{p.length > 48 ? '…' : ''}</a>
    : p)}</>
}
