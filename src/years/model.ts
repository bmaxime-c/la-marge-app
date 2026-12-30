import { nationalHolidays } from './calendar'
import { upgradeHours, validHours } from './hours'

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
}
export type Year = Period & {
  id: number
  name: string
  academy: string
  archived: boolean
  classes: Classroom[]
  activeClass?: number
  periods: Period[]
  // Jours non travaillés, communs à toutes les classes de l’année.
  holidays?: Holiday[]
  // Absente d’un ancien fichier. Les fériés nationaux s’appliquent alors.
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

const sameName = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('fr')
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
export const removableClass = (c: Classroom) => !c.grid.length
// Supprime une classe sans grille, horaires compris. Une classe liée à une grille est toujours archivée.
export function retireClass(y: Year, id: number): Year {
  return {
    ...y,
    classes: y.classes.flatMap((c) =>
      c.id !== id ? c : removableClass(c) ? [] : { ...c, archived: true },
    ),
    activeClass: y.activeClass === id ? undefined : y.activeClass,
  }
}
// Le format initial acceptait des classes réduites à leur nom.
// Le mercredi travaillé se lisait sur l’année, et d’abord sur la classe.
function upgradeClass(c: unknown, i: number, wednesday?: boolean): Classroom {
  if (typeof c === 'string') return { id: i + 1, name: c, archived: false, grid: [] }
  const stored = c as Classroom & { wednesday?: boolean }
  if (stored?.hours === undefined) return stored
  const { hours, ...rest } = stored
  const next = upgradeHours(hours, wednesday ?? stored.wednesday)
  return next === undefined ? rest : { ...stored, hours: next }
}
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
        validHours(c.hours),
    ) &&
    (activeClass === undefined || classes.some((c) => c.id === activeClass && !c.archived))
  )
}
function validDay(d: unknown) {
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d)) return false
  const date = new Date(d)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(d)
}
const validPeriod = (p: Period) => validDay(p.start) && validDay(p.end) && p.start <= p.end
// Un ancien calendrier décrivait le mercredi matin et des dates ouvertes ou fermées par exception.
type LegacyYear = Year & { wednesday?: boolean; exceptions?: { date: string; open: boolean }[] }
const uniqueDates = (list: unknown, valid: (item: never) => unknown) =>
  list === undefined ||
  (Array.isArray(list) &&
    new Set(list.map((e) => e?.date)).size === list.length &&
    list.every((e) => validDay(e?.date) && valid(e as never)))
// Un jour fermé à la main devient un jour férié. Le reste n’a plus d’effet.
function upgradeCalendar(legacy: LegacyYear): Year {
  const { wednesday: _, exceptions = [], ...y } = legacy
  if (!exceptions.length) return y
  const known = y.publicHolidays ?? nationalHolidays(y)
  const closed = exceptions.filter((e) => !e.open && !known.some((h) => h.date === e.date))
  return {
    ...y,
    custom: true,
    publicHolidays: [...known, ...closed.map(({ date }) => ({ date, name: 'Jour fermé' }))].sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
  }
}
const validHolidays = (list: Year['holidays']) =>
  list === undefined ||
  (Array.isArray(list) && list.every((h) => h && typeof h.name === 'string' && h.name.trim() && validPeriod(h)))
export function decode(raw: string, owner: string): Year[] {
  const data = JSON.parse(raw)
  const years: LegacyYear[] = Array.isArray(data.years)
    ? data.years.map((y: LegacyYear) =>
        Array.isArray(y?.classes)
          ? { ...y, classes: y.classes.map((c, i) => upgradeClass(c, i, y.wednesday)) }
          : y,
      )
    : data.years
  if (
    !owner ||
    data.owner !== owner ||
    data.version !== 1 ||
    !Array.isArray(years) ||
    new Set(years.map((y) => y.id)).size !== years.length ||
    !years.every(
      (y) =>
        Number.isSafeInteger(y.id) &&
        y.id > 0 &&
        typeof y.name === 'string' &&
        y.name.trim() &&
        typeof y.academy === 'string' &&
        typeof y.archived === 'boolean' &&
        validPeriod(y) &&
        Array.isArray(y.classes) &&
        validClasses(y) &&
        Array.isArray(y.periods) &&
        y.periods.every(validPeriod) &&
        validHolidays(y.holidays) &&
        [y.wednesday, y.custom].every((v) => v === undefined || typeof v === 'boolean') &&
        uniqueDates(y.publicHolidays, ({ name }: PublicHoliday) => typeof name === 'string' && name.trim()) &&
        uniqueDates(y.exceptions, ({ open }: { open: unknown }) => typeof open === 'boolean'),
    )
  )
    throw Error('Brouillon incompatible')
  return years.map(upgradeCalendar)
}
export const filename = import.meta.env.LM_PREVIEW === 'true' ? 'la-marge-annees-preview.json' : 'la-marge-annees.json'
export async function read(folder: FileSystemDirectoryHandle, owner: string) {
  let handle
  try {
    handle = await folder.getFileHandle(filename)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return []
    throw e
  }
  const raw = await (await handle.getFile()).text()
  return raw === '' ? [] : decode(raw, owner)
}

export class SaveConflict extends Error {
  name = 'SaveConflict'
}
export async function save(
  folder: FileSystemDirectoryHandle,
  owner: string,
  years: Year[],
  previous: Year[] | null,
) {
  const file = await folder.getFileHandle(filename, { create: true })
  const raw = await (await file.getFile()).text()
  if (previous === null) {
    if (raw !== '') throw Error('Fichier déjà présent')
  } else {
    const stored = raw ? decode(raw, owner) : []
    if (JSON.stringify(stored) !== JSON.stringify(previous)) throw new SaveConflict('Fichier modifié')
  }
  const stream = await file.createWritable()
  try {
    await stream.write(JSON.stringify({ version: 1, owner, years }))
  } catch (error) {
    await stream.abort()
    throw error
  }
  await stream.close()
}
