import { useEffect, useState } from 'react'
import { BookOpenText, Brain, Plus, CalendarBlank, ChartLineUp, Gear, Kanban, Lightbulb, List, Binoculars, Sparkle, SidebarSimple, Sun, X, YoutubeLogo, FilmStrip, Article } from '@phosphor-icons/react'
import { StoreProvider, useStore } from './lib/store'
import { Login } from './screens/Login'
import { Hoy } from './screens/Hoy'
import { Calendario } from './screens/Calendario'
import { Tablero } from './screens/Tablero'
import { Videos } from './screens/Videos'
import { Guiones } from './screens/Guiones'
import { Ideas } from './screens/Ideas'
import { Ajustes } from './screens/Ajustes'
import { Canal } from './screens/Canal'
import { Inspiracion, InspPage } from './screens/Inspiracion'
import { Estadisticas } from './screens/Estadisticas'
import { Radar, RadarPage } from './screens/Radar'
import { Diario } from './screens/Diario'
import { UndoToast } from './components/Bits'
import { VideoPage } from './screens/VideoPage'
import { IdeaPage } from './screens/IdeaPage'
import { navigate } from './lib/nav'
import { CLAUDE_URL } from './lib/claude'

const TABS = ['hoy', 'calendario', 'tablero', 'ideas', 'inspiracion', 'canal', 'estadisticas', 'radar', 'ajustes', 'video', 'idea', 'insp', 'hallazgo', 'diario', 'videos', 'guiones'] as const
type Tab = (typeof TABS)[number]

const NAV: { group: string; items: { id: Tab; label: string; icon: React.ReactNode }[] }[] = [
  { group: 'Tu día', items: [
    { id: 'hoy', label: 'Hoy', icon: <Sun size={22} /> },
    { id: 'calendario', label: 'Calendario', icon: <CalendarBlank size={22} /> },
    { id: 'tablero', label: 'Tablero', icon: <Kanban size={22} /> },
    { id: 'videos', label: 'Vídeos', icon: <FilmStrip size={22} /> },
  ] },
  { group: 'Crear', items: [
    { id: 'ideas', label: 'Ideas', icon: <Lightbulb size={22} /> },
    { id: 'inspiracion', label: 'Inspiración', icon: <Sparkle size={22} /> },
    { id: 'radar', label: 'Radar', icon: <Binoculars size={22} /> },
    { id: 'guiones', label: 'Guiones', icon: <Article size={22} /> },
    { id: 'diario', label: 'Diario', icon: <BookOpenText size={22} /> },
  ] },
  { group: 'Tu canal', items: [
    { id: 'estadisticas', label: 'Estadísticas', icon: <ChartLineUp size={22} /> },
    { id: 'canal', label: 'Tu cerebro', icon: <Brain size={22} /> },
  ] },
]

