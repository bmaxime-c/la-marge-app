import { validHours } from './hours'

type Period = { start: string; end: string }
// Jours sans classe, bornes incluses.
export type Holiday = Period & { name: string }
export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'
// Heures locales HH:MM. Le début est inclus, la fin exclue.
export type Slot = { start: string; end: string }
export type DayHours = Slot & { recesses: Slot[]; lunch?: Slot }
export type Classroom = {
  id: number
  name: string
  archived: boolean
  // Contenu lié à la classe. L’éditeur de grille n’existe pas encore.
  grid: unknown[]
  // Horaires habituels, propres à la classe. Un jour absent reste à renseigner.
  hours?: Partial<Record<Weekday, DayHours>>
}
export type Year = Period & {
  id: number
  name: string
  academy: string
  archived: boolean
  classes: Classroom[]
  activeClass?: number
  periods: Period[]
  // Calendrier commun à toutes les classes de l’année. Quatre jours par semaine par défaut.
  holidays?: Holiday[]
  wednesday?: boolean
  exceptions?: { date: string; open: boolean }[]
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
  if (y.holidays?.some(beyond) || y.exceptions?.some(({ date }) => beyond({ start: date, end: date })))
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
const upgradeClass = (c: unknown, i: number) =>
  typeof c === 'string' ? { id: i + 1, name: c, archived: false, grid: [] } : (c as Classroom)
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
const validExceptions = (list: Year['exceptions']) =>
  list === undefined ||
  (Array.isArray(list) &&
    new Set(list.map((e) => e?.date)).size === list.length &&
    list.every((e) => validDay(e?.date) && typeof e.open === 'boolean'))
const validHolidays = (list: Year['holidays']) =>
  list === undefined ||
  (Array.isArray(list) && list.every((h) => h && typeof h.name === 'string' && h.name.trim() && validPeriod(h)))
export function decode(raw: string, owner: string): Year[] {
  const data = JSON.parse(raw)
  const years: Year[] = Array.isArray(data.years)
    ? data.years.map((y: Year) =>
        Array.isArray(y?.classes) ? { ...y, classes: y.classes.map(upgradeClass) } : y,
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
        validExceptions(y.exceptions),
    )
  )
    throw Error('Brouillon incompatible')
  return years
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
