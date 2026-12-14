export type Kind = 'largo' | 'short'
export type Flow = 'grabado' | 'nuevo' | 'short'
export type Status = 'en_curso' | 'tablet' | 'programado' | 'subido'
export type Size = 'ratito' | 'tarde'

export interface Video {
  id: string
  title: string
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
  inspiration: string | null
  format: string | null
  season: string | null
  video_id: string | null
}

export const STATUS_LABEL: Record<Status, string> = {
  en_curso: 'En curso',
  tablet: 'En la tablet',
  programado: 'Programado',
  subido: 'Subido',
}
export const STATUS_EMOJI: Record<Status, string> = {
  en_curso: '🎬',
  tablet: '✂️',
  programado: '⏰',
  subido: '✨',
}
export const FLOW_LABEL: Record<Flow, string> = {
  grabado: 'Ya grabado',
  nuevo: 'Vídeo nuevo',
  short: 'Short',
}
