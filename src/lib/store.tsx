import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { FLOWS } from './flows'
import { stepPhase, type Phase, makePlan, type DayCap, type Plan } from './plan'

const ORDER: Status[] = ['idea', 'planificacion', 'grabacion', 'grabado', 'edicion', 'editado', 'listo', 'subido']
/** A qué estado pasa un vídeo al terminar un paso de esa fase (null = se queda como está) */
function nextStatus(cur: Status, phase: Phase, grabarPendiente: boolean): Status | null {
  const target: Status = phase === 'plan' ? (grabarPendiente ? 'grabacion' : 'grabado') : phase === 'grabar' ? 'grabado' : 'edicion'
  return ORDER.indexOf(target) > ORDER.indexOf(cur) ? target : null
}
import { today } from './dates'
import { assignColors, isActive, type Flow, type Idea, type Skip, type Status, type Step, type Video } from './types'

interface Store {
  session: Session | null
  loading: boolean
  /** ya se han cargado los datos al menos una vez */
  loaded: boolean
  /** último paso marcado como hecho, para poder deshacer */
  lastDone: Step | null
  clearLastDone: () => void
  error: string | null
  videos: Video[]
  steps: Step[]
  skips: Skip[]
  ideas: Idea[]
  plan: Plan
  caps: DayCap[]
  reload: () => Promise<void>
  addVideo: (v: { title: string; description?: string | null; flow: Flow; publish_date: string | null; status: Status; idea_id?: string | null; notes?: string | null }) => Promise<string | null>
  updateVideo: (id: string, patch: Partial<Video>) => Promise<string | null>
  deleteVideo: (id: string) => Promise<void>
  toggleStep: (step: Step) => Promise<void>
  skipToday: (reason: string, note?: string) => Promise<void>
  undoSkip: (day: string) => Promise<void>
  addIdea: (i: Omit<Idea, 'id' | 'created_on' | 'video_id' | 'source'> & { source?: Idea['source'] }) => Promise<void>
  updateIdea: (id: string, patch: Partial<Idea>) => Promise<void>
  deleteIdea: (id: string) => Promise<void>
  linkIdea: (ideaId: string, videoId: string) => Promise<void>
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fuera de StoreProvider')
  return s
}

const nice = (msg: string) =>
  /videos_una_tablet/.test(msg) ? 'Ya tienes un vídeo en edición (en la tablet). Pásalo a Editado antes de meter otro.' : msg

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [lastDone, setLastDone] = useState<Step | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [videos, setVideos] = useState<Video[]>([])
  const [steps, setSteps] = useState<Step[]>([])
  const [skips, setSkips] = useState<Skip[]>([])
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [caps, setCaps] = useState<DayCap[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const reload = useCallback(async () => {
    if (!session) { setLoading(false); return }
    setLoading(true); setError(null)
    const [v, s, k, i, c] = await Promise.all([
      supabase.from('videos').select('*').order('publish_date', { ascending: true, nullsFirst: false }),
      supabase.from('steps').select('*').order('idx'),
      supabase.from('skips').select('*').gte('day', today()),
      supabase.from('ideas').select('*').order('created_at', { ascending: false }),
      supabase.from('day_caps').select('day, minutes, note').gte('day', today()),
    ])
    const err = v.error || s.error || k.error || i.error
    if (err) setError(err.message)
    setVideos((v.data ?? []) as Video[])
    setSteps((s.data ?? []) as Step[])
    setSkips((k.data ?? []) as Skip[])
    setIdeas((i.data ?? []) as Idea[])
    setCaps((c.data ?? []) as DayCap[])
    setLoading(false)
    setLoaded(true)
  }, [session])

  useEffect(() => { if (ready) reload() }, [ready, reload])

  // Al volver a la app (o cambiar de día) se recalcula todo
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [reload])

  const plan = useMemo(() => { assignColors(videos); return makePlan(videos, steps, skips, today(), caps) }, [videos, steps, skips, caps])

  const addVideo: Store['addVideo'] = async ({ title, description = null, flow, publish_date, status, idea_id = null, notes = null }) => {
    const kind = flow === 'short' ? 'short' : 'largo'
    const { data, error } = await supabase.from('videos').insert({ title, description, flow, kind, publish_date, status, idea_id, notes }).select().single()
    if (error) return nice(error.message)
    const rows = FLOWS[flow].map((s, idx) => ({ video_id: data.id, idx, name: s.name, size: s.size }))
    const r2 = await supabase.from('steps').insert(rows)
    if (r2.error) return r2.error.message
    if (idea_id) await supabase.from('ideas').update({ video_id: data.id }).eq('id', idea_id)
    await reload()
    return null
  }

  const updateVideo: Store['updateVideo'] = async (id, patch) => {
    const { error } = await supabase.from('videos').update(patch).eq('id', id)
    if (error) return nice(error.message)
    setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, ...patch } : v)))
    return null
  }

  const deleteVideo = async (id: string) => {
    await supabase.from('videos').delete().eq('id', id)
    await reload()
  }

  const toggleStep = async (step: Step) => {
    const done_at = step.done_at ? null : new Date().toISOString()
    setSteps((ss) => ss.map((s) => (s.id === step.id ? { ...s, done_at } : s)))
    const { error } = await supabase.from('steps').update({ done_at }).eq('id', step.id)
    if (error) { setError(error.message); return }
    setLastDone(done_at ? { ...step, done_at } : null)
    // Último paso hecho → listo para subir 🎉
    const rest = steps.filter((s) => s.video_id === step.video_id && s.id !== step.id)
    const video = videos.find((v) => v.id === step.video_id)
    if (video && done_at && rest.every((s) => s.done_at) && isActive(video.status)) {
      await updateVideo(video.id, { status: 'listo' })
    } else if (video && done_at) {
      // El estado avanza solo (nunca hacia atrás): plan → en grabación → grabado → en edición
      const next = nextStatus(video.status, stepPhase(step.name), rest.some((s) => stepPhase(s.name) === 'grabar' && !s.done_at))
      if (next) await updateVideo(video.id, { status: next })
    }
  }

  const skipToday = async (reason: string, note?: string) => {
    await supabase.from('skips').upsert({ day: today(), reason, note: note || null }, { onConflict: 'user_id,day' })
    await reload()
  }
  const undoSkip = async (day: string) => {
    await supabase.from('skips').delete().eq('day', day)
    await reload()
  }

  const addIdea: Store['addIdea'] = async (i) => {
    await supabase.from('ideas').insert(i)
    await reload()
  }
  const updateIdea = async (id: string, patch: Partial<Idea>) => {
    setIdeas((is) => is.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    await supabase.from('ideas').update(patch).eq('id', id)
  }
  const deleteIdea = async (id: string) => {
    await supabase.from('ideas').delete().eq('id', id)
    setIdeas((is) => is.filter((x) => x.id !== id))
  }
  const linkIdea = async (ideaId: string, videoId: string) => {
    await supabase.from('ideas').update({ video_id: videoId }).eq('id', ideaId)
    await reload()
  }

  const value: Store = {
    session, loading: !ready || loading, loaded: ready && (loaded || !session), lastDone, clearLastDone: () => setLastDone(null), error, videos, steps, skips, ideas, plan, caps, reload,
    addVideo, updateVideo, deleteVideo, toggleStep, skipToday, undoSkip, addIdea, updateIdea, deleteIdea, linkIdea,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
