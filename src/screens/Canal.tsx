import { useEffect, useState } from 'react'
import { PencilSimple, Plus } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { CLAUDE_URL } from '../lib/claude'
import { Sheet } from '../components/Sheet'
import { Linkify } from '../components/Bits'

type Layout = 'texto' | 'lista' | 'fichas' | 'sino' | 'pasos' | 'checklist' | 'etiquetas'
interface Section { id: string; sort: number; emoji: string | null; title: string; body: string; layout: Layout }

const LAYOUTS: { id: Layout; label: string; hint: string }[] = [
  { id: 'texto', label: 'Texto', hint: 'Párrafos normales.' },
  { id: 'fichas', label: 'Fichas', hint: 'Una ficha por línea: «Título: lo que sea».' },
  { id: 'sino', label: 'Sí / No', hint: 'Líneas con «+ » van a Sí y con «- » a No.' },
  { id: 'pasos', label: 'Pasos', hint: 'Un paso por línea: «Nombre: detalle».' },
  { id: 'checklist', label: 'Checklist', hint: 'Una comprobación por línea.' },
  { id: 'etiquetas', label: 'Etiquetas', hint: 'Una etiqueta por línea.' },
  { id: 'lista', label: 'Lista', hint: 'Líneas con «- » como viñetas.' },
]

/** Canal: la identidad del canal (nicho, pilares, tono, creadoras que me inspiran…). Editable aquí y por Claude. */
/** Las ramas del cerebro: lo que Claude tiene que saber de ti. Las que faltan se rellenan hablando con ella. */
const BRANCHES: { key: string; emoji: string; label: string; match: RegExp; hint: string }[] = [
  { key: 'tu', emoji: '🎯', label: 'Tú', match: /de qué va|nicho/i, hint: 'Quién eres en el canal' },
  { key: 'metas', emoji: '🧭', label: 'Metas y ritmo', match: /metas|ritmo/i, hint: 'A dónde vas y a qué ritmo' },
  { key: 'audiencia', emoji: '👥', label: 'Audiencia', match: /audiencia/i, hint: 'Para quién haces vídeos' },
  { key: 'historias', emoji: '📖', label: 'Historias', match: /historias/i, hint: 'Momentos tuyos para contar' },
  { key: 'pilares', emoji: '🧱', label: 'Pilares', match: /pilares/i, hint: 'De qué hablas' },
  { key: 'voz', emoji: '🗣️', label: 'Voz y tono', match: /tono|voz/i, hint: 'Cómo hablas y qué no' },
  { key: 'funciona', emoji: '📈', label: 'Lo que funciona', match: /funciona/i, hint: 'Qué te ha ido bien y mal' },
  { key: 'esqueleto', emoji: '🎬', label: 'Esqueleto de vídeo', match: /esqueleto/i, hint: 'Cómo montas un vídeo largo' },
  { key: 'short', emoji: '📱', label: 'Receta de Short', match: /receta/i, hint: 'Cómo montas un Short' },
  { key: 'titulos', emoji: '🖼️', label: 'Títulos y miniaturas', match: /títulos|miniatura/i, hint: 'Cómo empaquetas' },
  { key: 'formatos', emoji: '🎞️', label: 'Formatos', match: /formatos/i, hint: 'Tipos de vídeo que haces' },
  { key: 'pendiente', emoji: '📌', label: 'Pendiente', match: /pendiente/i, hint: 'Cosas del canal por hacer' },
]

