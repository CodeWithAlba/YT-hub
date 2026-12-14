import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'

// Clave pública VAPID (la privada vive en Supabase)
const VAPID_PUB = 'BABARDkAH3g0sbuCDNmXzwTwj3paXdd2ukq5c8SID9huMTgRxIV1d3j0gqQLf4EQUnY_CfEyt6ksOORHQR8i2tg'

const toKey = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}
const b64u = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''

type State = 'cargando' | 'no-soportado' | 'instalar' | 'bloqueado' | 'apagado' | 'encendido'

/** Ajustes → Avisos: activar las notificaciones en este móvil */
export function AvisosCard() {
  const { session } = useStore()
  const [state, setState] = useState<State>('cargando')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const saveSub = async (sub: PushSubscription) => {
    const { error } = await supabase.from('push_subs').upsert({
      endpoint: sub.endpoint, p256dh: b64u(sub.getKey('p256dh')), auth: b64u(sub.getKey('auth')),
    }, { onConflict: 'endpoint' })
    return error ? error.message : null
  }

  useEffect(() => {
    (async () => {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone
      const ios = /iPhone|iPad/.test(navigator.userAgent)
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) { setState(ios && !standalone ? 'instalar' : 'no-soportado'); return }
      if (Notification.permission === 'denied') { setState('bloqueado'); return }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      setState(sub ? 'encendido' : 'apagado')
      if (sub) await saveSub(sub)
    })().catch(() => setState('no-soportado'))
  }, [session?.user.id])

  const activar = async () => {
    setBusy(true); setMsg(null)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setState(perm === 'denied' ? 'bloqueado' : 'apagado'); return }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUB) })
      const e = await saveSub(sub)
      if (e) { setMsg(`No se pudo guardar: ${e}`); return }
      setState('encendido')
      await supabase.rpc('push_test')
      setMsg('Listo. Te acabo de mandar un aviso de prueba.')
    } catch (e) {
      setMsg(`No se pudo activar: ${e instanceof Error ? e.message : String(e)}`)
    } finally { setBusy(false) }
  }

  const apagar = async () => {
    setBusy(true); setMsg(null)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) { await supabase.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
      setState('apagado')
    } finally { setBusy(false) }
  }

  const prueba = async () => {
    setMsg(null)
    const { error } = await supabase.rpc('push_test')
    setMsg(error ? 'No se pudo mandar la prueba.' : 'Enviado: te llegará en unos segundos.')
  }

  return (
    <section className="card">
      <h2 className="h2">Avisos</h2>
      <p className="muted small" style={{ margin: 0 }}>
        Miércoles y viernes a las 17:30, lo que toca. Y un aviso si peligra la fecha de un vídeo. Nada más.
      </p>
      {state === 'instalar' && <p className="small" style={{ margin: 0 }}>En el iPhone, abre YT Hub desde el icono de la pantalla de inicio (no desde Safari).</p>}
      {state === 'no-soportado' && <p className="small" style={{ margin: 0 }}>Este navegador no permite avisos. Hazlo desde el móvil, con YT Hub instalada.</p>}
      {state === 'bloqueado' && <p className="small" style={{ margin: 0 }}>Los avisos están bloqueados. Actívalos en Ajustes del móvil → Notificaciones → YT Hub.</p>}
      {state === 'apagado' && <button className="btn" disabled={busy} onClick={activar}>Activar avisos en este móvil</button>}
      {state === 'encendido' && (
        <div className="row wrap">
          <span style={{ fontWeight: 700, color: 'var(--ok)' }}>Activados ✓</span>
          <button className="btn secondary sm" onClick={prueba}>Enviar prueba</button>
          <button className="btn secondary sm" disabled={busy} onClick={apagar}>Desactivar</button>
        </div>
      )}
      {msg && <p className="muted small" role="status" style={{ margin: 0 }}>{msg}</p>}
    </section>
  )
}
