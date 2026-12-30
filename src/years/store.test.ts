import { assert, expect, test } from 'vitest'
import type { Year } from './model'
import type { Row, Table } from './store'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./store')>('./store.ts', { eager: true })

// Base fictive en mémoire, avec les mêmes contraintes que la table `school_years`.
function database() {
  const rows: (Row & { owner: string })[] = []
  let down: 'before' | 'after' | undefined
  // `before` coupe avant d’écrire, `after` perd la réponse d’une écriture réussie.
  function write<T>(action: () => T) {
    if (down === 'before') throw Error('Réseau coupé')
    const result = action()
    if (down === 'after') throw Error('Réponse perdue')
    return result
  }
  const find = (owner: string, id: string) => rows.find((r) => r.owner === owner && r.id === id)
  // La base réordonne les clés des objets JSON.
  const stored = (data: unknown): unknown =>
    JSON.parse(JSON.stringify(data), (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => b.localeCompare(a)))
        : value,
    )
  const table: Table = {
    all: async (owner) => structuredClone(rows.filter((r) => r.owner === owner)),
    one: async (owner, id) => structuredClone(find(owner, id)),
    insert: async (row) =>
      write(() => {
        if (rows.some((r) => r.id === row.id || (r.owner === row.owner && r.number === row.number))) return false
        rows.push({ ...row, data: stored(row.data), version: 1, format: 1 })
        return true
      }),
    update: async (owner, id, version, data) =>
      write(() => {
        const row = find(owner, id)
        if (!row || row.version !== version) return
        Object.assign(row, { data: stored(data), version: version + 1 })
        return structuredClone(row)
      }),
    remove: async (owner, id, version) =>
      write(() => {
        const at = rows.findIndex((r) => r.owner === owner && r.id === id && r.version === version)
        if (at < 0) return false
        rows.splice(at, 1)
        return true
      }),
  }
  return { rows, table, cut: (when?: 'before' | 'after') => void (down = when) }
}
function open(table: Table, owner = 'A') {
  const create = modules['./store.ts']?.yearStore
  assert.isDefined(create)
  return create(table, owner)
}

const year = (change: Partial<Year> = {}): Year => ({
  key: 'cle-1', id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02',
  archived: false, classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }], activeClass: 1, periods: [],
  publicHolidays: [{ date: '2026-11-11', name: 'Armistice' }], ...change,
})

test('créer une année puis la relire à l’identique, sans rien écrire avant', async () => {
  const { table, rows } = database()
  expect(await open(table).load()).toEqual([])
  expect(rows).toEqual([])
  const saved = await open(table).save(year())
  expect(saved).toEqual({ ...year(), version: 1 })
  expect(await open(table).load()).toEqual([saved])
  expect(rows[0]!.data).not.toHaveProperty('key')
  expect(rows[0]!.data).not.toHaveProperty('version')
})

test('modifier puis supprimer une année', async () => {
  const { table, rows } = database()
  const store = open(table)
  const saved = await store.save(year())
  const archived = await store.save({ ...saved, archived: true })
  expect(archived.version).toBe(2)
  expect(await store.load()).toEqual([archived])
  await store.remove(archived)
  expect(rows).toEqual([])
})

test('réessayer après une coupure sans créer de doublon, que l’écriture soit passée ou non', async () => {
  for (const when of ['before', 'after'] as const) {
    const { table, rows, cut } = database()
    const store = open(table)
    cut(when)
    await expect(store.save(year())).rejects.toThrow()
    cut()
    const saved = await store.save(year())
    expect(rows, when).toHaveLength(1)

    cut(when)
    const renamed = { ...saved, name: 'Renommée' }
    await expect(store.save(renamed)).rejects.toThrow()
    cut()
    expect((await store.save(renamed)).version, when).toBe(2)
    expect(await store.load(), when).toMatchObject([{ name: 'Renommée' }])

    cut(when)
    await expect(store.remove({ ...renamed, version: 2 })).rejects.toThrow()
    cut()
    await store.remove({ ...renamed, version: 2 })
    expect(rows, when).toEqual([])
  }
})

