export type Kind = 'largo' | 'short'
export type Flow = 'grabado' | 'nuevo' | 'short'
export type Status = 'idea' | 'planificacion' | 'grabacion' | 'grabado' | 'edicion' | 'editado' | 'listo' | 'subido'
export type Source = 'alba' | 'claude' | 'vidiq'
export type Size = 'ratito' | 'tarde'

export interface Video {
  id: string
  title: string
  description: string | null
  kind: Kind
  flow: Flow
  status: Status
  publish_date: string | null
  notes: string | null
  learned: string | null
  idea_id: string | null
  created_at: string
}

export interface Step {
  id: string
  video_id: string
  idx: number
  name: string
  size: Size
  done_at: string | null
}

export interface Skip {
  id: string
  day: string
  reason: string
  note: string | null
}

export interface Idea {
  id: string
  created_on: string
  idea: string
  description: string | null
  inspiration: string | null
  format: string | null
  season: string | null
  video_id: string | null
  source: Source
}

export const SOURCE_LABEL: Record<Source, string> = { alba: 'Mía', claude: 'De Claude', vidiq: 'De vidIQ' }
export const SOURCE_EMOJI: Record<Source, string> = { alba: '🙋‍♀️', claude: '✳️', vidiq: '📈' }

export const STATUS_ORDER: Status[] = ['idea', 'planificacion', 'grabacion', 'grabado', 'edicion', 'editado', 'listo', 'subido']
/** Estados en los que el vídeo aún tiene trabajo que planificar */
export const ACTIVE: Status[] = ['planificacion', 'grabacion', 'grabado', 'edicion', 'editado']
export const isActive = (s: Status) => ACTIVE.includes(s)
export const STATUS_LABEL: Record<Status, string> = {
  idea: 'Idea',
  planificacion: 'En planificación',
  grabacion: 'En grabación',
  grabado: 'Grabado',
  edicion: 'En edición',
  editado: 'Editado',
  listo: 'Listo para subir',
  subido: 'Subido',
}
export const STATUS_HINT: Partial<Record<Status, string>> = {
  edicion: 'En la tablet (mejor uno a la vez)',
  editado: 'Falta miniatura, SEO…',
}
export const STATUS_EMOJI: Record<Status, string> = {
  idea: '💡',
  planificacion: '📝',
  grabacion: '🎥',
  grabado: '🎞️',
  edicion: '✂️',
  editado: '🖼️',
  listo: '⏰',
  subido: '✨',
}
export const FLOW_LABEL: Record<Flow, string> = {
  grabado: 'Ya grabado',
  nuevo: 'Vídeo nuevo',
  short: 'Short',
}

/** Cada vídeo, un color bien distinto (por orden de publicación) */
const PALETTE = ['#D9608C', '#4C86E0', '#E8894B', '#8B78E0', '#3FA46E', '#2BA6A6', '#C9A227', '#D9534F', '#6B7A8F', '#B05FC9']
const COLORS = new Map<string, string>()
export function assignColors(videos: Video[]) {
  COLORS.clear()
  ;[...videos]
    .sort((a, b) => ((a.publish_date ?? '9999') < (b.publish_date ?? '9999') ? -1 : (a.publish_date ?? '9999') > (b.publish_date ?? '9999') ? 1 : a.created_at < b.created_at ? -1 : 1))
    .forEach((v, i) => COLORS.set(v.id, PALETTE[i % PALETTE.length]))
}
export const videoColor = (id: string) => COLORS.get(id) ?? '#8A8A8A'
