import { useEffect, useState } from 'react'
import { CalendarBlank, Kanban, Lightbulb, Sun, YoutubeLogo } from '@phosphor-icons/react'
import { StoreProvider, useStore } from './lib/store'
import { Login } from './screens/Login'
import { Hoy } from './screens/Hoy'
import { Calendario } from './screens/Calendario'
import { Tablero } from './screens/Tablero'
import { Ideas } from './screens/Ideas'
import { Ajustes } from './screens/Ajustes'
import { Canal } from './screens/Canal'
import { UndoToast } from './components/Bits'

const TABS = ['hoy', 'calendario', 'tablero', 'ideas', 'canal', 'ajustes'] as const
type Tab = (typeof TABS)[number]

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
  return [tab, (t: string) => { window.location.hash = t; window.scrollTo(0, 0) }, arg]
}

function Shell() {
  const { session, loading, error, reload } = useStore()
  const [tab, go, arg] = useTab()
  if (loading && !session) return <div className="center"><span className="muted">Cargando…</span></div>
  if (!session) return <Login />

  const tabs = [
    { id: 'hoy', label: 'Hoy', icon: <Sun size={24} /> },
    { id: 'calendario', label: 'Calendario', icon: <CalendarBlank size={24} /> },
    { id: 'tablero', label: 'Tablero', icon: <Kanban size={24} /> },
    { id: 'ideas', label: 'Ideas', icon: <Lightbulb size={24} /> },
    { id: 'canal', label: 'Canal', icon: <YoutubeLogo size={24} /> },
  ]
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="brand-logo">YT</span><span className="brand-name">YT Hub</span></div>
        <nav className="stack" style={{ gap: 4 }}>
          {tabs.map((t) => (
            <button key={t.id} className="side-link" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>{t.icon}<span>{t.label}</span></button>
          ))}
        </nav>
      </aside>
      <main className={`main${tab === 'tablero' ? ' wide' : ''}`}>
        {error && <div className="error">Algo ha fallado: {error} <button className="btn secondary sm" onClick={reload}>Reintentar</button></div>}
        {tab === 'hoy' && <Hoy go={go} />}
        {tab === 'calendario' && <Calendario key={arg ?? 'hoy'} initialDay={arg} />}
        {tab === 'tablero' && <Tablero />}
        {tab === 'ideas' && <Ideas />}
        {tab === 'ajustes' && <Ajustes go={go} />}
        {tab === 'canal' && <Canal />}
      </main>
      <nav className="tabbar" aria-label="Navegación principal">
        {tabs.map((t) => (
          <button key={t.id} className="tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </nav>
      <UndoToast />
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
