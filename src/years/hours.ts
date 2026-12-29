import { addDays, status, weekday } from './calendar'
import type { Classroom, ClassSchedule, DayHours, Slot, Weekday, Year } from './model'

export const labels: Record<Weekday, string> = {
  monday: 'lundi', tuesday: 'mardi', wednesday: 'mercredi', thursday: 'jeudi', friday: 'vendredi',
  saturday: 'samedi',
}
export const weekdays = Object.keys(labels) as Weekday[]
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
export const join = (parts: string[]) => new Intl.ListFormat('fr').format(parts)
export const list = (days: Weekday[]) => join(days.map((day) => labels[day]))

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
// Espaces insécables, pour ne pas couper une heure en fin de ligne.
const clock = (time: string) =>
  Number(time.slice(0, 2)) + '\u00a0h' + (time.endsWith(':00') ? '' : '\u00a0' + time.slice(3))
export const range = ({ start, end }: Slot) => 'de ' + clock(start) + ' à ' + clock(end)
const length = ({ start, end }: Slot) => minutes(end) - minutes(start)
const pauses = ({ recesses, lunch }: DayHours) => (lunch ? [...recesses, lunch] : recesses)
export const available = (day: DayHours) => pauses(day).reduce((left, pause) => left - length(pause), length(day))

const describe = (day: DayHours) => [day, ...pauses(day)].map(range).join() + Boolean(day.lunch)

const usual: Weekday[] = ['monday', 'tuesday', 'thursday', 'friday']
const schedule = ({ hours }: Classroom): ClassSchedule => hours ?? { days: usual }
export const workdays = (classroom: Classroom) => schedule(classroom).days
// Horaires d’un jour travaillé : les siens s’il est personnalisé, sinon ceux de la semaine.
export function dayHours(classroom: Classroom, day: Weekday) {
  const { days, week, custom } = schedule(classroom)
  return days.includes(day) ? (custom?.[day] ?? week) : undefined
}
const minutesOf = (hours?: DayHours) => (hours ? available(hours) : 0)
export const weekMinutes = (classroom: Classroom) =>
  workdays(classroom).reduce((sum, day) => sum + minutesOf(dayHours(classroom, day)), 0)
// Croise le calendrier de l’année et les horaires de la classe, bornes incluses.
export function volume(year: Year, classroom: Classroom, from = year.start, to = year.end) {
  const total = { days: 0, minutes: 0 }
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = weekdays[weekday(date)]
    const hours = day && status(year, date).kind === 'day' && dayHours(classroom, day)
    if (!hours) continue
    total.days++
    total.minutes += available(hours)
  }
  return total
}

const sorted = (hours: DayHours) => ({
  ...hours,
  recesses: [...hours.recesses].sort((a, b) => a.start.localeCompare(b.start)),
})
const change = (classroom: Classroom, next: Partial<ClassSchedule>): Classroom => ({
  ...classroom,
  hours: { ...schedule(classroom), ...next },
})
export const setWeek = (classroom: Classroom, hours: DayHours) => change(classroom, { week: sorted(hours) })
// Sans horaires, le jour reprend ceux de la semaine.
export function setDay(classroom: Classroom, day: Weekday, hours?: DayHours): Classroom {
  const { custom, ...rest } = schedule(classroom)
  const { [day]: _, ...others } = custom ?? {}
  const next = hours ? { ...others, [day]: sorted(hours) } : others
  return { ...classroom, hours: Object.keys(next).length ? { ...rest, custom: next } : rest }
}
export function toggleWorkday(classroom: Classroom, day: Weekday) {
  const days = workdays(classroom)
  return change(classroom, { days: weekdays.filter((d) => (d === day ? !days.includes(d) : days.includes(d))) })
}

// Champ à corriger : la journée, le déjeuner ou la position d’une récréation.
export type Problem = { field: 'day' | 'lunch' | number; text: string }
// `name` désigne l’horaire en cause, comme « semaine » ou « mercredi ».
export function dayError(name: string, hours: DayHours): Problem | undefined {
  const fail = (field: Problem['field'], text: string) => ({ field, text: capital(name) + ' · ' + text })
  if (!hours.start || !hours.end) return fail('day', 'indique l’heure de début et l’heure de fin.')
  if (length(hours) <= 0)
    return fail('day', 'la fin à ' + clock(hours.end) + ' doit être après le début à ' + clock(hours.start) + '.')
  const all = pauses(hours).map((slot, i) => {
    const lunch = i === hours.recesses.length
    return { slot, field: lunch ? ('lunch' as const) : i, name: lunch ? 'la pause méridienne' : 'la récréation' }
  })
  for (const { slot, field, name } of all) {
    if (!slot.start || !slot.end) return fail(field, 'indique le début et la fin de ' + name + '.')
    if (length(slot) <= 0)
      return fail(field, name + ' ' + range(slot) + ' doit finir après son début.')
    if (slot.start < hours.start || slot.end > hours.end)
      return fail(field, name + ' ' + range(slot) + ' sort de la journée, ' + range(hours) + '.')
  }
  for (const { slot, field, name } of all) {
    const other = all.find((o) => o.slot !== slot && o.slot.start < slot.end && slot.start < o.slot.end)
    if (other)
      return fail(field, name + ' ' + range(slot) + ' chevauche ' + other.name + ' ' + range(other.slot) + '.')
  }
}

const validSlot = (slot: unknown) =>
  [(slot as Slot | null)?.start, (slot as Slot | null)?.end].every(
    (time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
  )
const validDay = (value: DayHours) =>
  validSlot(value) &&
  Array.isArray(value.recesses) &&
  value.recesses.every(validSlot) &&
  (value.lunch === undefined || validSlot(value.lunch)) &&
  !dayError('', value)
const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null && !Array.isArray(value)
type DailyHours = Partial<Record<Weekday, DayHours>>
const isDaily = (value: unknown): value is DailyHours =>
  isObject(value) && Object.entries(value).every(([day, hours]) => weekdays.includes(day as Weekday) && validDay(hours))
// Un ancien fichier portait des horaires complets par jour. Les plus fréquents deviennent ceux de la semaine.
// Un jour sans horaires n’est pas coché, pour garder le même total. Un contenu invalide reste tel quel et sera refusé.
export function upgradeHours(value: unknown, wednesday = false): ClassSchedule | undefined {
  if (!isDaily(value)) return value as ClassSchedule | undefined
  const filled = weekdays.filter((day) => value[day])
  if (!filled.length) return
  const days = filled.filter((day) => day !== 'wednesday' || wednesday)
  if (!days.length) return { days: usual, custom: value }
  const same = (a: Weekday, b: Weekday) => describe(value[a]!) === describe(value[b]!)
  const count = (day: Weekday) => days.filter((other) => same(day, other)).length
  const model = days.reduce((best, day) => (count(day) > count(best) ? day : best))
  const custom = Object.fromEntries(filled.filter((day) => !same(day, model)).map((day) => [day, value[day]]))
  return { days, week: value[model], ...(Object.keys(custom).length && { custom }) }
}
export function validHours(value: unknown) {
  if (value === undefined) return true
  if (!isObject(value)) return false
  const { days, week, custom } = value as ClassSchedule
  return (
    Array.isArray(days) &&
    days.length > 0 &&
    new Set(days).size === days.length &&
    days.every((day) => weekdays.includes(day)) &&
    (week === undefined || validDay(week)) &&
    (custom === undefined || isDaily(custom))
  )
}
