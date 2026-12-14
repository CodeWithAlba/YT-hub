import { ArrowLeft } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { AvisosCard } from '../components/AvisosCard'

export function Ajustes({ go }: { go: (t: string) => void }) {
  const { session } = useStore()
  return (
    <>
      <header className="row">
        <button className="icon-btn" onClick={() => go('hoy')} aria-label="Volver"><ArrowLeft size={20} /></button>
        <h1 className="h1" style={{ fontSize: 32 }}>Ajustes</h1>
      </header>
      <AvisosCard />
      <section className="card">
        <h2 className="h2">Tu ritmo</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
          <li><b>Miércoles:</b> tarde larga en casa (~2 h)</li>
          <li><b>Viernes:</b> cierre en la cafetería ☕ y dejarlo programado</li>
          <li><b>Lunes y jueves:</b> un ratito si te apetece</li>
          <li><b>Martes y finde:</b> libres</li>
          <li><b>Domingo:</b> sale el vídeo 📺</li>
        </ul>
        <p className="muted small" style={{ margin: 0 }}>¿Quieres cambiarlo? Díselo a Claude y lo ajusta.</p>
      </section>
      <section className="card">
        <p className="muted small" style={{ margin: 0 }}>Has entrado como {session?.user.email}</p>
        <button className="btn secondary" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
      </section>
    </>
  )
}
