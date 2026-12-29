type Period = { start: string; end: string }
export type Year = Period & {
  id: number
  name: string
  academy: string
  archived: boolean
  classes: unknown[]
  periods: Period[]
}
export function current(years: Year[], day: string) {
  const matches = years.filter((y) => !y.archived && y.start <= day && day <= y.end)
  return matches.length === 1 ? matches[0]?.id : undefined
}
type EventRow = {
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
  return messages
}
export const removable = (y: Year) => !y.classes.length && !y.periods.length
function validPeriod(p: Period) {
  return (
    [p.start, p.end].every(
      (d) =>
        typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && new Date(d).toISOString().startsWith(d),
    ) && p.start <= p.end
  )
}
export function decode(raw: string, owner: string): Year[] {
  const data = JSON.parse(raw)
  const years: Year[] = data.years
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
        Array.isArray(y.periods) &&
        y.periods.every(validPeriod),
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
