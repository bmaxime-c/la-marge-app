import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./table')>('./table.ts', { eager: true })

function client(answer: { data?: unknown; error?: { code?: string; message: string } }) {
  const calls: unknown[][] = []
  const query: object = new Proxy({}, {
    get: (_, name) => name === 'then'
      ? (done: (value: unknown) => unknown) => done({ data: null, error: null, ...answer })
      : (...args: unknown[]) => { calls.push([name, ...args]); return query },
  })
  const create = modules['./table.ts']?.subjectTable
  assert.isDefined(create)
  return { calls, table: create({ from: (name: string) => { calls.push(['from', name]); return query } } as never) }
}

test('C12 · lier chaque lecture et écriture au compte et à la version lue', async () => {
  const read = client({})
  expect(await read.table.get('A')).toBeUndefined()
  expect(read.calls).toContainEqual(['from', 'subject_settings'])
  expect(read.calls).toContainEqual(['eq', 'owner', 'A'])
  const added = client({})
  expect(await added.table.insert('A', { custom: [], official: {} })).toBe(true)
  expect(added.calls).toContainEqual(['insert', { owner: 'A', data: { custom: [], official: {} } }])
  const changed = client({ data: [] })
  expect(await changed.table.update('A', 3, { custom: [], official: {} })).toBeUndefined()
  expect(changed.calls).toContainEqual(['eq', 'owner', 'A'])
  expect(changed.calls).toContainEqual(['eq', 'version', 3])
})

test('distinguer une ligne déjà créée d’une panne', async () => {
  const data = { custom: [], official: {} }
  expect(await client({ error: { code: '23505', message: 'duplicate' } }).table.insert('A', data)).toBe(false)
  const down = client({ error: { message: 'Failed to fetch' } }).table
  for (const action of [() => down.get('A'), () => down.insert('A', data), () => down.update('A', 1, data)])
    await expect(action()).rejects.toThrow('Failed to fetch')
})
