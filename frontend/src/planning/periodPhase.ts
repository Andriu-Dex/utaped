import type { Period } from '../shared/api'

export interface PeriodStage { key: string; label: string; from: string; to: string; state: 'done' | 'current' | 'upcoming' }
export interface PeriodPhase { stages: PeriodStage[]; current: PeriodStage | null; headline: string; progress: number }

/** Whole days from `from` to `to`, both ISO dates (YYYY-MM-DD). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000)
}

export function localToday() {
  return new Date().toLocaleDateString('en-CA')
}

function remaining(days: number) {
  return days <= 0 ? 'hoy' : days === 1 ? 'mañana' : 'en ' + days + ' días'
}

/** Derives the visible phases of a period; missing phase dates are skipped instead of invented. */
export function periodPhase(period: Period, today = localToday()): PeriodPhase {
  const start = period.starts_on.slice(0, 10), end = period.ends_on.slice(0, 10)
  const raw: Omit<PeriodStage, 'state'>[] = []
  if (period.preparation_starts_on) raw.push({ key: 'preparation', label: 'Elaboración', from: period.preparation_starts_on.slice(0, 10), to: (period.preparation_ends_on ?? period.review_starts_on ?? end).slice(0, 10) })
  if (period.review_starts_on) raw.push({ key: 'review', label: 'Revisión', from: period.review_starts_on.slice(0, 10), to: (period.review_ends_on ?? end).slice(0, 10) })
  // Preparation may stay open during review; for display the later phase owns the overlap.
  for (let index = 1; index < raw.length; index++) if (raw[index].from < raw[index - 1].to) raw[index - 1].to = raw[index].from
  const followUpFrom = raw.length ? raw[raw.length - 1].to : start
  if (followUpFrom < end) raw.push({ key: 'follow-up', label: 'Ejecución y cierre', from: followUpFrom, to: end })
  const stages: PeriodStage[] = raw.map(stage => ({ ...stage, state: today > stage.to ? 'done' : today >= stage.from ? 'current' : 'upcoming' }))
  // Adjacent phases share a boundary day; the earlier phase owns it.
  let current: PeriodStage | null = null
  for (const stage of stages) { if (stage.state === 'current' && !current) current = stage; else if (stage.state === 'current') stage.state = 'upcoming' }
  const total = Math.max(1, daysBetween(start, end))
  const progress = Math.min(100, Math.max(0, Math.round(daysBetween(start, today) / total * 100)))
  let headline: string
  if (period.status === 'CLOSED') headline = 'Período cerrado'
  else if (today < start) headline = 'El período empieza ' + remaining(daysBetween(today, start))
  else if (today > end) headline = 'El período terminó'
  else if (current) headline = current.label + ' · ' + (current.key === 'follow-up' ? 'el período termina ' : 'cierra ') + remaining(daysBetween(today, current.to))
  else { const next = stages.find(stage => stage.state === 'upcoming'); headline = next ? next.label + ' empieza ' + remaining(daysBetween(today, next.from)) : 'Período en curso' }
  return { stages, current, headline, progress }
}
