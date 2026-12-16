import { useEffect, useRef, useState } from 'react'
import { DownloadSimple, FilmSlate, MusicNotes, Microphone, Sparkle, X } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'

/** Límite de Supabase (plan gratis) por archivo */
const MAX_MB = 50
const BUCKET = 'shorts'

/** Dibuja el título como en tu receta (blanco, centrado, minúsculas) en una imagen transparente vertical */
async function titlePng(text: string): Promise<Blob> {
  const W = 720, H = 1280
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  await document.fonts?.ready
  g.font = '600 68px Inter, system-ui, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 3
  const words = text.trim().toLowerCase().split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const t = (cur + ' ' + w).trim()
    if (g.measureText(t).width > W - 110 && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  const shown = lines.slice(0, 4), lh = 82
  shown.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (shown.length - 1) / 2) * lh))
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'))
}

const mb = (f: File) => f.size / 1024 / 1024

/** Monta un primer borrador del Short: planos cortos, voz encima, música bajita y título al principio */
export function ShortMaker({ videoId, title }: { videoId: string; title: string }) {
  const [clips, setClips] = useState<File[]>([])
  const [voice, setVoice] = useState<File | null>(null)
  const [music, setMusic] = useState<File | null>(null)
  const [text, setText] = useState(title)
  const [cut, setCut] = useState(2)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ url: string; info?: string } | null>(null)
  const clipIn = useRef<HTMLInputElement>(null)
  const voiceIn = useRef<HTMLInputElement>(null)
  const musicIn = useRef<HTMLInputElement>(null)

  // ¿Ya hay un borrador montado de antes?
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser()
      if (!u.user) return
      const path = `${u.user.id}/${videoId}/borrador.mp4`
      const { data: list } = await supabase.storage.from(BUCKET).list(`${u.user.id}/${videoId}`)
      if (!list?.some((f) => f.name === 'borrador.mp4')) return
      const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
      if (data) setResult({ url: data.signedUrl, info: 'El último borrador que montaste' })
    })()
  }, [videoId])

  const tooBig = [...clips, voice, music].filter(Boolean).find((f) => mb(f!) > MAX_MB)

  const make = async () => {
    setError(null); setResult(null)
    try {
      const { data: s } = await supabase.auth.getSession()
      const uid = s.session?.user.id
      if (!uid) throw new Error('Inicia sesión otra vez')
      const base = `${uid}/${videoId}`
      const store = supabase.storage.from(BUCKET)
      const up = async (name: string, f: Blob, type: string) => {
        const { error } = await store.upload(`${base}/in/${name}`, f, { upsert: true, contentType: type })
        if (error) throw new Error(`No se ha podido subir ${name}: ${error.message}`)
        const { data, error: e2 } = await store.createSignedUrl(`${base}/in/${name}`, 1800)
        if (e2 || !data) throw new Error('No se ha podido preparar el enlace')
        return data.signedUrl
      }
      const urls: string[] = []
      for (let i = 0; i < clips.length; i++) {
        setBusy(`Subiendo clip ${i + 1} de ${clips.length}…`)
        urls.push(await up(`clip${i}`, clips[i], clips[i].type || 'video/mp4'))
      }
      setBusy('Subiendo audio…')
      const v = voice ? await up('voz', voice, voice.type || 'audio/mp4') : undefined
      const m = music ? await up('musica', music, music.type || 'audio/mpeg') : undefined
      const t = text.trim() ? await up('titulo.png', await titlePng(text), 'image/png') : undefined
      const { data: dest, error: e3 } = await store.createSignedUploadUrl(`${base}/borrador.mp4`, { upsert: true })
      if (e3 || !dest) throw new Error('No se ha podido preparar dónde guardar el vídeo')

      setBusy('Montando tu Short… (1-3 minutos, no cierres la app)')
      const r = await fetch('/api/short-render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session!.access_token}` },
        body: JSON.stringify({ clips: urls, voice: v, music: m, title: t, upload: dest.signedUrl, opts: { cut } }),
      })
      const out = await r.json().catch(() => ({ error: `El servidor ha fallado (${r.status})` }))
      if (!r.ok) throw new Error(out.error ?? 'Algo ha fallado')
      const { data: done } = await store.createSignedUrl(`${base}/borrador.mp4`, 3600)
      setResult({ url: done!.signedUrl, info: `${Math.round(out.seconds)} s · ${out.shots} planos · montado en ${out.took} s` })
      // Los originales ya no hacen falta: libera espacio
      const names = [...clips.map((_, i) => `clip${i}`), 'voz', 'musica', 'titulo.png'].map((n) => `${base}/in/${n}`)
      store.remove(names)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(null) }
  }

  return (
    <section className="card" style={{ gap: 12 }}>
      <div className="between">
        <h2 className="h2">✂️ Montar borrador</h2>
        <span className="pill">beta</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Sube tus clips y la voz en off. La app los corta en planos cortos (gancho con 3 planos de 1 s), los pone en vertical, mete la música bajita y el título al principio. Es un primer borrador para retocar en CapCut.</p>

      <input ref={clipIn} type="file" accept="video/*" multiple hidden onChange={(e) => { setClips((c) => [...c, ...Array.from(e.target.files ?? [])].slice(0, 20)); e.target.value = '' }} />
      <input ref={voiceIn} type="file" accept="audio/*,video/*" hidden onChange={(e) => { setVoice(e.target.files?.[0] ?? null); e.target.value = '' }} />
      <input ref={musicIn} type="file" accept="audio/*" hidden onChange={(e) => { setMusic(e.target.files?.[0] ?? null); e.target.value = '' }} />

      <div className="stack" style={{ gap: 8 }}>
        <button className="btn secondary sm" style={{ alignSelf: 'flex-start' }} onClick={() => clipIn.current?.click()}><FilmSlate size={16} /> Clips {clips.length ? `(${clips.length})` : ''}</button>
        {clips.length > 0 && (
          <div className="row wrap" style={{ gap: 6 }}>
            {clips.map((f, i) => (
              <span key={i} className="chip sm" style={{ gap: 4 }}>{f.name.slice(0, 18)} · {mb(f).toFixed(0)} MB
                <button aria-label={`Quitar ${f.name}`} style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex' }} onClick={() => setClips((c) => c.filter((_, j) => j !== i))}><X size={12} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn secondary sm" onClick={() => voiceIn.current?.click()}><Microphone size={16} /> {voice ? voice.name.slice(0, 20) : 'Voz en off'}</button>
          <button className="btn secondary sm" onClick={() => musicIn.current?.click()}><MusicNotes size={16} /> {music ? music.name.slice(0, 20) : 'Música'}</button>
        </div>
        <label className="field">Texto del principio
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Vacío = sin texto" />
        </label>
        <label className="field">Un plano cada {cut} s
          <input type="range" min={1} max={4} step={0.5} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
        </label>
      </div>

      {tooBig && <div className="error">«{tooBig.name}» pesa {mb(tooBig).toFixed(0)} MB y el máximo es {MAX_MB} MB. Expórtalo más ligero (por ejemplo a 1080p) o córtalo.</div>}
      {error && <div className="error">{error}</div>}
      {busy && <p className="muted small" style={{ margin: 0 }}>{busy}</p>}

      <button className="btn" disabled={!clips.length || !!busy || !!tooBig} onClick={make}><Sparkle size={16} weight="fill" /> {busy ? 'Montando…' : 'Montar borrador'}</button>

      {result && (
        <div className="stack" style={{ gap: 8 }}>
          <video src={result.url} controls playsInline style={{ width: '100%', maxWidth: 320, aspectRatio: '9/16', borderRadius: 16, background: '#000', alignSelf: 'center' }} />
          {result.info && <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>{result.info}</p>}
          <a className="btn secondary sm" style={{ alignSelf: 'center' }} href={result.url} download="borrador.mp4"><DownloadSimple size={16} /> Descargar</a>
        </div>
      )}
      <p className="muted small" style={{ margin: 0 }}>Aún no pone subtítulos automáticos: eso lo haces en CapCut con un toque.</p>
    </section>
  )
}
