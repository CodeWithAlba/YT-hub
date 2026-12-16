import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface ChannelDay { day: string; subscribers: number; views: number; video_count: number }
export interface Comment {
  id: string; video_id: string | null; video_title: string | null; author: string | null; author_image: string | null
  body: string | null; published_at: string; likes: number; replies: number; answered: boolean; seen_at: string | null
}

export const GOAL = 1000
export const fmt = (n: number) => n.toLocaleString('es-ES')
export const replyUrl = (c: Comment) => `https://www.youtube.com/watch?v=${c.video_id}&lc=${c.id}`
export const isNew = (c: Comment) => !c.seen_at && !c.answered

export function addDaysIso(day: string, n: number) {
  const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Suscriptores ganados desde `days` días antes del último dato */
export function subsSince(days: ChannelDay[], n: number) {
  const now = days[0]
  if (!now) return null
  const old = days.find((x) => x.day <= addDaysIso(now.day, -n))
  return old ? now.subscribers - old.subscribers : null
}

/** Días del canal y comentarios, para Hoy y Estadísticas */
export function useChannel() {
  const [days, setDays] = useState<ChannelDay[] | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const load = async () => {
    const [{ data: d }, { data: c }] = await Promise.all([
      supabase.from('yt_channel_daily').select('day, subscribers, views, video_count').order('day', { ascending: false }).limit(60),
      supabase.from('yt_comments').select('*').gte('published_at', new Date(Date.now() - 90 * 864e5).toISOString()).order('published_at', { ascending: false }).limit(60),
    ])
    setDays((d ?? []) as ChannelDay[])
    setComments((c ?? []) as Comment[])
  }
  useEffect(() => { load() }, [])

  const markSeen = async (ids: string[]) => {
    if (!ids.length) return
    const at = new Date().toISOString()
    setComments((cs) => cs.map((c) => (ids.includes(c.id) ? { ...c, seen_at: at } : c)))
    await supabase.from('yt_comments').update({ seen_at: at }).in('id', ids)
  }
  const setAnswered = async (id: string, answered: boolean) => {
    setComments((cs) => cs.map((c) => (c.id === id ? { ...c, answered } : c)))
    await supabase.from('yt_comments').update({ answered }).eq('id', id)
  }
  return { days, comments, markSeen, setAnswered, reload: load }
}
