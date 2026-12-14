// Fechas en hora local como 'YYYY-MM-DD' (sin líos de zonas horarias)
export const iso = (d: Date) => {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const today = () => iso(new Date())
/** 1 = lunes … 7 = domingo */
export const isoDow = (s: string) => { const d = parse(s).getDay(); return d === 0 ? 7 : d }
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const dayName = (s: string) => DIAS[parse(s).getDay()]
export const nice = (s: string) => { const d = parse(s); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}` }
export const short = (s: string) => { const d = parse(s); return `${d.getDate()} ${MESES[d.getMonth()]}` }

/** Próximo domingo desde hoy (o el siguiente si hoy es domingo) */
export const nextSunday = (from = today()) => { const dow = isoDow(from); return addDays(from, dow === 7 ? 7 : 7 - dow) }
