import type { EventRow, Holiday, Year } from './model'

// Dates civiles AAAA-MM-JJ, calculées en UTC pour ignorer les changements d’heure.
const utc = (day: string) => new Date(day + 'T00:00:00Z')
export function addDays(day: string, count: number) {
  const date = utc(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}
// 0 pour lundi, 6 pour dimanche.
export const weekday = (day: string) => (utc(day).getUTCDay() + 6) % 7
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' })
  return (day: string) => formatter.format(utc(day))
}
export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const mediumDate = format({ day: 'numeric', month: 'short', year: 'numeric' })
export const plainDate = format({ day: 'numeric', month: 'long', year: 'numeric' })
export const monthName = format({ month: 'long', year: 'numeric' })
export const short = (day: string) => day.split('-').reverse().join('/')

export function daysOf(month: string) {
  const days = []
  for (let day = month + '-01'; day.startsWith(month); day = addDays(day, 1)) days.push(day)
  return days
}
export function monthsOf({ start, end }: Year) {
  const months = []
  for (let month = start.slice(0, 7); month <= end.slice(0, 7); month = addDays(month + '-28', 4).slice(0, 7))
    months.push(month)
  return months
}

// Algorithme grégorien de Meeus, Jones et Butcher.
function easter(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1)).toISOString().slice(0, 10)
}
const fixed: Record<string, string> = {
  '01-01': 'Jour de l’an',
  '05-01': 'Fête du Travail',
  '05-08': 'Victoire de 1945',
  '07-14': 'Fête nationale',
  '08-15': 'Assomption',
  '11-01': 'Toussaint',
  '11-11': 'Armistice de 1918',
  '12-25': 'Noël',
}
// Fériés nationaux seulement. Les particularités locales se saisissent en exception.
export function publicHoliday(day: string): string | undefined {
  const sunday = easter(Number(day.slice(0, 4)))
  if (day === addDays(sunday, 1)) return 'Lundi de Pâques'
  if (day === addDays(sunday, 39)) return 'Ascension'
  if (day === addDays(sunday, 50)) return 'Lundi de Pentecôte'
  return fixed[day.slice(5)]
}

export type Status = { kind: 'day' | 'morning' | 'off'; reason: string }
// Une exception prime sur les fériés, les vacances et la semaine habituelle.
export function status(year: Year, day: string): Status {
  if (day < year.start || day > year.end) return { kind: 'off', reason: 'Hors de l’année scolaire' }
  const exception = year.exceptions?.find((e) => e.date === day)
  if (exception)
    return exception.open
      ? { kind: 'day', reason: 'Ouverture exceptionnelle' }
      : { kind: 'off', reason: 'Fermeture exceptionnelle' }
  const closed = publicHoliday(day) ?? year.holidays?.find((h) => h.start <= day && day <= h.end)?.name
  if (closed) return { kind: 'off', reason: closed }
  if (weekday(day) === 2)
    return year.wednesday
      ? { kind: 'morning', reason: 'Mercredi matin' }
      : { kind: 'off', reason: 'Mercredi non travaillé' }
  return weekday(day) > 4 ? { kind: 'off', reason: 'Week-end' } : { kind: 'day', reason: 'Jour de classe' }
}
export function resumption(year: Year, holiday: Holiday) {
  for (let day = addDays(holiday.end, 1); day <= year.end; day = addDays(day, 1))
    if (status(year, day).kind !== 'off') return day
}

// Sans valeur `open`, la date retrouve le calendrier habituel.
export function setException(year: Year, date: string, open?: boolean): Year {
  const others = (year.exceptions ?? []).filter((e) => e.date !== date)
  return {
    ...year,
    exceptions: (open === undefined ? others : [...others, { date, open }]).sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
  }
}

// Un geste change le jour, le même geste le rend au calendrier habituel.
export const toggleDay = (year: Year, day: string) =>
  setException(
    year,
    day,
    year.exceptions?.some((e) => e.date === day) ? undefined : status(year, day).kind === 'off',
  )
export type Look = 'school' | 'morning' | 'holiday' | 'public' | 'closed' | 'open' | 'rest' | 'outside'
// Apparence d’un jour dans le calendrier. Elle suit le même ordre de priorité que `status`.
export function lookOf(year: Year, day: string): Look {
  if (day < year.start || day > year.end) return 'outside'
  const exception = year.exceptions?.find((e) => e.date === day)
  if (exception) return exception.open ? 'open' : 'closed'
  if (publicHoliday(day)) return 'public'
  if (year.holidays?.some((h) => h.start <= day && day <= h.end)) return 'holiday'
  const { kind } = status(year, day)
  return kind === 'day' ? 'school' : kind === 'morning' ? 'morning' : 'rest'
}

// Le ministère donne le jour de reprise. Le dernier jour sans classe est la veille.
export function proposeHolidays(rows: EventRow[], year: number): Holiday[] {
  const found = new Map<string, Holiday>()
  for (const { description, population, start_date, end_date } of rows) {
    if (!start_date || !end_date || /enseignant/i.test(population ?? '')) continue
    if (!/vacances|pont/i.test(description) || /vacances.*[ée]t[ée]/i.test(description)) continue
    const start = start_date.slice(0, 10)
    const back = end_date.slice(0, 10)
    // Un pont d’un seul jour est publié avec deux dates identiques.
    const end = back === start ? start : addDays(back, -1)
    if (start > end || start < year + '-08-01' || end >= year + 1 + '-08-01') continue
    found.set(start + end, { name: description.trim(), start, end })
  }
  return [...found.values()].sort((a, b) => a.start.localeCompare(b.start))
}
export function holidayError(year: Year, { name, start, end }: Holiday) {
  if (!name.trim()) return 'Indique un nom, par exemple Vacances de Noël.'
  if (!start || !end) return 'Indique les deux dates.'
  if (start > end) return 'Le dernier jour est avant le premier.'
  if (start < year.start || end > year.end)
    return 'Choisis des dates entre le ' + short(year.start) + ' et le ' + short(year.end) + '.'
}
// La saisie porte le jour de reprise, comme le ministère. L’année conserve le dernier jour sans classe.
export type Break = { name: string; start: string; back: string }
export const toHoliday = ({ name, start, back }: Break): Holiday => ({
  name: name.trim(),
  start,
  end: back && addDays(back, -1),
})
export const toBreak = (year: Year, h: Holiday): Break => ({
  name: h.name,
  start: h.start,
  back: resumption(year, h) ?? addDays(h.end, 1),
})
export const breakError = (year: Year, b: Break) =>
  b.start && b.back && b.back <= b.start
    ? 'La reprise doit être après le premier jour.'
    : holidayError(year, toHoliday(b))