/** Mi cerebro: todo lo que Claude sabe de ti y de tu canal, en árbol. Todo guion o propuesta lo lee antes. */
export function Canal() {
  const [sections, setSections] = useState<Section[] | null>(null)
  const [edit, setEdit] = useState<Section | 'new' | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [stories, setStories] = useState<{ day: string; body: string }[]>([])
  useEffect(() => { supabase.from('stories').select('day, body').order('day', { ascending: false }).limit(5).then(({ data }) => setStories((data ?? []) as { day: string; body: string }[])) }, [])

  const load = async () => {
    const { data } = await supabase.from('canal_sections').select('id, sort, emoji, title, body, layout').order('sort')
    setSections((data ?? []) as Section[])
  }
  useEffect(() => { load() }, [])

  const used = new Set<string>()
  const nodes = BRANCHES.map((b) => {
    const s = sections?.find((x) => !used.has(x.id) && b.match.test(x.title))
    if (s) used.add(s.id)
    // Historias: salen del Diario
    if (b.key === 'historias' && !s && stories.length) return { ...b, section: { id: 'diario', sort: 0, emoji: b.emoji, title: b.label, body: stories.map((x) => `- ${x.body}`).join('\n') + '\n* Las últimas del Diario.', layout: 'lista' as Layout } }
    return { ...b, section: s ?? null }
  })
  // Secciones que no encajan en ninguna rama: también salen
  const extra = (sections ?? []).filter((s) => !used.has(s.id)).map((s) => ({ key: s.id, emoji: s.emoji ?? '✨', label: s.title, hint: '', match: /x/, section: s }))
  const all = [...nodes, ...extra]
  const known = all.filter((n) => n.section?.body.trim()).length
  const pct = all.length ? Math.round((known / all.length) * 100) : 0
  const sel = all.find((n) => n.key === open)

  return (
    <>
      <header className="stack" style={{ gap: 4 }}>
        <p className="eyebrow">@albaruii</p>
        <h1 className="h1">Tu cerebro</h1>
        <p className="muted small" style={{ margin: 0 }}>Todo lo que Claude sabe de ti. Cada guion, título o idea lo lee antes, para que suene a ti.</p>
      </header>

      {sections && (
        <section className="card brain">
          <div className="brain-root">
            <img src="/icon-192.png" alt="" className="brain-avatar" />
            <b style={{ fontSize: 16 }}>Alba</b>
            <span className="muted small">{pct} % conocido · {known} de {all.length}</span>
            <div className="bar" style={{ width: 160 }}><span style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="brain-trunk" />
          <div className="brain-branches">
            {all.map((n) => {
              const filled = !!n.section?.body.trim()
              return (
                <button key={n.key} className={`brain-node${filled ? '' : ' empty'}${open === n.key ? ' on' : ''}`} onClick={() => setOpen(open === n.key ? null : n.key)}>
                  <span className="brain-dot" />
                  <span style={{ fontSize: 18 }}>{n.emoji}</span>
                  <span className="stack" style={{ gap: 1, minWidth: 0, flex: 1 }}>
                    <b style={{ fontSize: 13.5 }}>{n.label}</b>
                    <span className="muted" style={{ fontSize: 11.5 }}>{filled ? '100 %' : 'Por contar'}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {sel && (
        <section className="card" style={{ gap: 10 }}>
          <div className="between">
            <h2 className="h2">{sel.emoji} {sel.label}</h2>
            {sel.key === 'historias' && <a className="btn secondary sm" style={{ textDecoration: 'none' }} href="#diario">Abrir diario</a>}
            {sel.section && sel.section.id !== 'diario' && <button className="icon-btn" onClick={() => setEdit(sel.section!)} aria-label={`Editar ${sel.label}`}><PencilSimple size={16} /></button>}
          </div>
          {sel.section?.body.trim() ? <Body text={sel.section.body} layout={sel.section.layout} /> : (
            <div className="stack" style={{ gap: 10 }}>
              <p className="muted" style={{ margin: 0 }}>Aún no está. {sel.hint}: cuéntaselo a Claude y lo apunta aquí.</p>
              <a className="btn sm" style={{ alignSelf: 'flex-start', textDecoration: 'none' }} href={CLAUDE_URL} target="_blank" rel="noreferrer">Enséñale a Claude</a>
            </div>
          )}
        </section>
      )}

      {sections && (
        <div className="row wrap" style={{ gap: 8 }}>
          <a className="btn" style={{ textDecoration: 'none' }} href={CLAUDE_URL} target="_blank" rel="noreferrer">Enséñale más a Claude</a>
          <button className="btn secondary" onClick={() => setEdit('new')}><Plus size={18} /> Añadir rama</button>
        </div>
      )}
      {edit && <SectionForm section={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

const split = (l: string) => { const k = l.indexOf(': '); return k > 0 && k < 48 ? [l.slice(0, k), l.slice(k + 2)] : [l, ''] }
const P = { margin: 0, fontSize: 14.5, lineHeight: 1.55, color: 'var(--ink-2)' } as const

/** Cada sección se pinta según su formato. Las líneas con «* » son una nota al pie. */
function Body({ text, layout }: { text: string; layout: Layout }) {
  const all = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const notes = all.filter((l) => l.startsWith('* ')).map((l) => l.slice(2))
  const lines = all.filter((l) => !l.startsWith('* ')).map((l) => (layout !== 'sino' && l.startsWith('- ') ? l.slice(2) : l))
  const foot = notes.map((n, i) => <p key={`n${i}`} className="muted small" style={{ margin: 0, lineHeight: 1.5 }}><Linkify text={n} /></p>)

  let body: React.ReactNode
  if (layout === 'texto') body = lines.map((l, i) => <p key={i} style={{ ...P, fontSize: 15.5, color: 'var(--ink)' }}><Linkify text={l} /></p>)
  else if (layout === 'fichas') body = (
    <div className="tiles">{lines.map((l, i) => { const [t, d] = split(l); return (
      <div key={i} className="tile"><b>{t}</b>{d && <span><Linkify text={d} /></span>}</div>) })}</div>)
  else if (layout === 'sino') {
    const yes = lines.filter((l) => l.startsWith('+ ')).map((l) => l.slice(2))
    const no = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
    body = (
      <div className="yesno">
        <div className="yes"><b>✓ Sí</b>{yes.map((l, i) => <span key={i}><Linkify text={l} /></span>)}</div>
        <div className="no"><b>✕ No</b>{no.map((l, i) => <span key={i}><Linkify text={l} /></span>)}</div>
      </div>)
  } else if (layout === 'pasos') body = (
    <ol className="steps">{lines.map((l, i) => { const [t, d] = split(l); return (
      <li key={i}><span className="num">{i + 1}</span><span className="stack" style={{ gap: 2 }}><b>{t}</b>{d && <span style={P}><Linkify text={d} /></span>}</span></li>) })}</ol>)
  else if (layout === 'checklist') body = (
    <div className="stack" style={{ gap: 8 }}>{lines.map((l, i) => <div key={i} className="row" style={{ gap: 10, alignItems: 'flex-start' }}><span className="ring" /><span style={{ ...P, color: 'var(--ink)' }}><Linkify text={l} /></span></div>)}</div>)
  else if (layout === 'etiquetas') body = <div className="row wrap" style={{ gap: 6 }}>{lines.map((l, i) => <span key={i} className="pill" style={{ whiteSpace: 'normal' }}>{l}</span>)}</div>
  else body = <ul style={{ ...P, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>{lines.map((l, i) => <li key={i}><Linkify text={l} /></li>)}</ul>
  return <>{body}{foot}</>
}

function SectionForm({ section, onClose, onSaved }: { section: Section | null; onClose: () => void; onSaved: () => void }) {
  const [emoji, setEmoji] = useState(section?.emoji ?? '')
  const [title, setTitle] = useState(section?.title ?? '')
  const [body, setBody] = useState(section?.body ?? '')
  const [layout, setLayout] = useState<Layout>(section?.layout ?? 'texto')
  const [busy, setBusy] = useState(false)
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    if (section) await supabase.from('canal_sections').update({ emoji: emoji || null, title, body, layout, updated_at: new Date().toISOString() }).eq('id', section.id)
    else await supabase.from('canal_sections').insert({ emoji: emoji || null, title, body, layout, sort: 100 })
    setBusy(false); onSaved(); onClose()
  }
  const remove = async () => {
    if (!section || !confirm(`¿Borrar «${section.title}»?`)) return
    await supabase.from('canal_sections').delete().eq('id', section.id)
    onSaved(); onClose()
  }
  return (
    <Sheet onClose={onClose} label={section ? section.title : 'Nueva sección'}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <h2 className="h2">{section ? 'Editar sección' : 'Nueva sección'}</h2>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ width: 80 }}>Emoji<input value={emoji} onChange={(e) => setEmoji(e.target.value)} /></label>
          <label className="field" style={{ flex: 1 }}>Título<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        </div>
        <label className="field">Cómo se ve
          <select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}>{LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
          <span className="muted small" style={{ fontWeight: 400 }}>{LAYOUTS.find((l) => l.id === layout)?.hint} Las líneas con «* » salen como nota.</span>
        </label>
        <label className="field">Contenido
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 240 }} />
        </label>
        <button className="btn" disabled={busy || !title.trim()}>Guardar</button>
        {section && <button type="button" className="btn ghost" onClick={remove}>Borrar sección</button>}
      </form>
    </Sheet>
  )
}
