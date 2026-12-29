import { assert, expect, test, vi } from 'vitest'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./folder')>('./folder.ts', { eager: true })
function module() {
  const found = modules['./folder.ts']
  assert.isDefined(found)
  return found
}

const year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02',
  archived: false, classes: [], periods: [],
}
const absent = () => new DOMException('Absent', 'NotFoundError')
function folder({ content, gone = false, answer = 'granted', already = 'prompt' }: {
  content?: string; gone?: boolean; answer?: string; already?: string
}) {
  const requestPermission = vi.fn(async () => answer)
  const getFileHandle = vi.fn(async () => {
    if (gone || content === undefined) throw absent()
    return { getFile: async () => new Blob([content]) }
  })
  const handle = {
    name: 'Cahier', requestPermission, getFileHandle, queryPermission: async () => already,
    keys: async function* () {
      if (gone) throw absent()
      yield 'autre.txt'
    },
  }
  return { handle: handle as unknown as FileSystemDirectoryHandle, requestPermission, getFileHandle }
}
const file = (owner: string) => JSON.stringify({ version: 1, owner, years: [year] })

test('rouvrir le dossier mémorisé après l’accord du navigateur', async () => {
  const { reopen } = module()
  const { handle, requestPermission } = folder({ content: file('A') })
  await expect(reopen(handle, 'A')).resolves.toEqual({ years: [year] })
  expect(requestPermission).toHaveBeenCalledWith({ mode: 'readwrite' })
})
test('expliquer un accès refusé sans lire le dossier', async () => {
  const { reopen } = module()
  const { handle, getFileHandle } = folder({ content: file('A'), answer: 'denied' })
  const result = await reopen(handle, 'A')
  expect(result.years).toBeUndefined()
  expect(result.problem).toContain('Accès refusé')
  expect(getFileHandle).not.toHaveBeenCalled()
})
test('distinguer une clé absente d’un dossier encore vide', async () => {
  const { reopen } = module()
  const missing = await reopen(folder({ gone: true }).handle, 'A')
  expect(missing.years).toBeUndefined()
  expect(missing.problem).toContain('clé USB')
  await expect(reopen(folder({}).handle, 'A')).resolves.toEqual({ years: [] })
})
test('refuser le cahier d’un autre compte ou un fichier illisible', async () => {
  const { reopen } = module()
  for (const content of [file('B'), 'illisible']) {
    const result = await reopen(folder({ content }).handle, 'A')
    expect(result.years).toBeUndefined()
    expect(result.problem).toContain('autre compte')
  }
})
test('rouvrir sans rien demander un dossier déjà autorisé', async () => {
  const { reopen } = module()
  const { handle, requestPermission } = folder({ content: file('A'), already: 'granted' })
  await expect(reopen(handle, 'A', false)).resolves.toEqual({ years: [year] })
  expect(requestPermission).not.toHaveBeenCalled()
})
test('attendre un clic quand le navigateur l’exige pour autoriser le dossier', async () => {
  const { reopen } = module()
  const { handle, requestPermission } = folder({ content: file('A') })
  const result = await reopen(handle, 'A', false)
  expect(result.years).toBeUndefined()
  expect(result.problem).toContain('Clique sur « Rouvrir')
  expect(requestPermission).not.toHaveBeenCalled()
})
test('détecter un dossier devenu inaccessible', async () => {
  const { reachable } = module()
  assert.isDefined(reachable)
  await expect(reachable(folder({}).handle)).resolves.toBe(true)
  await expect(reachable(folder({ gone: true }).handle)).resolves.toBe(false)
})
