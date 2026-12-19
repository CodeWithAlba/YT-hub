import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowSquareOut, PencilSimple, Plus } from '@phosphor-icons/react'
import { navigate } from '../lib/nav'
import { Md } from '../components/Md'
import { supabase } from '../lib/supabase'
import { Sheet } from '../components/Sheet'
import { SOURCE_EMOJI, SOURCE_LABEL, type Source } from '../lib/types'

export const CATEGORIES: { name: string; emoji: string; hint: string }[] = [
  { name: 'Estilos de edición', emoji: '🎨', hint: 'Cómo edita cada creadora, despiezado en pasos para copiarlo' },
  { name: 'Creadoras', emoji: '💗', hint: 'Canales y cuentas que me inspiran' },
  { name: 'Tipos de vídeo', emoji: '🎬', hint: 'Formatos que me gustaría hacer' },
  { name: 'Edición', emoji: '✂️', hint: 'Transiciones, ritmo, textos, trucos' },
  { name: 'Ganchos y guion', emoji: '🪝', hint: 'Cómo empiezan, cómo cuentan' },
  { name: 'Planos y estética', emoji: '📷', hint: 'Encuadres, luz, colores' },
  { name: 'Música y sonido', emoji: '🎵', hint: 'Canciones, ambientes, voz en off' },
  { name: 'Miniaturas y títulos', emoji: '🖼️', hint: 'Lo que me hace clicar' },
]
const emojiOf = (c: string) => CATEGORIES.find((x) => x.name === c)?.emoji ?? '✨'

