import { useEffect, useState } from 'react'
import { ArrowSquareOut, Lightbulb, X } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { short } from '../lib/dates'
import { SOURCE_EMOJI, SOURCE_LABEL, type Source } from '../lib/types'

interface Item {
  id: string; week: string; kind: 'tema' | 'video' | 'creadora' | 'formato'; title: string; url: string | null
  why: string | null; angle: string | null; metric: string | null; source: Source; status: 'nuevo' | 'guardado' | 'descartado'
  ref_date: string | null; channel_name: string | null; channel_subs: number | null; ref_views: number | null
}
const KIND: Record<Item['kind'], string> = { tema: '🔥 Tema', video: '▶️ Vídeo que funciona', creadora: '👀 Creadora a seguir', formato: '🎬 Formato que funciona' }
const compact = (n: number) => n >= 1000 ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: n >= 10000 ? 0 : 1 })} mil` : String(n)
const longDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

/** Fecha del vídeo, canal y su tamaño: para saber si es reciente y si es un canal como el tuyo */
function Facts({ i }: { i: Item }) {
  const bits = [
    i.ref_date && (i.kind === 'creadora' ? null : `📅 ${longDate(i.ref_date)}`),
    i.channel_name && i.kind !== 'creadora' && `de ${i.channel_name}`,
    i.channel_subs != null && `👥 ${compact(i.channel_subs)} subs`,
    i.ref_views != null && i.kind !== 'creadora' && `👁 ${compact(i.ref_views)} visitas`,
  ].filter(Boolean)
  if (!bits.length) return <span className="muted small">📅 Sin fecha todavía</span>
  return <span className="muted small" style={{ fontWeight: 600 }}>{bits.join(' · ')}</span>
}

/** Radar: qué funciona en tu nicho y en canales de tu tamaño, y cómo podrías sumarte tú */
export function Radar() {
  const { addIdea } = useStore()
  const [items, setItems] = useState<Item[] | null>(null)
  const [view, setView] = useState<'nuevo' | 'guardado'>('nuevo')
  const [msg, setMsg] = useState<string | null>(null)

  const load = async () => {
    const { data } = await supabase.from('radar_items').select('*').neq('status', 'descartado').order('week', { ascending: false }).order('created_at')
    setItems((data ?? []) as Item[])
  }
  useEffect(() => { load() }, [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3000); return () => clearTimeout(t) }, [msg])

  const setStatus = async (i: Item, status: Item['status']) => {
    setItems((xs) => (xs ?? []).map((x) => (x.id === i.id ? { ...x, status } : x)).filter((x) => x.status !== 'descartado'))
    await supabase.from('radar_items').update({ status }).eq('id', i.id)
  }
  const toIdea = async (i: Item) => {
    await addIdea({
      idea: i.title,
      description: i.angle,
      inspiration: [i.why, i.url].filter(Boolean).join(' ') || null,
      format: /short/i.test(i.title + (i.angle ?? '')) ? 'Short' : 'Vídeo largo',
      season: 'Cualquiera',
      source: i.source,
    })
    await setStatus(i, 'guardado')
    setMsg('Guardada en Ideas 💡')
  }

  const list = (items ?? []).filter((i) => i.status === view)
  const weeks = [...new Set(list.map((i) => i.week))]
  const fresh = (items ?? []).filter((i) => i.status === 'nuevo').length

  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Tendencias</p>
        <h1 className="h1">Radar</h1>
      </header>
      <div className="seg sm">
        <button aria-pressed={view === 'nuevo'} onClick={() => setView('nuevo')}>Por revisar{fresh ? ` · ${fresh}` : ''}</button>
        <button aria-pressed={view === 'guardado'} onClick={() => setView('guardado')}>Guardado</button>
      </div>
      {items && !list.length && <p className="note">{view === 'nuevo' ? 'Nada nuevo por ahora. Cuando Claude encuentre algo, saldrá aquí.' : 'Aún no has guardado nada del radar.'}</p>}
      {weeks.map((w) => (
        <section key={w} className="stack" style={{ gap: 10 }}>
          <span className="eyebrow">Semana del {short(w)}</span>
          {list.filter((i) => i.week === w).map((i) => (
            <article key={i.id} className="card" style={{ gap: 8 }}>
              <div className="between" style={{ alignItems: 'flex-start', gap: 8 }}>
                <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <span className="pill xs">{KIND[i.kind]}</span>
                  <span className={`pill xs src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source]}</span>
                </span>
                {view === 'nuevo' && <button className="icon-btn" onClick={() => setStatus(i, 'descartado')} aria-label="Descartar"><X size={16} /></button>}
              </div>
              <b style={{ fontSize: 16, lineHeight: 1.35 }}>{i.title}</b>
              <Facts i={i} />
              {i.metric && <span className="small" style={{ color: 'var(--ok)', fontWeight: 700 }}>{i.metric}</span>}
              {i.why && <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: 'var(--ink-2)' }}>{i.why}</p>}
              {i.angle && (
                <div className="angle">
                  <span className="small" style={{ fontWeight: 700 }}>Cómo lo harías tú</span>
                  <span style={{ fontSize: 14.5, lineHeight: 1.5 }}>{i.angle}</span>
                </div>
              )}
              <div className="row wrap" style={{ gap: 6 }}>
                {i.url && <a className="btn secondary sm" href={i.url} target="_blank" rel="noreferrer"><ArrowSquareOut size={15} /> Ver</a>}
                {view === 'nuevo' && <button className="btn sm" onClick={() => toIdea(i)}><Lightbulb size={15} /> Guardar como idea</button>}
              </div>
            </article>
          ))}
        </section>
      ))}
      {msg && <div className="toast" role="status">{msg}</div>}
    </>
  )
}