test('refuser d’écraser ou de supprimer une année changée ailleurs', async () => {
  const { table } = database()
  const first = open(table)
  const saved = await first.save(year())
  const other = await open(table).save({ ...saved, name: 'Autre onglet' })
  for (const action of [() => first.save({ ...saved, name: 'Premier' }), () => first.remove(saved)])
    await expect(action()).rejects.toMatchObject({ name: 'SaveConflict' })
  expect(await first.load()).toEqual([other])
  await first.remove(other)
  await expect(first.save({ ...other, name: 'Revenante' })).rejects.toMatchObject({ name: 'SaveConflict' })
  expect(await first.load()).toEqual([])
})

test('conserver les deux années créées dans deux onglets avec le même numéro', async () => {
  const { table } = database()
  await open(table).save(year())
  const second = await open(table).save(year({ key: 'cle-2', name: '2027-2028' }))
  expect(second.id).toBe(2)
  expect((await open(table).load()).map((y) => [y.id, y.name])).toEqual([[1, '2026-2027'], [2, '2027-2028']])
})

test('ne montrer à un compte que ses années', async () => {
  const { table } = database()
  await open(table, 'A').save(year())
  expect(await open(table, 'B').load()).toEqual([])
})

test('rouvrir tous les formats déjà écrits dans la base, y compris par un aperçu', async () => {
  // Ajouter ici chaque nouveau format, sans retirer les précédents.
  const formats = {
    '1 · première version': {
      id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
      custom: true, activeClass: 1, periods: [],
      holidays: [{ name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' }],
      publicHolidays: [{ date: '2026-11-11', name: 'Armistice' }],
      classes: [{
        id: 1, name: 'CP A', archived: false, grid: [],
        hours: {
          days: ['monday', 'wednesday'],
          week: { start: '08:30', end: '16:30', recesses: [], lunch: { start: '11:30', end: '13:30' } },
          custom: { wednesday: { start: '08:30', end: '11:30', recesses: [] } },
        },
      }],
    },
    // LM-067 · périodes portées par la classe, et ancienne liste de l’année conservée.
    '1 · périodes de classe': {
      id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
      activeClass: 1, periods: [{ start: '2026-09-01', end: '2026-10-16' }],
      classes: [{
        id: 1, name: 'CP A', archived: false, grid: [],
        periods: [{ id: 1, name: 'Période 1', start: '2026-09-01', end: '2026-10-16' }],
      }],
    },
  }
  for (const [name, data] of Object.entries(formats)) {
    const { table, rows } = database()
    rows.push({ id: 'cle-1', owner: 'A', number: 1, version: 3, format: 1, data })
    expect(await open(table).load(), name).toEqual([{ ...data, key: 'cle-1', version: 3 }])
  }
})

test('signaler une donnée invalide au lieu de l’afficher vide ou de la remplacer', async () => {
  const valid = { id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02',
    archived: false, classes: [], periods: [] }
  const broken = [
    null, [], {}, { ...valid, id: 2 }, { ...valid, start: '2028-01-01' }, { ...valid, classes: ['CE1'] },
    { ...valid, activeClass: 4 }, { ...valid, publicHolidays: [{ date: '2026-13-01', name: 'x' }] },
  ]
  for (const data of broken) {
    const { table, rows } = database()
    rows.push({ id: 'cle-1', owner: 'A', number: 1, version: 1, format: 1, data })
    const before = structuredClone(rows)
    await expect(open(table).load(), JSON.stringify(data)).rejects.toMatchObject({ name: 'InvalidData' })
    expect(rows).toEqual(before)
  }
  const { table, rows } = database()
  rows.push({ id: 'cle-1', owner: 'A', number: 1, version: 1, format: 2, data: valid })
  await expect(open(table).load()).rejects.toMatchObject({ name: 'InvalidData' })
})
