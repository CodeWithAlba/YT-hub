import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowSquareOut, Lightbulb, X } from '@phosphor-icons/react'
import { navigate } from '../lib/nav'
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
/** Miniatura de YouTube a partir del enlace del vídeo */
const thumbOf = (u: string | null) => {
  const id = u?.match(/youtu\.be\/([\w-]{11})/)?.[1] ?? u?.match(/[?&]v=([\w-]{11})/)?.[1] ?? u?.match(/shorts\/([\w-]{11})/)?.[1]
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null
}
const compact = (n: number) => n >= 1000 ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: n >= 10000 ? 0 : 1 })} mil` : String(n)
const longDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

/** Fecha del vídeo, canal y su tamaño: para saber si es reciente y si es un canal como el tuyo */
function Facts({ i }: { i: Item }) {
  const bits = [
    i.ref_date && (i.kind === 'creadora' ? null : longDate(i.ref_date)),
    i.channel_name && i.kind !== 'creadora' && i.channel_name,
    i.channel_subs != null && `${compact(i.channel_subs)} subs`,
    i.ref_views != null && i.kind !== 'creadora' && `${compact(i.ref_views)} visitas`,
  ].filter(Boolean)
  if (!bits.length) return <span className="muted small">Sin fecha todavía</span>
  return <span className="small" style={{ color: '#6E6E72' }}>{bits.join(' · ')}</span>
}

/** Radar: lista limpia; cada hallazgo se abre en su página */
export function Radar() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [view, setView] = useState<'nuevo' | 'guardado'>('nuevo')
  useEffect(() => {
    supabase.from('radar_items').select('*').neq('status', 'descartado').order('week', { ascending: false }).order('created_at')
      .then(({ data }) => setItems((data ?? []) as Item[]))
  }, [])
  const list = (items ?? []).filter((i) => i.status === view)
  const fresh = (items ?? []).filter((i) => i.status === 'nuevo').length
  const saved = (items ?? []).filter((i) => i.status === 'guardado').length
  const latest = items?.[0]?.week
  const best = list.find((i) => i.metric)
  const COLS: { title: string; dot: string; note: string; kinds: Item['kind'][]; cta: string }[] = [
    { title: 'Vídeos que funcionan', dot: '#3FA66B', note: 'más visitas que su media', kinds: ['video', 'tema'], cta: 'Hacer uno así' },
    { title: 'Formatos para copiar', dot: '#4C86E0', note: 'estructura que se repite', kinds: ['formato'], cta: 'Hacer uno así' },
    { title: 'Creadoras a seguir', dot: '#D9608C', note: 'de tu tamaño', kinds: ['creadora'], cta: 'Ver por qué' },
  ]
  const cols = COLS.map((c) => ({ ...c, list: list.filter((i) => c.kinds.includes(i.kind)) })).filter((c) => c.list.length)

  return (
    <>
      <header className="stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <h1 className="brain-h1"><span>Tu</span> radar</h1>
          <div className="pill-switch">
            <button aria-pressed={view === 'nuevo'} onClick={() => setView('nuevo')}>Por revisar{fresh ? ` · ${fresh}` : ''}</button>
            <button aria-pressed={view === 'guardado'} onClick={() => setView('guardado')}>Guardado{saved ? ` · ${saved}` : ''}</button>
          </div>
        </div>
        <p className="radar-lead">Lo que les está funcionando a creadoras como tú{latest ? <>: <b>{fresh} {fresh === 1 ? 'hallazgo nuevo' : 'hallazgos nuevos'}</b> de la semana del {short(latest)}</> : ''}. Qué copiar, qué formato repetir y a quién seguir.</p>
      </header>

      {items && (
        <div className="stat-row">
          <div className="stat-card"><span className="stat-label">Por revisar</span><b className="stat-num">{fresh}</b><span className="stat-sub">hallazgos nuevos</span></div>
          <div className="stat-card"><span className="stat-label">Guardados</span><b className="stat-num">{saved}</b><span className="stat-sub">para hacer algún día</span></div>
          <div className="stat-card wide"><span className="stat-label">Mejor dato</span><b className="stat-num sm">{best?.metric ?? '—'}</b><span className="stat-sub">{best ? best.title : 'Aún no hay datos'}</span></div>
        </div>
      )}

      {items && !list.length && <p className="note">{view === 'nuevo' ? 'Nada nuevo por ahora. Cada lunes Claude busca lo que funciona y lo deja aquí.' : 'Aún no has guardado nada del radar.'}</p>}
      <div className="radar-cols">
        {cols.map((c) => (
          <section key={c.title} className="card radar-col">
            <div className="between"><b className="radar-col-title"><span className="dot" style={{ background: c.dot }} />{c.title}</b><span className="muted" style={{ fontSize: 11.5 }}>{c.note}</span></div>
            {c.list.map((i) => (
              <div key={i.id} className="radar-row">
                {thumbOf(i.url) ? <img src={thumbOf(i.url)!} alt="" className="radar-row-img" /> : <span className="radar-row-img empty">{KIND[i.kind].split(' ')[0]}</span>}
                <span className="stack" style={{ gap: 3, minWidth: 0, flex: 1 }}>
                  <b className="radar-row-title">{i.title}</b>
                  <Facts i={i} />
                  {(i.metric || i.why) && <span className="muted small clamp2">{i.metric ?? i.why}</span>}
                  <button className="link-btn" onClick={() => navigate(`hallazgo/${i.id}`)}>{c.cta}</button>
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}

/** Página de un hallazgo del radar: por qué funciona, cómo lo harías tú y qué hacer con él */
export function RadarPage({ id, go }: { id: string; go: (t: string) => void }) {
  const { addIdea } = useStore()
  const [i, setI] = useState<Item | null | undefined>(undefined)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { supabase.from('radar_items').select('*').eq('id', id).maybeSingle().then(({ data }) => setI((data as Item) ?? null)) }, [id])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3000); return () => clearTimeout(t) }, [msg])
  if (i === undefined) return null
  if (i === null) return <p className="note">Ya no existe. <button className="btn ghost sm" onClick={() => go('radar')}>Ir al Radar</button></p>

  const setStatus = async (status: Item['status']) => {
    setI({ ...i, status })
    await supabase.from('radar_items').update({ status }).eq('id', i.id)
  }
  const toIdea = async () => {
    await addIdea({
      idea: i.title,
      description: i.angle,
      inspiration: [i.why, i.metric, i.url].filter(Boolean).join('\n\n') || null,
      format: /short/i.test(i.title + (i.angle ?? '')) ? 'Short' : 'Vídeo largo',
      season: 'Cualquiera',
      source: i.source,
    })
    await setStatus('guardado')
    setMsg('Guardada en Ideas 💡')
  }

  return (
    <>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onClick={() => go('radar')}><ArrowLeft size={16} /> Radar</button>
      <header className="stack" style={{ gap: 8 }}>
        <p className="eyebrow">{KIND[i.kind]} · semana del {short(i.week)}</p>
        <h1 className="page-title">{i.title}</h1>
        <span className="row wrap" style={{ gap: 6 }}>
          <span className={`pill xs src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source]}</span>
        </span>
        <Facts i={i} />
      </header>
      {thumbOf(i.url) && <a href={i.url!} target="_blank" rel="noreferrer"><img src={thumbOf(i.url)!.replace('mqdefault', 'hqdefault')} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 20, display: 'block', boxShadow: 'var(--shadow)' }} /></a>}
      {i.metric && <section className="card" style={{ gap: 4 }}><span className="muted small" style={{ fontWeight: 600 }}>El dato</span><b style={{ color: 'var(--ok)', fontSize: 17 }}>{i.metric}</b></section>}
      {i.why && <section className="card" style={{ gap: 6 }}><h2 className="h2">Por qué funciona</h2><p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: 'var(--ink-2)' }}>{i.why}</p></section>}
      {i.angle && <div className="angle"><span className="small" style={{ fontWeight: 700 }}>Cómo lo harías tú</span><span style={{ fontSize: 15, lineHeight: 1.55 }}>{i.angle}</span></div>}
      <div className="row wrap" style={{ gap: 8 }}>
        {i.url && <a className="btn secondary" href={i.url} target="_blank" rel="noreferrer"><ArrowSquareOut size={18} /> Ver</a>}
        {i.status === 'nuevo' && <button className="btn" onClick={toIdea}><Lightbulb size={18} /> Guardar como idea</button>}
        {i.status === 'nuevo' && <button className="btn ghost" onClick={async () => { await setStatus('descartado'); go('radar') }}><X size={18} /> Descartar</button>}
        {i.status === 'guardado' && <span className="pill ok">Guardado en Ideas ✓</span>}
      </div>
      {msg && <div className="toast" role="status">{msg}</div>}
    </>
  )
}