type Format = 'ambos' | 'video' | 'short'
interface Insp { id: string; category: string; title: string; url: string | null; note: string | null; source: Source; format: Format; image_url: string | null }
const FORMAT_LABEL: Record<Format, string> = { video: '🎞️ Para vídeos largos', short: '📱 Para Shorts', ambos: '✨ Para los dos' }
/** En estas categorías, lo de vídeo largo y lo de Short va por separado */
const SPLIT = ['Estilos de edición', 'Edición', 'Miniaturas y títulos', 'Ganchos y guion']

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
  const [fmt, setFmt] = useState<Format | 'todo'>('todo')
  const [edit, setEdit] = useState<Insp | 'new' | null>(null)
  const load = async () => {
    const { data } = await supabase.from('inspirations').select('id, category, title, url, note, source, format, image_url').order('created_at')
    setItems((data ?? []) as Insp[])
  }
  useEffect(() => { load() }, [])

  const shown = (items ?? []).filter((i) => (who === 'todas' || i.source === who) && (fmt === 'todo' || i.format === 'ambos' || i.format === fmt))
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
        <div className="row" style={{ gap: 8 }}>
          <div className="seg sm" style={{ flex: 1 }}>
            <button aria-pressed={fmt === 'todo'} onClick={() => setFmt('todo')}>Todo</button>
            <button aria-pressed={fmt === 'video'} onClick={() => setFmt('video')}>🎞️ Vídeo</button>
            <button aria-pressed={fmt === 'short'} onClick={() => setFmt('short')}>📱 Short</button>
          </div>
          <select className="mini-select" value={who} onChange={(e) => setWho(e.target.value as Source | 'todas')} aria-label="De quién">
            <option value="todas">Todas</option>
            {(['alba', 'claude', 'vidiq'] as Source[]).map((s) => <option key={s} value={s}>{SOURCE_EMOJI[s]} {SOURCE_LABEL[s].replace('De ', '')}</option>)}
          </select>
        </div>
      </div>
      <div className="masonry">
      {items && cats.map((c) => {
        const list = shown.filter((i) => i.category === c.name)
        if (!list.length && !cat) return null
        return (
          <section key={c.name} className="card" style={{ gap: 0, paddingBottom: 6 }}>
            <h2 className="h2" style={{ marginBottom: 4 }}>{c.emoji} {c.name}</h2>
            {!list.length && <p className="muted small" style={{ margin: 0 }}>Aún nada. Mándale el enlace a Claude o añádelo con el +.</p>}
            {(SPLIT.includes(c.name) ? (['video', 'short', 'ambos'] as Format[]) : [null]).map((f) => {
              const sub = f ? list.filter((i) => i.format === f) : list
              if (!sub.length) return null
              return (
                <div key={f ?? 'all'} className="stack" style={{ gap: 0 }}>
                  {f && <span className="eyebrow" style={{ margin: '8px 0 2px' }}>{FORMAT_LABEL[f]}</span>}
                  {sub.map((i) => <InspRow key={i.id} i={i} />)}
                </div>
              )
            })}
          </section>
        )
      })}
      </div>
      {items && !shown.length && <p className="note">No hay nada con este filtro.</p>}
      <button className="fab" onClick={() => setEdit('new')} aria-label="Nueva inspiración"><Plus size={26} weight="bold" /></button>
      {edit && <InspForm item={edit === 'new' ? null : edit} defaultCat={cat ?? 'Creadoras'} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

function InspRow({ i }: { i: Insp; onOpen?: () => void }) {
  return (
    <button className="list-row" onClick={() => navigate(`insp/${i.id}`)}>
      {i.image_url && <img src={i.image_url} alt="" className="list-thumb" />}
      <span className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
        <b className="list-title">{i.title}</b>
        {i.source !== 'alba' && <span><span className={`pill xs src-${i.source}`}>{SOURCE_EMOJI[i.source]} {SOURCE_LABEL[i.source]}</span></span>}
      </span>
      <span className="muted">›</span>
    </button>
  )
}

/** Página de una inspiración o creadora */
export function InspPage({ id, go }: { id: string; go: (t: string) => void }) {
  const [item, setItem] = useState<Insp | null | undefined>(undefined)
  const [edit, setEdit] = useState(false)
  const load = async () => {
    const { data } = await supabase.from('inspirations').select('id, category, title, url, note, source, format, image_url').eq('id', id).maybeSingle()
    setItem((data as Insp) ?? null)
  }
  useEffect(() => { load() }, [id])
  if (item === undefined) return null
  if (item === null) return <p className="note">Ya no existe. <button className="btn ghost sm" onClick={() => go('inspiracion')}>Ir a Inspiración</button></p>
  const href = linkOf(item)
  return (
    <>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onClick={() => go('inspiracion')}><ArrowLeft size={16} /> Inspiración</button>
      <header className="stack" style={{ gap: 8 }}>
        <p className="eyebrow">{emojiOf(item.category)} {item.category}{item.format !== 'ambos' ? ` · ${item.format === 'short' ? '📱 Short' : '🎞️ Vídeo largo'}` : ''}</p>
        <h1 className="page-title">{item.title}</h1>
        <span className="row wrap" style={{ gap: 6 }}>
          <span className={`pill xs src-${item.source}`}>{SOURCE_EMOJI[item.source]} {SOURCE_LABEL[item.source]}</span>
        </span>
      </header>
      {item.image_url && <a href={item.image_url} target="_blank" rel="noreferrer"><img src={item.image_url} alt="" style={{ width: '100%', maxHeight: 460, objectFit: 'cover', borderRadius: 20, display: 'block' }} /></a>}
      <section className="card" style={{ gap: 10 }}>
        <h2 className="h2">Qué me gusta</h2>
        {item.note ? <Md text={item.note} /> : <p className="muted small" style={{ margin: 0 }}>Aún sin notas.</p>}
      </section>
      <div className="row wrap" style={{ gap: 8 }}>
        {href && <a className="btn" href={href} target="_blank" rel="noreferrer"><ArrowSquareOut size={18} /> {item.url ? 'Abrir' : 'Buscar su canal'}</a>}
        <button className="btn secondary" onClick={() => setEdit(true)}><PencilSimple size={18} /> Editar</button>
      </div>
      {edit && <InspForm item={item} defaultCat={item.category} onClose={() => setEdit(false)} onSaved={() => { load() }} onDeleted={() => go('inspiracion')} />}
    </>
  )
}

function InspForm({ item, defaultCat, onClose, onSaved, onDeleted }: { item: Insp | null; defaultCat: string; onClose: () => void; onSaved: () => void; onDeleted?: () => void }) {
  const [category, setCategory] = useState(item?.category ?? defaultCat)
  const [title, setTitle] = useState(item?.title ?? '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [format, setFormat] = useState<Format>(item?.format ?? 'ambos')
  const [image, setImage] = useState<string | null>(item?.image_url ?? null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const upload = async (file: File) => {
    setUploading(true)
    const { data: u } = await supabase.auth.getUser()
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${u.user?.id}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('inspiracion').upload(path, file, { contentType: file.type, upsert: false })
    if (!error) setImage(supabase.storage.from('inspiracion').getPublicUrl(path).data.publicUrl)
    else alert('No se ha podido subir la imagen: ' + error.message)
    setUploading(false)
  }
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    const row = { category, title: title.trim(), url: url.trim() || null, note: note.trim() || null, format, image_url: image }
    if (item) await supabase.from('inspirations').update(row).eq('id', item.id)
    else await supabase.from('inspirations').insert(row)
    setBusy(false); onSaved(); onClose()
  }
  const remove = async () => {
    if (!item || !confirm('¿Borrar esta inspiración?')) return
    await supabase.from('inspirations').delete().eq('id', item.id); onClose(); if (onDeleted) onDeleted(); else onSaved()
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
        <label className="field">¿Para qué?
          <select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            <option value="ambos">✨ Para los dos</option><option value="video">🎞️ Vídeos largos</option><option value="short">📱 Shorts</option>
          </select>
        </label>
        <div className="field">Imagen (captura, miniatura…)
          {image && <img src={image} alt="" style={{ width: '100%', borderRadius: 14, maxHeight: 280, objectFit: 'cover' }} />}
          <div className="row" style={{ gap: 8 }}>
            <label className="btn secondary sm" style={{ cursor: 'pointer' }}>{uploading ? 'Subiendo…' : image ? 'Cambiar imagen' : 'Añadir imagen'}
              <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f) }} />
            </label>
            {image && <button type="button" className="btn ghost sm" onClick={() => setImage(null)}>Quitar</button>}
          </div>
        </div>
        <label className="field">Qué me gusta<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qué quiero copiar de aquí…" /></label>
        {item?.url && <a className="btn secondary" href={item.url} target="_blank" rel="noreferrer"><ArrowSquareOut size={18} /> Abrir enlace</a>}
        <button className="btn" disabled={busy || uploading || !title.trim()}>Guardar</button>
        {item && <button type="button" className="btn ghost" onClick={remove}>Borrar</button>}
      </form>
    </Sheet>
  )
}