function useTab(): [Tab, (t: string) => void, string | undefined] {
  const read = (): Tab => {
    const h = window.location.hash.replace('#', '').split('/')[0]
    return ((TABS as readonly string[]).includes(h) ? h : 'hoy') as Tab
  }
  const param = () => window.location.hash.replace('#', '').split('/')[1]
  const [tab, setTab] = useState<Tab>(read)
  const [arg, setArg] = useState<string | undefined>(param)
  useEffect(() => {
    const on = () => { setTab(read()); setArg(param()) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [tab, navigate, arg]
}

const MINI_KEY = 'yt-hub:menu-mini'
const readMini = () => { try { const v = localStorage.getItem(MINI_KEY); return v === null ? window.innerWidth < 1200 : v === '1' } catch { return false } }

function Shell() {
  const { session, loading, error, reload } = useStore()
  const [tab, go, arg] = useTab()
  const [open, setOpen] = useState(false)
  const [mini, setMini] = useState(readMini)
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : '' }, [open])
  // Gestos: deslizar desde la izquierda abre el menú; hacia la izquierda lo cierra
  useEffect(() => {
    let sx = 0, sy = 0, track = false
    const start = (e: TouchEvent) => {
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY
      track = window.innerWidth < 900 && (open || sx < 40) && !(e.target as HTMLElement).closest('.kcard, .board, .scroller, .md-table, input, textarea, select, .sheet')
    }
    const end = (e: TouchEvent) => {
      if (!track) return
      const t = e.changedTouches[0]; const dx = t.clientX - sx; const dy = Math.abs(t.clientY - sy)
      if (dy > Math.abs(dx)) return
      if (!open && dx > 60) setOpen(true)
      else if (open && dx < -60) setOpen(false)
    }
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('touchend', end, { passive: true })
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchend', end) }
  }, [open])
  if (loading && !session) return <div className="center"><span className="muted">Cargando…</span></div>
  if (!session) return <Login />

  const toggleMini = () => setMini((m) => { try { localStorage.setItem(MINI_KEY, m ? '0' : '1') } catch { /* nada */ } return !m })
  const nav = (t: Tab) => { setOpen(false); go(t) }
  const link = (t: { id: Tab; label: string; icon: React.ReactNode }) => (
    <button key={t.id} className="side-link" aria-current={tab === t.id || (tab === 'video' && t.id === 'videos') || (tab === 'idea' && t.id === 'ideas') || (tab === 'insp' && t.id === 'inspiracion') || (tab === 'hallazgo' && t.id === 'radar') ? 'page' : undefined} onClick={() => nav(t.id)} title={mini ? t.label : undefined}>
      {t.icon}<span className="side-label">{t.label}</span>
    </button>
  )

  return (
    <div className={`app${mini ? ' mini' : ''}`}>
      <header className="topbar">
        <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Abrir menú"><List size={22} /></button>
        <span className="topbar-title">YT Hub</span>
      </header>
      {open && <div className="drawer-back" onClick={() => setOpen(false)} />}
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="between brand-row">
          <div className="brand"><img src="/icon-192.png" alt="" className="brand-logo" /><span className="brand-name side-label">YT Hub</span></div>
          <button className="icon-btn only-mobile" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X size={20} /></button>
          <button className="icon-btn only-desktop" onClick={toggleMini} aria-label={mini ? 'Desplegar menú' : 'Plegar menú'}><SidebarSimple size={20} /></button>
        </div>
        <a className="side-new" href={CLAUDE_URL} target="_blank" rel="noreferrer" title={mini ? 'Hablar con Claude' : undefined}><Plus size={16} weight="bold" /><span className="side-label">Hablar con Claude</span></a>
        <nav className="stack" style={{ gap: 18, flex: 1, overflowY: 'auto' }}>
          {NAV.map((g) => (
            <div key={g.group} className="stack" style={{ gap: 2 }}>
              <span className="side-group side-label">{g.group}</span>
              {g.items.map(link)}
            </div>
          ))}
        </nav>
        <div className="stack" style={{ gap: 2 }}>
          {link({ id: 'ajustes', label: 'Ajustes', icon: <Gear size={22} /> })}
          <div className="side-me"><img src="/icon-192.png" alt="" /><span className="stack side-label" style={{ gap: 0 }}><b style={{ fontSize: 13 }}>Alba</b><span className="muted" style={{ fontSize: 11.5 }}>@albaruii</span></span></div>
        </div>
      </aside>
      <main className={`main${tab === 'tablero' || tab === 'calendario' || tab === 'guiones' ? ' wide' : tab === 'video' || tab === 'idea' ? ' video' : ''}`}>
        {error && <div className="error">Algo ha fallado: {error} <button className="btn secondary sm" onClick={reload}>Reintentar</button></div>}
        {tab === 'hoy' && <Hoy go={go} />}
        {tab === 'calendario' && <Calendario key={arg ?? 'hoy'} initialDay={arg} />}
        {tab === 'tablero' && <Tablero />}
        {tab === 'ideas' && <Ideas />}
        {tab === 'inspiracion' && <Inspiracion />}
        {tab === 'canal' && <Canal />}
        {tab === 'estadisticas' && <Estadisticas />}
        {tab === 'radar' && <Radar />}
        {tab === 'diario' && <Diario />}
        {tab === 'videos' && <Videos />}
        {tab === 'guiones' && <Guiones />}
        {tab === 'ajustes' && <Ajustes go={go} />}
        {tab === 'video' && arg && <VideoPage key={arg} id={arg} go={go} />}
        {tab === 'idea' && arg && <IdeaPage key={arg} id={arg} go={go} />}
        {tab === 'insp' && arg && <InspPage key={arg} id={arg} go={go} />}
        {tab === 'hallazgo' && arg && <RadarPage key={arg} id={arg} go={go} />}
      </main>
      <UndoToast />
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
