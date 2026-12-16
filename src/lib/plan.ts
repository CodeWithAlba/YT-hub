import { isActive } from './types'
import { addDays, diffDays, isoDow, today as hoy } from './dates'
import type { Size, Skip, Step, Video } from './types'

// El ritmo acordado (igual que day_cap en Supabase):
// lunes y jueves un ratito (si te apetece), miércoles tarde larga en casa, viernes cierre en la cafetería ☕.
export const DAY_CAP: Record<number, number> = { 1: 30, 2: 0, 3: 120, 4: 30, 5: 120, 6: 0, 7: 0 }
export const DAY_KIND: Record<number, string | null> = {
  1: 'Ratito (si te apetece)', 2: null, 3: 'Tarde larga', 4: 'Ratito (si te apetece)', 5: 'Cierre en la cafetería ☕', 6: null, 7: null,
}
export const mins = (s: Size) => (s === 'tarde' ? 90 : 30)

/** Fases de un vídeo nuevo: planificar y editar van en tus huecos de siempre; grabar, en días de grabación */
export type Phase = 'plan' | 'grabar' | 'editar'
export const stepPhase = (name: string): Phase => (/^grabar$/i.test(name.trim()) ? 'grabar' : /^plan/i.test(name.trim()) ? 'plan' : 'editar')
/** Días de grabación (minutos por día de la semana): de momento, fines de semana */
export const REC_CAP: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 180, 7: 180 }
const HORIZON = 200

export interface Slot { step: Step; video: Video; day: string; extra?: boolean }
export interface Plan {
  byDay: Map<string, Slot[]>
  /** id de vídeo → día en que queda listo (último paso) */
  readyOn: Map<string, string | null>
  /** vídeos que no llegan a dejarse programados 2 días antes */
  risky: Video[]
}

/** Finde: solo si hace falta para llegar (nunca martes) */
export const EXTRA_CAP: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 120, 7: 120 }

/** Reparte los pasos pendientes desde hoy. Nunca hay atrasadas: lo no hecho se recoloca solo.
 *  Si un vídeo no llega con el ritmo normal, se usan huecos de finde antes de su fecha.
 *  Ningún paso se coloca después de que el vídeo salga. */
export interface DayCap { day: string; minutes: number; note: string | null }

/** Minutos para editar ese día: lo que diga la disponibilidad especial (vacaciones…) o el ritmo normal */
export const capFor = (day: string, caps: DayCap[]) => caps.find((c) => c.day === day)?.minutes ?? DAY_CAP[isoDow(day)]

export function makePlan(videos: Video[], steps: Step[], skips: Skip[], today = hoy(), caps: DayCap[] = []): Plan {
  const rem: number[] = Array.from({ length: HORIZON }, (_, i) => capFor(addDays(today, i), caps))
  const extra: number[] = Array.from({ length: HORIZON }, (_, i) => (caps.some((c) => c.day === addDays(today, i)) ? 0 : EXTRA_CAP[isoDow(addDays(today, i))]))
  const rec: number[] = Array.from({ length: HORIZON }, (_, i) => REC_CAP[isoDow(addDays(today, i))])
  for (const s of skips) { const i = diffDays(today, s.day); if (i >= 0 && i < HORIZON) { rem[i] = 0; extra[i] = 0; rec[i] = 0 } }
  const doneToday = steps.filter((s) => s.done_at && localDay(s.done_at) === today).reduce((a, s) => a + mins(s.size), 0)
  rem[0] = Math.max(0, rem[0] - doneToday)
  extra[0] = Math.max(0, extra[0] - doneToday)

  const byDay = new Map<string, Slot[]>()
  const readyOn = new Map<string, string | null>()
  const risky: Video[] = []
  const active = videos
    .filter((v) => isActive(v.status) && v.publish_date)
    .sort((a, b) => (a.status === 'edicion' ? -1 : b.status === 'edicion' ? 1 : a.publish_date! < b.publish_date! ? -1 : a.publish_date! > b.publish_date! ? 1 : a.created_at < b.created_at ? -1 : 1))

  type Pick = { i: number; extra: boolean; rec?: boolean }
  // Un vídeo detrás de otro: en la tablet solo cabe uno, así que el siguiente empieza cuando acaba el anterior
  let startAt = 0
  const simulate = (pending: Step[], useExtra: boolean, limit: number, partial = false): Pick[] | null => {
    const r = [...rem], x = [...extra], g = [...rec]
    const picks: Pick[] = []
    let last = startAt
    for (const s of pending) {
      const need = mins(s.size)
      const isRec = stepPhase(s.name) === 'grabar'
      let found: Pick | null = null
      for (let i = last; i < Math.min(limit, HORIZON); i++) {
        if (isRec) { if (g[i] >= need) { found = { i, extra: false, rec: true }; break } continue }
        if (r[i] >= need) { found = { i, extra: false }; break }
        if (useExtra && x[i] >= need) { found = { i, extra: true }; break }
      }
      if (!found) return partial ? picks : null
      if (found.rec) g[found.i] -= need; else if (found.extra) x[found.i] -= need; else r[found.i] -= need
      picks.push(found); last = found.i
    }
    return picks
  }

  for (const v of active) {
    const pending = steps.filter((s) => s.video_id === v.id && !s.done_at).sort((a, b) => a.idx - b.idx)
    const deadline = diffDays(today, addDays(v.publish_date!, -2)) + 1 // días disponibles (incluido el de programar)
    const out = diffDays(today, v.publish_date!) // el día que sale ya no se edita
    let picks = simulate(pending, false, deadline) ?? simulate(pending, true, deadline)
    let atRisk = false
    if (!picks) {
      // No llega ni con el finde: se reparte hasta el día antes de salir y avisa
      atRisk = true
      picks = simulate(pending, true, Math.max(out, 1), true) ?? []
    }
    picks.forEach((pk, k) => {
      const need = mins(pending[k].size)
      if (pk.rec) rec[pk.i] -= need; else if (pk.extra) extra[pk.i] -= need; else rem[pk.i] -= need
      const day = addDays(today, pk.i)
      if (!byDay.has(day)) byDay.set(day, [])
      byDay.get(day)!.push({ step: pending[k], video: v, day, extra: pk.extra })
    })
    if (picks.length) startAt = picks[picks.length - 1].i
    // Lo que no cabe ni así se queda sin día (no se pinta después de que salga)
    if (picks.length < pending.length) atRisk = true
    readyOn.set(v.id, pending.length ? (picks.length === pending.length ? addDays(today, picks[picks.length - 1].i) : null) : today)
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
