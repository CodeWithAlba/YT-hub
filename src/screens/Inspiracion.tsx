import { useEffect, useState } from 'react'
import { ArrowSquareOut, Plus } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { Sheet } from '../components/Sheet'
import { SOURCE_EMOJI, SOURCE_LABEL, type Source } from '../lib/types'

export const CATEGORIES: { name: string; emoji: string; hint: string }[] = [
  { name: 'Creadoras', emoji: '💗', hint: 'Canales y cuentas que me inspiran' },
  { name: 'Tipos de vídeo', emoji: '🎬', hint: 'Formatos que me gustaría hacer' },
  { name: 'Edición', emoji: '✂️', hint: 'Transiciones, ritmo, textos, trucos' },
  { name: 'Ganchos y guion', emoji: '🪝', hint: 'Cómo empiezan, cómo cuentan' },
  { name: 'Planos y estética', emoji: '📷', hint: 'Encuadres, luz, colores' },
  { name: 'Música y sonido', emoji: '🎵', hint: 'Canciones, ambientes, voz en off' },
  { name: 'Miniaturas y títulos', emoji: '🖼️', hint: 'Lo que me hace clicar' },
]
const emojiOf = (c: string) => CATEGORIES.find((x) => x.name === c)?.emoji ?? '✨'

interface Insp { id: string; category: string; title: string; url: string | null; note: string | null; source: Source }

const isTikTok = (i: Insp) => /tiktok/i.test(i.title) || /tiktok\.com/.test(i.url ?? '')
/** Enlace del canal: el guardado o, si aún no hay, la búsqueda de la creadora */
const linkOf = (i: Insp) => i.url ?? (i.category === 'Creadoras'
  ? (isTikTok(i) ? `https://www.tiktok.com/search/user?q=${encodeURIComponent(i.title.replace(/·.*$/, '').replace(/\(.*\)/, '').trim())}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(i.title)}&sp=EgIQAg%253D%253D`)
  : null)

/** Inspiración por categorías, con el enlace para volver a verla */
export function Inspiracion() {
  const [items, setItems] = useState<Insp[] | null>(null)
  const [cat, setCat] = useState<string | null>(null)
  const [who, setWho] = useState<Source | 'todas'>('todas')
  const [edit, setEdit] = useState<Insp | 'new' | null>(null)
  const load = async () => {
    const { data } = await supabase.from('inspirations').select('id, category, title, url, note, source').order('created_at')
    setItems((data ?? []) as Insp[])
  }
  useEffect(() => { load() }, [])

  const shown = (items ?? []).filter((i) => who === 'todas' || i.source === who)
  const cats = CATEGORIES.filter((c) => !cat || c.name === cat)
  return (
    <>
      <header className="stack" style={{ gap: 6 }}>
        <p className="eyebrow">Lo que me inspira</p>
        <h1 className="h1">Inspiración</h1>
      </header>
      <div className="stack" style={{ gap: 8 }}>
        <div className="scroller">
          <button className="chip sm" aria-pressed={!cat} onClick={() => setCat(null)}>Todo</button>
          {CATEGORIES.map((c) => <button key={c.name} className="chip sm" aria-pressed={cat === c.name} onClick={() => setCat(c.name)}>{c.emoji} {c.name}</button>)}
        </div>
        <div className="seg sm" style={{ ["--n" as string]: 4 }}>
          <button aria-pressed={who === 'todas'} onClick={() => setWho('todas')}>Todas</button>
          {(['alba', 'claude', 'vidiq'] as Source[]).map((s) => <button key={s} aria-pressed={who === s} onClick={() => setWho(s)}>{SOURCE_EMOJI[s]} {SOURCE_LABEL[s].replace('De ', '')}</button>)}
        </div>
      </div>
      {items && cats.map((c) => {
        const list = shown.filter((i) => i.category === c.name)
        if (!list.length && !cat) return null
        return (
          <section key={c.name} className="card" style={{ gap: 6 }}>
            <div className="stack" style={{ gap: 2, marginBottom: 4 }}>
              <h2 className="h2">{c.emoji} {c.name}</h2>
              <span className="muted small">{c.hint}</span>
            </div>
            {!list.length && <p className="muted small" style={{ margin: 0 }}>Aún nada. Mándale el enlace a Claude o añádelo con el +.</p>}
            {list.map((i) => {
              const href = linkOf(i)
              return (
                <div key={i.id} className="check-row" style={{ alignItems: 'flex-start', cursor: 'pointer', padding: '10px 0' }} onClick={() => setEdit(i)}>
                  <div className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
                    <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <b style={{ fontSize: 15 }}>{i.title}</b>
                      {i.source !== 'alba' && <span className={`pill xs src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source]}</span>}
                    </span>
                    {i.note && <span className="muted small" style={{ lineHeight: 1.45 }}>{i.note}</span>}
                  </div>
                  {href && <a className="icon-btn" href={href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label={i.url ? 'Abrir enlace' : 'Buscar su canal'} title={i.url ? 'Abrir' : 'Buscar su canal'}><ArrowSquareOut size={16} /></a>}
                </div>
              )
            })}
          </section>
        )
      })}
      {items && !shown.length && <p className="note">No hay nada con este filtro.</p>}
      <button className="fab" onClick={() => setEdit('new')} aria-label="Nueva inspiración"><Plus size={26} weight="bold" /></button>
      {edit && <InspForm item={edit === 'new' ? null : edit} defaultCat={cat ?? 'Creadoras'} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

function InspForm({ item, defaultCat, onClose, onSaved }: { item: Insp | null; defaultCat: string; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = useState(item?.category ?? defaultCat)
  const [title, setTitle] = useState(item?.title ?? '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [busy, setBusy] = useState(false)
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    const row = { category, title: title.trim(), url: url.trim() || null, note: note.trim() || null }
    if (item) await supabase.from('inspirations').update(row).eq('id', item.id)
    else await supabase.from('inspirations').insert(row)
    setBusy(false); onSaved(); onClose()
  }
  const remove = async () => {
    if (!item || !confirm('¿Borrar esta inspiración?')) return
    await supabase.from('inspirations').delete().eq('id', item.id); onSaved(); onClose()
  }
  return (
    <Sheet onClose={onClose} label="Inspiración">
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <h2 className="h2">{emojiOf(category)} {item ? 'Inspiración' : 'Nueva inspiración'}</h2>
        <label className="field">Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}</select>
        </label>
        <label className="field">Qué es<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Transición con la puerta · Clarisse" /></label>
        <label className="field">Enlace<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtube.com/…" /></label>
        <label className="field">Qué me gusta<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qué quiero copiar de aquí…" /></label>
        {item?.url && <a className="btn secondary" href={item.url} target="_blank" rel="noreferrer"><ArrowSquareOut size={18} /> Abrir enlace</a>}
        <button className="btn" disabled={busy || !title.trim()}>Guardar</button>
        {item && <button type="button" className="btn ghost" onClick={remove}>Borrar</button>}
      </form>
    </Sheet>
  )
}
