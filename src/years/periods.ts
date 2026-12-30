import { addDays, short, status, weekday } from './calendar'
import { volume, weekdays, workdays } from './hours'
import { sameName, validDay, type Classroom, type ClassPeriod, type Year } from './model'

export const periodsOf = (classroom: Classroom) =>
  [...(classroom.periods ?? [])].sort((a, b) => a.start.localeCompare(b.start))
// Une période n’a pas d’horaires : elle suit ceux de la classe.
export const volumeOf = (year: Year, classroom: Classroom, { start, end }: ClassPeriod) =>
  volume(year, classroom, start, end)

function isClassDay(year: Year, classroom: Classroom, date: string) {
  const day = weekdays[weekday(date)]
  return Boolean(day) && workdays(classroom).includes(day!) && status(year, date).kind === 'day'
}
const length = ({ start, end }: { start: string; end: string }) => (Date.parse(end) - Date.parse(start)) / 86400000 + 1
// Des vacances d’au moins sept jours coupent une période. Un pont ne la coupe pas.
const breaks = (year: Year) => (year.holidays ?? []).filter((holiday) => length(holiday) >= 7)

export type Gap = { start: string; end: string; days: number }
// Jours de classe sans période, par tranche entre deux périodes ou deux vacances.
export function uncovered(year: Year, classroom: Classroom) {
  const gaps: Gap[] = []
  const periods = periodsOf(classroom)
  let open: Gap | undefined
  for (let date = year.start; date <= year.end; date = addDays(date, 1)) {
    const covered = periods.some((p) => p.start <= date && date <= p.end)
    if (covered || breaks(year).some((h) => h.start <= date && date <= h.end)) open = undefined
    else if (isClassDay(year, classroom, date)) {
      if (!open) gaps.push((open = { start: date, end: date, days: 0 }))
      open.end = date
      open.days++
    }
  }
  return gaps
}

export function nextName(classroom: Classroom) {
  const taken = new Set(periodsOf(classroom).map((p) => sameName(p.name)))
  let n = 1
  while (taken.has(sameName('Période ' + n))) n++
  return 'Période ' + n
}
const nextId = (classroom: Classroom) => periodsOf(classroom).reduce((n, p) => Math.max(n, p.id + 1), 1)

// Du premier jour non couvert à la veille des vacances ou de la période suivante. Rien si tout est couvert.
export function propose(year: Year, classroom: Classroom): ClassPeriod | undefined {
  const start = uncovered(year, classroom)[0]?.start
  if (!start) return
  const stops = [...breaks(year), ...periodsOf(classroom)]
    .filter((p) => p.start > start)
    .map((p) => addDays(p.start, -1))
  const end = [year.end, ...stops].sort()[0]!
  return { id: nextId(classroom), name: nextName(classroom), start, end }
}

export type PeriodProblem = { field: 'name' | 'start' | 'end'; text: string }
export function periodError(year: Year, classroom: Classroom, period: ClassPeriod): PeriodProblem | undefined {
  const { id, name, start, end } = period
  const fail = (field: PeriodProblem['field'], text: string) => ({ field, text })
  const others = periodsOf(classroom).filter((p) => p.id !== id)
  if (!name.trim()) return fail('name', 'Indique un nom de période.')
  if (others.some((p) => sameName(p.name) === sameName(name)))
    return fail('name', 'Ce nom existe déjà dans cette classe. Choisis un autre nom.')
  if (!validDay(start)) return fail('start', 'Indique le premier jour.')
  if (!validDay(end)) return fail('end', 'Indique le dernier jour.')
  if (end < start) return fail('end', 'Le dernier jour est avant le premier.')
  const bounds = 'Choisis des dates entre le ' + short(year.start) + ' et le ' + short(year.end) + '.'
  if (start < year.start || start > year.end) return fail('start', bounds)
  if (end > year.end) return fail('end', bounds)
  const other = others.find((p) => p.start <= end && start <= p.end)
  if (other)
    return fail(
      other.start <= start ? 'start' : 'end',
      'Ces dates chevauchent ' + other.name + ', du ' + short(other.start) + ' au ' + short(other.end) + '.',
    )
  if (!volumeOf(year, classroom, period).days)
    return fail('start', 'Aucun jour de classe entre ces dates. Choisis d’autres dates.')
}

// Ajoute la période, ou remplace celle de même numéro.
export function putPeriod(classroom: Classroom, draft: ClassPeriod): Classroom {
  const saved = { ...draft, name: draft.name.trim() }
  const periods = classroom.periods ?? []
  return {
    ...classroom,
    periods: periods.some((p) => p.id === saved.id)
      ? periods.map((p) => (p.id === saved.id ? saved : p))
      : [...periods, saved],
  }
}
export const removePeriod = (classroom: Classroom, id: number): Classroom => ({
  ...classroom,
  periods: (classroom.periods ?? []).filter((p) => p.id !== id),
})
// La période du jour, sinon la prochaine, sinon la dernière.
export function shown(periods: ClassPeriod[], today: string) {
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start))
  return sorted.find((p) => today <= p.end) ?? sorted.at(-1)
}
