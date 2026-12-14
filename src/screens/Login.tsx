import { useState } from 'react'
import { supabase } from '../lib/supabase'

export function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    const res = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (res.error) setError(traducir(res.error.message))
    else if (mode === 'up' && !res.data.session) setInfo('Te hemos mandado un correo para confirmar la cuenta. Ábrelo y vuelve aquí para entrar.')
  }

  return (
    <div className="center">
      <form className="auth" onSubmit={submit}>
        <img src="/icon-192.png" alt="" width={56} height={56} style={{ borderRadius: 16 }} />
        <h1 className="h1">YT Hub</h1>
        <p className="muted" style={{ margin: 0 }}>Qué toca hoy, y nada más.</p>
        <div className="seg">
          <button type="button" aria-pressed={mode === 'in'} onClick={() => setMode('in')}>Entrar</button>
          <button type="button" aria-pressed={mode === 'up'} onClick={() => setMode('up')}>Crear cuenta</button>
        </div>
        <label className="field">Correo
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">Contraseña
          <input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <div className="error">{error}</div>}
        {info && <div className="note">{info}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Un momento…' : mode === 'in' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
    </div>
  )
}

function traducir(msg: string): string {
  if (/invalid login/i.test(msg)) return 'Correo o contraseña incorrectos.'
  if (/not confirmed/i.test(msg)) return 'Aún no has confirmado el correo. Mira tu bandeja de entrada.'
  if (/already registered/i.test(msg)) return 'Ya hay una cuenta con ese correo. Prueba a entrar.'
  if (/signups not allowed/i.test(msg)) return 'Esta app es solo para una persona: ya no se pueden crear cuentas.'
  return msg
}
