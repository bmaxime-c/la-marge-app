import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./table')>('./table.ts', { eager: true })

// Client fictif : chaque appel de la requête est noté, la réponse est fixée par le test.
function client(answer: { data?: unknown; error?: { code?: string; message: string } }) {
  const calls: unknown[][] = []
  const query: object = new Proxy({}, {
    get: (_, name) => name === 'then'
      ? (done: (value: unknown) => unknown) => done({ data: null, error: null, ...answer })
      : (...args: unknown[]) => { calls.push([name, ...args]); return query },
  })
  const create = modules['./table.ts']?.supabaseTable
  assert.isDefined(create)
  return { calls, table: create({ from: (name: string) => { calls.push(['from', name]); return query } } as never) }
}

test('ne lire que les années du compte connecté', async () => {
  const { table, calls } = client({ data: [] })
  await table.all('A')
  expect(calls).toContainEqual(['from', 'school_years'])
  expect(calls).toContainEqual(['eq', 'owner', 'A'])
})

test('lier chaque écriture au compte et à la version lue', async () => {
  const added = client({})
  expect(await added.table.insert({ id: 'k', owner: 'A', number: 1, data: {} })).toBe(true)
  expect(added.calls).toContainEqual(['insert', { id: 'k', owner: 'A', number: 1, data: {} }])
  const changed = client({ data: [] })
  expect(await changed.table.update('A', 'k', 3, { id: 1 })).toBeUndefined()
  expect(changed.calls).toContainEqual(['update', { data: { id: 1 } }])
  for (const [column, value] of [['owner', 'A'], ['id', 'k'], ['version', 3]] as const)
    expect(changed.calls).toContainEqual(['eq', column, value])
  const removed = client({ data: [{ id: 'k' }] })
  expect(await removed.table.remove('A', 'k', 3)).toBe(true)
  expect(removed.calls).toContainEqual(['eq', 'version', 3])
})

test('distinguer une clé déjà prise d’une panne', async () => {
  const taken = client({ error: { code: '23505', message: 'duplicate key' } })
  expect(await taken.table.insert({ id: 'k', owner: 'A', number: 1, data: {} })).toBe(false)
  const down = client({ error: { message: 'Failed to fetch' } })
  for (const action of [
    () => down.table.all('A'), () => down.table.one('A', 'k'), () => down.table.update('A', 'k', 1, {}),
    () => down.table.remove('A', 'k', 1), () => down.table.insert({ id: 'k', owner: 'A', number: 1, data: {} }),
  ]) await expect(action()).rejects.toThrow('Failed to fetch')
})
