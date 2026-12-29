import type { Classroom, DayHours, Slot, Weekday } from './model'

export const labels: Record<Weekday, string> = {
  monday: 'lundi', tuesday: 'mardi', wednesday: 'mercredi matin', thursday: 'jeudi', friday: 'vendredi',
}
const weekdays = Object.keys(labels) as Weekday[]
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
export const list = (days: Weekday[]) => new Intl.ListFormat('fr').format(days.map((day) => labels[day]))

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
// Espaces insécables, pour ne pas couper une heure en fin de ligne.
const clock = (time: string) =>
  Number(time.slice(0, 2)) + '\u00a0h' + (time.endsWith(':00') ? '' : '\u00a0' + time.slice(3))
export const range = ({ start, end }: Slot) => 'de ' + clock(start) + ' à ' + clock(end)
export function duration(total: number) {
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (!hours) return rest + '\u00a0min'
  return hours + '\u00a0h' + (rest ? '\u00a0' + String(rest).padStart(2, '0') : '')
}

const length = ({ start, end }: Slot) => minutes(end) - minutes(start)
const pauses = ({ recesses, lunch }: DayHours) => (lunch ? [...recesses, lunch] : recesses)
export const available = (day: DayHours) => pauses(day).reduce((left, pause) => left - length(pause), length(day))

// Un mercredi non travaillé garde ses horaires sans compter dans la semaine.
export const workdays = ({ wednesday }: Classroom) => weekdays.filter((day) => day !== 'wednesday' || wednesday)
export function weekHours(classroom: Classroom) {
  const days = workdays(classroom)
  return {
    minutes: days.reduce((sum, day) => {
      const hours = classroom.hours?.[day]
      return hours ? sum + available(hours) : sum
    }, 0),
    missing: days.filter((day) => !classroom.hours?.[day]),
  }
}

// Les journées complètes ont le même format. Le mercredi matin se saisit à part.
export const targets = (classroom: Classroom, from: Weekday) =>
  from === 'wednesday' ? [] : workdays(classroom).filter((day) => day !== from && day !== 'wednesday')
export function setHours(classroom: Classroom, days: Weekday[], hours: DayHours): Classroom {
  const sorted = { ...hours, recesses: [...hours.recesses].sort((a, b) => a.start.localeCompare(b.start)) }
  return { ...classroom, hours: { ...classroom.hours, ...Object.fromEntries(days.map((day) => [day, sorted])) } }
}

// Champ à corriger : la journée, le déjeuner ou la position d’une récréation.
export type Problem = { field: 'day' | 'lunch' | number; text: string }
export function dayError(day: Weekday, hours: DayHours): Problem | undefined {
  const fail = (field: Problem['field'], text: string) => ({ field, text: capital(labels[day]) + ' · ' + text })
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
export const validHours = (hours: unknown) =>
  hours === undefined ||
  (typeof hours === 'object' &&
    hours !== null &&
    !Array.isArray(hours) &&
    Object.entries(hours as Record<string, DayHours>).every(
      ([day, value]) =>
        weekdays.includes(day as Weekday) &&
        validSlot(value) &&
        Array.isArray(value.recesses) &&
        value.recesses.every(validSlot) &&
        (value.lunch === undefined || validSlot(value.lunch)) &&
        !dayError(day as Weekday, value),
    ))
