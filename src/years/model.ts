import { validHours } from './hours'

type Period = { start: string; end: string }
// Jours sans classe, bornes incluses.
export type Holiday = Period & { name: string }
export type PublicHoliday = { date: string; name: string }
export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday'
// Heures locales HH:MM. Le début est inclus, la fin exclue.
export type Slot = { start: string; end: string }
export type DayHours = Slot & { recesses: Slot[]; lunch?: Slot }
// Jours travaillés, horaires communs à ces jours et jours personnalisés.
// Un jour décoché garde ses horaires personnalisés.
export type ClassSchedule = { days: Weekday[]; week?: DayHours; custom?: Partial<Record<Weekday, DayHours>> }
export type Classroom = {
  id: number
  name: string
  archived: boolean
  // Contenu lié à la classe. L’éditeur de grille n’existe pas encore.
  grid: unknown[]
  // Horaires habituels, propres à la classe.
  hours?: ClassSchedule
  // Périodes d’emploi du temps. Elles suivent les horaires de la classe.
  periods?: ClassPeriod[]
}
export type ClassPeriod = Period & { id: number; name: string }
export type Year = Period & {
  // Clé et version de la ligne en base. Une année sans version n’est pas encore enregistrée.
  key?: string
  version?: number
  id: number
  name: string
  academy: string
  archived: boolean
  classes: Classroom[]
  activeClass?: number
  // Ancienne liste commune à l’année, jamais remplie par un écran. Conservée telle quelle.
  periods: Period[]
  // Jours non travaillés, communs à toutes les classes de l’année.
  holidays?: Holiday[]
  // Sans cette liste, les fériés nationaux s’appliquent.
  publicHolidays?: PublicHoliday[]
  // Vrai si ces dates différaient de celles du ministère à la création.
  custom?: boolean
}
export function current(years: Year[], day: string) {
  const matches = years.filter((y) => !y.archived && y.start <= day && day <= y.end)
  return matches.length === 1 ? matches[0]?.id : undefined
}
export type EventRow = {
  description: string
  population?: string | null
  start_date?: string | null
  end_date?: string | null
}
export function dates(rows: EventRow[], year: number) {
  const summer = rows.filter((r) => /vacances.*[ée]t[ée]/i.test(r.description))
  const start = summer
    .find((r) => /élèves/i.test(r.population ?? '') && r.end_date?.startsWith(year + '-'))
    ?.end_date?.slice(0, 10)
  const stop = summer
    .find((r) => r.start_date?.startsWith(year + 1 + '-') && !/enseignant/i.test(r.population ?? ''))
    ?.start_date?.slice(0, 10)
  return {
    start: start ?? '',
    end: stop ? new Date(Date.parse(stop) - 86400000).toISOString().slice(0, 10) : '',
  }
}
export const outside = (y: Year) => y.periods.filter((p) => p.start < y.start || p.end > y.end)
export function warnings(years: Year[], y: Year) {
  const others = years.filter((o) => o.id !== y.id)
  const messages = []
  if (others.some((o) => o.name === y.name)) messages.push('Cet intitulé existe déjà.')
  if (others.some((o) => o.start <= y.end && o.end >= y.start))
    messages.push('Les dates chevauchent une autre année.')
  if (outside(y).length) messages.push('Des périodes seront hors limites et resteront inchangées.')
  const beyond = (p: Period) => p.start < y.start || p.end > y.end
  if (y.holidays?.some(beyond) || y.publicHolidays?.some(({ date }) => beyond({ start: date, end: date })))
    messages.push('Des dates du calendrier seront hors de l’année et sans effet.')
  return messages
}
export const removable = (y: Year) => !y.classes.length && !y.periods.length

export const sameName = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('fr')
export const newClass = (y: Year): Classroom => ({
  id: y.classes.reduce((n, c) => Math.max(n, c.id + 1), 1),
  name: '',
  archived: false,
  grid: [],
})
export function classError(y: Year, { id, name }: Classroom) {
  if (!name.trim()) return 'Indique un nom de classe.'
  if (y.classes.some((c) => c.id !== id && !c.archived && sameName(c.name) === sameName(name)))
    return 'Ce nom existe déjà dans cette année. Choisis un autre nom.'
}
// Ajoute et active une nouvelle classe, ou remplace celle de même numéro sans changer la sélection.
export function putClass(y: Year, draft: Classroom): Year {
  const saved = { ...draft, name: draft.name.trim() }
  return y.classes.some((c) => c.id === saved.id)
    ? { ...y, classes: y.classes.map((c) => (c.id === saved.id ? saved : c)) }
    : { ...y, classes: [...y.classes, saved], activeClass: saved.id }
}
export const removableClass = (c: Classroom) => !c.grid.length && !c.periods?.length
// Supprime une classe sans grille ni période, horaires compris. Sinon, elle est toujours archivée.
export function retireClass(y: Year, id: number): Year {
  return {
    ...y,
    classes: y.classes.flatMap((c) =>
      c.id !== id ? c : removableClass(c) ? [] : { ...c, archived: true },
    ),
    activeClass: y.activeClass === id ? undefined : y.activeClass,
  }
}
const validClassPeriods = (list: Classroom['periods']) =>
  list === undefined ||
  (Array.isArray(list) &&
    new Set(list.map((p) => p?.id)).size === list.length &&
    list.every((p) => Number.isSafeInteger(p?.id) && p.id > 0 && typeof p.name === 'string' && p.name.trim() && validPeriod(p)))
function validClasses({ classes, activeClass }: Year) {
  return (
    new Set(classes.map((c) => c?.id)).size === classes.length &&
    classes.every(
      (c) =>
        Number.isSafeInteger(c?.id) &&
        c.id > 0 &&
        typeof c.name === 'string' &&
        c.name.trim() &&
        typeof c.archived === 'boolean' &&
        Array.isArray(c.grid) &&
        validHours(c.hours) &&
        validClassPeriods(c.periods),
    ) &&
    (activeClass === undefined || classes.some((c) => c.id === activeClass && !c.archived))
  )
}
export function validDay(d: unknown) {
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d)) return false
  const date = new Date(d)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(d)
}
const validPeriod = (p: Period) => validDay(p?.start) && validDay(p?.end) && p.start <= p.end
const validHolidays = (list: Year['holidays']) =>
  list === undefined ||
  (Array.isArray(list) && list.every((h) => h && typeof h.name === 'string' && h.name.trim() && validPeriod(h)))
const validPublicHolidays = (list: Year['publicHolidays']) =>
  list === undefined ||
  (Array.isArray(list) &&
    new Set(list.map((h) => h?.date)).size === list.length &&
    list.every((h) => validDay(h?.date) && typeof h.name === 'string' && h.name.trim()))
// Contrôle une année relue. Une donnée invalide n’est ni affichée ni réécrite.
export function isYear(value: unknown): value is Year {
  const y = value as Year
  return Boolean(
    y &&
      Number.isSafeInteger(y.id) &&
      y.id > 0 &&
      typeof y.name === 'string' &&
      y.name.trim() &&
      typeof y.academy === 'string' &&
      typeof y.archived === 'boolean' &&
      (y.custom === undefined || typeof y.custom === 'boolean') &&
      validPeriod(y) &&
      Array.isArray(y.classes) &&
      validClasses(y) &&
      Array.isArray(y.periods) &&
      y.periods.every(validPeriod) &&
      validHolidays(y.holidays) &&
      validPublicHolidays(y.publicHolidays),
  )
}
