import { assert, expect, test } from 'vitest'
import type { Settings } from './model'
import type { SettingsRow, SettingsTable } from './store'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./store')>('./store.ts', { eager: true })

// Base fictive : une ligne par compte, comme la table `subject_settings`.
function database() {
  const rows = new Map<string, SettingsRow>()
  let down: 'before' | 'after' | undefined
  function write<T>(action: () => T) {
    if (down === 'before') throw Error('Réseau coupé')
    const result = action()
    if (down === 'after') throw Error('Réponse perdue')
    return result
  }
  const table: SettingsTable = {
    get: async (owner) => structuredClone(rows.get(owner)),
    insert: async (owner, data) => write(() => {
      if (rows.has(owner)) return false
      rows.set(owner, { version: 1, format: 1, data: structuredClone(data) })
      return true
    }),
    update: async (owner, version, data) => write(() => {
      if (rows.get(owner)?.version !== version) return
      const next = { version: version + 1, format: 1, data: structuredClone(data) }
      rows.set(owner, next)
      return structuredClone(next)
    }),
  }
  return { rows, table, cut: (when?: 'before' | 'after') => void (down = when) }
}
function open(table: SettingsTable, owner = 'A') {
  const create = modules['./store.ts']?.subjectStore
  assert.isDefined(create)
  return create(table, owner)
}
const garden = (name = 'Jardin'): Settings => ({
  custom: [{ id: 'perso-1', name, color: 'vert', archived: false }],
  official: { eps: { color: 'brun', abbreviation: 'EPS' } },
})

test('C8 · un compte sans ligne démarre sans matière personnelle, sans rien écrire', async () => {
  const { table, rows } = database()
  expect(await open(table).load()).toEqual({ data: { custom: [], official: {} } })
  expect(rows.size).toBe(0)
})

test('C2 et C12 · retrouver ses matières à la réouverture, et seulement les siennes', async () => {
  const { table } = database()
  await open(table).save({ data: garden() })
  expect(await open(table).load()).toEqual({ data: garden(), version: 1 })
  expect((await open(table, 'B').load()).data.custom).toEqual([])
})

test('D20 · relire le format 1 écrit par la première version', async () => {
  const { table, rows } = database()
  rows.set('A', {
    version: 4, format: 1,
    data: {
      custom: [{ id: 'perso-1', name: 'Jardin', color: 'vert', archived: true, abbreviation: 'Jard.' }],
      official: { francais: { color: 'bleu' } },
    },
  })
  const { data, version } = await open(table).load()
  expect(version).toBe(4)
  expect(data.custom[0]?.abbreviation).toBe('Jard.')
  expect(data.official.francais).toEqual({ color: 'bleu' })
})

test('C13 · signaler une ligne illisible et la laisser intacte', async () => {
  for (const row of [{ version: 1, format: 2, data: garden() }, { version: 1, format: 1, data: { custom: 'x' } }]) {
    const { table, rows } = database()
    rows.set('A', structuredClone(row))
    await expect(open(table).load()).rejects.toMatchObject({ name: 'InvalidData' })
    expect(rows.get('A')).toEqual(row)
  }
})

test.each(['premier', 'suivant'])('C9 · réessayer le %s enregistrement après une coupure, sans doublon', async (step) => {
  for (const when of ['before', 'after'] as const) {
    const { table, rows, cut } = database()
    const store = open(table)
    const saved = step === 'premier' ? { data: garden() } : { ...await store.save({ data: garden('Verger') }), data: garden() }
    cut(when)
    await expect(store.save(saved)).rejects.toThrow()
    cut()
    const done = await store.save(saved)
    expect(done.data).toEqual(garden())
    expect(rows.get('A')?.data).toEqual(garden())
    expect(done.version).toBe(rows.get('A')?.version)
    expect(done.version).toBe(step === 'premier' ? 1 : 2)
  }
})

test('C9 · ne jamais écraser des matières modifiées ailleurs', async () => {
  const { table, rows } = database()
  const first = open(table)
  const second = open(table)
  const stale = await first.load()
  await second.save({ data: garden('Potager') })
  await expect(first.save({ ...stale, data: garden() })).rejects.toMatchObject({ name: 'SaveConflict' })
  const old = await first.load()
  await second.save({ ...old, data: garden('Verger') })
  await expect(first.save({ ...old, data: garden() })).rejects.toMatchObject({ name: 'SaveConflict' })
  expect(rows.get('A')?.data).toEqual(garden('Verger'))
})
