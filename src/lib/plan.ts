import { addDays, diffDays, isoDow, today as hoy } from './dates'
import type { Size, Skip, Step, Video } from './types'

// El ritmo acordado (igual que day_cap en Supabase):
// lunes y jueves un ratito (si te apetece), miércoles tarde larga en casa, viernes cierre en la cafetería ☕.
export const DAY_CAP: Record<number, number> = { 1: 30, 2: 0, 3: 120, 4: 30, 5: 120, 6: 0, 7: 0 }
export const DAY_KIND: Record<number, string | null> = {
  1: 'Ratito (si te apetece)', 2: null, 3: 'Tarde larga', 4: 'Ratito (si te apetece)', 5: 'Cierre en la cafetería ☕', 6: null, 7: null,
}
export const mins = (s: Size) => (s === 'tarde' ? 90 : 30)
const HORIZON = 200

export interface Slot { step: Step; video: Video; day: string }
export interface Plan {
  byDay: Map<string, Slot[]>
  /** id de vídeo → día en que queda listo (último paso) */
  readyOn: Map<string, string | null>
  /** vídeos que no llegan a su viernes */
  risky: Video[]
}

/** Reparte los pasos pendientes desde hoy. Nunca hay atrasadas: lo no hecho se recoloca solo. */
export function makePlan(videos: Video[], steps: Step[], skips: Skip[], today = hoy()): Plan {
  const rem: number[] = Array.from({ length: HORIZON }, (_, i) => DAY_CAP[isoDow(addDays(today, i))])
  for (const s of skips) { const i = diffDays(today, s.day); if (i >= 0 && i < HORIZON) rem[i] = 0 }
  const doneToday = steps.filter((s) => s.done_at && localDay(s.done_at) === today).reduce((a, s) => a + mins(s.size), 0)
  rem[0] = Math.max(0, rem[0] - doneToday)

  const byDay = new Map<string, Slot[]>()
  const readyOn = new Map<string, string | null>()
  const risky: Video[] = []
  const active = videos
    .filter((v) => (v.status === 'en_curso' || v.status === 'tablet') && v.publish_date)
    .sort((a, b) => (a.publish_date! < b.publish_date! ? -1 : a.publish_date! > b.publish_date! ? 1 : a.created_at < b.created_at ? -1 : 1))

  for (const v of active) {
    let last = 0
    let ready: string | null = null
    const pending = steps.filter((s) => s.video_id === v.id && !s.done_at).sort((a, b) => a.idx - b.idx)
    let atRisk = false
    for (const s of pending) {
      const need = mins(s.size)
      let found = -1
      for (let i = last; i < HORIZON; i++) if (rem[i] >= need) { found = i; break }
      if (found < 0) { atRisk = true; ready = null; break }
      rem[found] -= need
      last = found
      const day = addDays(today, found)
      ready = day
      if (!byDay.has(day)) byDay.set(day, [])
      byDay.get(day)!.push({ step: s, video: v, day })
      if (day > addDays(v.publish_date!, -2)) atRisk = true
    }
    readyOn.set(v.id, pending.length ? ready : today)
    if (atRisk) risky.push(v)
  }
  return { byDay, readyOn, risky }
}

export const localDay = (ts: string) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** El siguiente paso pendiente (para "adelantar" cuando hoy no toca nada) */
export function nextUp(plan: Plan, today = hoy()): Slot | null {
  const days = [...plan.byDay.keys()].filter((d) => d >= today).sort()
  return days.length ? plan.byDay.get(days[0])![0] : null
}
