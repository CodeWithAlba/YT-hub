import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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

  const current = sel ?? all[0]
  const preview = (n: typeof all[number]) => {
    const l = n.section?.body.split('\n').map((x) => x.replace(/^[-+*>#\s]+|\[( |x)\]\s*/g, '').trim()).find(Boolean)
    return l ?? n.hint ?? ''
  }

  return (
    <>
      <header className="brain-head">
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="brain-h1"><span>Tu</span> cerebro</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Todo lo que Claude sabe de ti. Cada guion, idea y edición lo lee antes.</p>
        </div>
        <a className="btn sm" style={{ textDecoration: 'none', whiteSpace: 'nowrap' }} href={CLAUDE_URL} target="_blank" rel="noreferrer">✦ Enséñale más a Claude</a>
      </header>

      {sections && current && (
        <BrainLayout
          orb={(
            <div className="brain-orb-col">
              <BrainOrb />
              <b style={{ fontSize: 16, marginTop: 6 }}>Alba</b>
              <span className="muted small">@albaruii</span>
              <span className="brain-pct">{pct}%<small>conocido</small></span>
            </div>
          )}
          list={all.map((n) => {
            const filled = !!n.section?.body.trim()
            return (
              <button key={n.key} data-node className={`brain-item${current.key === n.key ? ' on' : ''}${filled ? '' : ' empty'}`} onClick={() => setOpen(n.key)}>
                <span className="brain-ring" />
                <span className="stack" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                  <b className="brain-item-title">{n.label}</b>
                  <span className="brain-item-sub">{filled ? preview(n) : 'Por contar'}</span>
                </span>
                <span className="brain-item-pct">{filled ? '100%' : '0%'}</span>
              </button>
            )
          })}
          detail={(
            <div className="brain-detail">
              <span className="brain-eyebrow">Lo que sabe Claude</span>
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <h2 className="brain-detail-title">{current.label}</h2>
                {current.section && current.section.id !== 'diario' && <button className="icon-btn" onClick={() => setEdit(current.section!)} aria-label={`Editar ${current.label}`}><PencilSimple size={15} /></button>}
              </div>
              <span className="muted small">{current.section?.body.trim() ? `100% conocido · ${preview(current)}` : `0% conocido · ${current.hint}`}</span>
              <Detail key={current.key} section={current.section} />
              <a className="btn" style={{ textDecoration: 'none', justifyContent: 'center' }} href={CLAUDE_URL} target="_blank" rel="noreferrer">Enséñale a Claude sobre esto</a>
              {current.key === 'historias' && <a className="btn secondary" style={{ textDecoration: 'none', justifyContent: 'center' }} href="#diario">Abrir diario</a>}
            </div>
          )}
        />
      )}

      {sections && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setEdit('new')}><Plus size={16} /> Añadir rama</button>}
      {edit && <SectionForm section={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

/** Lo que sabe de una rama, plegado; «Leer todo» lo despliega */
function Detail({ section }: { section: Section | null }) {
  const [all, setAll] = useState(false)
  if (!section?.body.trim()) return <p className="muted" style={{ margin: 0, fontSize: 14 }}>Aún no lo sabe. Cuéntaselo a Claude y lo apunta aquí.</p>
  const long = section.body.length > 380
  return (
    <>
      <div className={long && !all ? 'clamp' : ''} style={long && !all ? { maxHeight: 260 } : undefined}><Body text={section.body} layout={section.layout} /></div>
      {long && <button className="btn secondary" style={{ justifyContent: 'center' }} onClick={() => setAll((x) => !x)}>{all ? 'Ver menos' : 'Leer todo lo que sabe'}</button>}
    </>
  )
}

/** Tres columnas (esfera · ramas · detalle) con líneas curvas de la esfera a cada rama */
function BrainLayout({ orb, list, detail }: { orb: React.ReactNode; list: React.ReactNode; detail: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [paths, setPaths] = useState<string[]>([])
  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return
    const draw = () => {
      const box = el.getBoundingClientRect()
      const o = el.querySelector('.brain-orb')?.getBoundingClientRect()
      const items = [...el.querySelectorAll('[data-node]')].map((n) => n.getBoundingClientRect())
      if (!o || !items.length || items[0].left < o.right) { setPaths((p) => (p.length ? [] : p)); return }
      const sx = o.right - box.left - o.width * 0.08, sy = o.top - box.top + o.height / 2
      const next = items.map((r) => {
        const ex = r.left - box.left, ey = r.top - box.top + r.height / 2, mx = (sx + ex) / 2
        return `M${sx.toFixed(1)},${sy.toFixed(1)} C${mx.toFixed(1)},${sy.toFixed(1)} ${mx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`
      })
      setPaths((p) => (p.join() === next.join() ? p : next))
    }
    draw()
    const ro = new ResizeObserver(draw); ro.observe(el)
    window.addEventListener('scroll', draw, { passive: true })
    return () => { ro.disconnect(); window.removeEventListener('scroll', draw) }
  }, [])
  return (
    <section className="brain2" ref={wrap}>
      <svg className="brain-lines" aria-hidden="true">{paths.map((d, i) => <path key={i} d={d} />)}</svg>
      {orb}
      <div className="brain-list">{list}</div>
      {detail}
    </section>
  )
}

/** Esfera de puntos con tu foto en el centro */
function BrainOrb() {
  const dots = useMemo(() => {
    const out: { x: number; y: number; r: number; o: number; c: boolean }[] = []
    const N = 520, rot = 0.5
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.39996
      let x = Math.cos(th) * rad, z = Math.sin(th) * rad
      const x2 = x * Math.cos(rot) - z * Math.sin(rot); z = x * Math.sin(rot) + z * Math.cos(rot); x = x2
      const wob = 1 + 0.06 * Math.sin(th * 3 + y * 4)
      const d = (z + 1) / 2
      out.push({ x: 100 + x * 88 * wob, y: 100 + y * 84 * wob, r: 0.7 + d * 1.5, o: 0.15 + d * 0.65, c: i % 23 === 0 && z > 0 })
    }
    return out.sort((a, b) => a.o - b.o)
  }, [])
  return (
    <div className="brain-orb">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c ? '#7B6CF0' : '#3A3A55'} opacity={d.o} />)}
      </svg>
      <img src="/icon-192.png" alt="Alba" className="brain-photo" />
    </div>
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
