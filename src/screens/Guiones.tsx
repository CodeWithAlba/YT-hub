import { useEffect, useState } from 'react'
import { ArrowSquareOut, Copy, PencilSimple, X } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { CLAUDE_URL } from '../lib/claude'
import { openVideo } from '../lib/nav'
import { Md } from '../components/Md'
import { Sheet } from '../components/Sheet'

interface Script { id: string; video_id: string; title: string | null; body: string; created_at: string; updated_at: string | null }

const ago = (d: string) => {
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5)
  return days <= 0 ? 'hoy' : days === 1 ? 'ayer' : days < 30 ? `hace ${days} días` : new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}
/** Primera frase que se dice (sin títulos ni marcas) */
const firstLine = (b: string) => b.split('\n').map((l) => l.replace(/^[#>\-*\s]+/, '').replace(/^\[( |x)\]\s*/, '').replace(/\*\*/g, '').trim()).find((l) => l && !/^(gancho|hook|intro)\b.*:?$/i.test(l)) ?? ''

function useWide() {
  const q = '(min-width: 1100px)'
  const [w, setW] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const on = () => setW(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [])
  return w
}

/** Guiones: todos los guiones de tus vídeos, en tarjetas; al tocar uno se lee entero */
export function Guiones() {
  const { videos } = useStore()
  const [items, setItems] = useState<Script[] | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const wide = useWide()
  useEffect(() => {
    supabase.from('video_entries').select('id, video_id, title, body, created_at, updated_at').eq('kind', 'guion').order('created_at', { ascending: false })
      .then(({ data }) => setItems((data ?? []) as Script[]))
  }, [])
  const vid = (id: string) => videos.find((v) => v.id === id)
  const current = items?.find((i) => i.id === sel) ?? (wide ? items?.[0] : undefined)

  const panel = current && (
    <ScriptPanel s={current} videoTitle={vid(current.video_id)?.title} kind={vid(current.video_id)?.kind} onClose={wide ? undefined : () => setSel(null)} />
  )

  return (
    <>
      <header className="stack" style={{ gap: 8 }}>
        <h1 className="brain-h1"><span>Tus</span> guiones</h1>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>Todos los guiones de tus vídeos en un sitio. Toca uno para leerlo entero.</p>
      </header>
      {items && !items.length && <p className="note">Aún no hay guiones. Cuando prepares uno con Claude, aparecerá aquí y en la página de su vídeo.</p>}
      <div className={`scripts${wide && current ? ' with-panel' : ''}`}>
        <div className="stack" style={{ gap: 14, minWidth: 0 }}>
          {items && items.length > 0 && <span className="eyebrow">Tus guiones · {items.length}</span>}
          <div className="script-grid">
            {(items ?? []).map((s) => {
              const v = vid(s.video_id)
              return (
                <button key={s.id} className={`script-card${current?.id === s.id ? ' on' : ''}`} onClick={() => setSel(s.id)}>
                  {v && <span className="script-tag">{v.kind === 'short' ? 'Short' : 'Vídeo'}</span>}
                  <b className="script-title">{v?.title ?? s.title ?? 'Guion'}</b>
                  <span className="script-quote">«{firstLine(s.body).slice(0, 110)}»</span>
                  <span className="script-ago">{ago(s.updated_at ?? s.created_at)}</span>
                </button>
              )
            })}
          </div>
          <a className="btn claude-btn" href={CLAUDE_URL} target="_blank" rel="noreferrer">Hablar con Claude</a>
        </div>
        {wide && panel}
      </div>
      {!wide && current && <Sheet onClose={() => setSel(null)} label="Guion">{panel}</Sheet>}
    </>
  )
}

function ScriptPanel({ s, videoTitle, kind, onClose }: { s: Script; videoTitle?: string; kind?: string; onClose?: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(s.body); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* nada */ } }
  return (
    <aside className="script-panel">
      <div className="between">
        <span className="muted small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><PencilSimple size={14} /> Guion · {new Date(s.updated_at ?? s.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</span>
        {onClose && <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>}
      </div>
      <h2 className="script-panel-title">{videoTitle ?? s.title ?? 'Guion'}</h2>
      <div className="row wrap" style={{ gap: 6 }}>
        {kind && <span className="script-tag">{kind === 'short' ? 'Short' : 'Vídeo'}</span>}
        <a className="btn sm" style={{ textDecoration: 'none' }} href={CLAUDE_URL} target="_blank" rel="noreferrer">Seguir con Claude</a>
        <button className="btn secondary sm" onClick={copy}><Copy size={14} /> {copied ? 'Copiado' : 'Copiar'}</button>
        <button className="btn secondary sm" onClick={() => openVideo(s.video_id)}><ArrowSquareOut size={14} /> Ir al vídeo</button>
      </div>
      <div className="script-body"><Md text={s.body} /></div>
    </aside>
  )
}
