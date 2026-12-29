import type { EventRow, Holiday, PublicHoliday, Year } from './model'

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
  // Le français écrit « 1er novembre », ce que le format standard ne fait pas.
  return (day: string) => formatter.format(utc(day)).replace(/\b1 /, '1er ')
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
// Fériés nationaux seulement. L’enseignant ajoute les particularités locales.
export function publicHoliday(day: string): string | undefined {
  const sunday = easter(Number(day.slice(0, 4)))
  if (day === addDays(sunday, 1)) return 'Lundi de Pâques'
  if (day === addDays(sunday, 39)) return 'Ascension'
  if (day === addDays(sunday, 50)) return 'Lundi de Pentecôte'
  return fixed[day.slice(5)]
}

export function nationalHolidays({ start, end }: Pick<Year, 'start' | 'end'>): PublicHoliday[] {
  const found = []
  for (let date = start; date && date <= end; date = addDays(date, 1)) {
    const name = publicHoliday(date)
    if (name) found.push({ date, name })
  }
  return found
}
// Sans liste propre à l’année, les fériés nationaux s’appliquent.
const publicOf = (year: Year, day: string) =>
  year.publicHolidays ? year.publicHolidays.find((h) => h.date === day)?.name : publicHoliday(day)
const holidayOf = (year: Year, day: string) => year.holidays?.find((h) => h.start <= day && day <= h.end)?.name

export type Look = 'work' | 'holiday' | 'public' | 'sunday' | 'outside'
export type Status = { kind: 'day' | 'off'; look: Look; reason: string }
// Du lundi au samedi, tout est travaillé sauf vacances et fériés. Chaque classe choisit ensuite ses jours.
export function status(year: Year, day: string): Status {
  if (day < year.start || day > year.end) return { kind: 'off', look: 'outside', reason: 'Hors de l’année scolaire' }
  const named = publicOf(year, day)
  if (named) return { kind: 'off', look: 'public', reason: named }
  const holiday = holidayOf(year, day)
  if (holiday) return { kind: 'off', look: 'holiday', reason: holiday }
  if (weekday(day) === 6) return { kind: 'off', look: 'sunday', reason: 'Dimanche' }
  return { kind: 'day', look: 'work', reason: 'Jour travaillé' }
}
export function resumption(year: Year, holiday: Holiday) {
  for (let day = addDays(holiday.end, 1); day <= year.end; day = addDays(day, 1))
    if (status(year, day).kind !== 'off') return day
}
// Un glissement prépare des vacances. Il reste dans l’année, évite celles qui existent et contient un jour travaillé.
export function canSelect(year: Year, start: string, end: string) {
  if (start < year.start || end > year.end) return false
  if (year.holidays?.some((h) => h.start <= end && start <= h.end)) return false
  for (let day = start; day <= end; day = addDays(day, 1)) if (status(year, day).kind === 'day') return true
  return false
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
const bounds = (year: Year) => 'entre le ' + short(year.start) + ' et le ' + short(year.end) + '.'
// `others` contient les vacances déjà saisies, sans celles en cours de correction.
export function holidayError(year: Year, { name, start, end }: Holiday, others: Holiday[] = []) {
  if (!name.trim()) return 'Indique un nom, par exemple Vacances de Noël.'
  if (!start || !end) return 'Indique les deux dates.'
  if (start > end) return 'Le dernier jour est avant le premier.'
  if (start < year.start || end > year.end) return 'Choisis des dates ' + bounds(year)
  const other = others.find((h) => h.start <= end && start <= h.end)
  if (other) return 'Ces dates chevauchent ' + other.name + '.'
}
// `stored` est le jour férié en cours de correction.
export function publicError(year: Year, { name, date }: PublicHoliday, stored?: PublicHoliday) {
  if (!name.trim()) return 'Indique un nom, par exemple Vendredi saint.'
  if (!date) return 'Indique la date.'
  if (date === stored?.date) return
  if (date < year.start || date > year.end) return 'Choisis une date ' + bounds(year)
  const { kind, look, reason } = status(year, date)
  if (look === 'sunday') return 'Un dimanche n’est jamais travaillé. Choisis un autre jour.'
  if (kind === 'off') return 'Ce jour est déjà non travaillé : ' + reason + '.'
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
export const breakError = (year: Year, b: Break, others?: Holiday[]) =>
  b.start && b.back && b.back <= b.start
    ? 'La reprise doit être après le premier jour.'
    : holidayError(year, toHoliday(b), others)
