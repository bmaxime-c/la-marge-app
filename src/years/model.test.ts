import { test, expect, vi } from 'vitest'
import { current, dates, warnings, removable, decode, read, save } from './model'
const a = {
  id: 1,
  name: 'Année',
  academy: 'Lyon',
  start: '2026-09-01',
  end: '2027-07-02',
  archived: false,
  classes: [],
  periods: [],
}
const b = { ...a, id: 2 }
test('sélection unique, bornes incluses et archives exclues', () => {
  for (const day of [a.start, a.end]) {
    expect(current([a, { ...b, archived: true }], day)).toBe(1)
    expect(current([a, b], day)).toBeUndefined()
  }
  expect(current([a], '2027-07-03')).toBeUndefined()
  expect(current([], a.start)).toBeUndefined()
})
const summer = {
  description: "Vacances d'Été",
  population: 'Élèves',
  end_date: a.start + 'T08:00:00+02:00',
}
test('rentrée élèves et veille civile, réponse partielle', () => {
  expect(
    dates([summer, { ...summer, population: 'Enseignants', end_date: '2026-08-31' }], 2026),
  ).toEqual({ start: a.start, end: '' })
  expect(
    dates([summer, { description: "Vacances d'Été", start_date: '2027-07-03T00:00:00+02:00' }], 2026),
  ).toEqual({ start: a.start, end: a.end })
})
test('avertir du nom, du recouvrement et des périodes sans les déplacer', () => {
  const periods = [{ start: '2026-08-31', end: a.end }]
  expect(warnings([a, b], { ...a, periods })).toHaveLength(3)
  expect(periods[0]?.start).toBe('2026-08-31')
  expect(warnings([a], a)).toEqual([])
})
test('réserver la suppression aux années vides', () => {
  expect(removable({ ...a, classes: ['CE1'] })).toBe(false)
  expect(removable({ ...a, periods: [{ start: a.start, end: a.end }] })).toBe(false)
  expect(removable(a)).toBe(true)
})
const raw = JSON.stringify({ version: 1, owner: 'A', years: [a, b] })
test('relire les identifiants indépendants et refuser un autre compte ou format', () => {
  expect(decode(raw, 'A')).toEqual([a, b])
  expect(() => decode(raw, 'B')).toThrow()
  expect(() => decode('{}', 'A')).toThrow()
})
test('écriture complète et propagation du refus de fermeture', async () => {
  const stream = { write: vi.fn(), close: vi.fn().mockRejectedValue(Error('refus')) }
  const folder = {
    getFileHandle: async () => ({
      getFile: async () => new Blob([]),
      createWritable: async () => stream,
    }),
  }
  await expect(save(folder as unknown as FileSystemDirectoryHandle, 'A', [a, b], [])).rejects.toThrow(
    'refus',
  )
  expect(JSON.parse(stream.write.mock.calls[0]![0])).toEqual(JSON.parse(raw))
})
test('refuser de remplacer un brouillon modifié entre deux écritures', async () => {
  const file = {
    getFile: async () => new Blob([raw]),
    createWritable: async () => ({ write: vi.fn(), close: vi.fn() }),
  }
  const folder = { getFileHandle: async () => file } as unknown as FileSystemDirectoryHandle
  await expect(save(folder, 'A', [a], [a])).rejects.toThrow('modifié')
})

function directory(initial = '') {
  let content = initial
  const file = {
    getFile: async () => new Blob([content]),
    createWritable: vi.fn(async () => ({
      write: async (value: string) => { content = value },
      close: async () => {},
    })),
  }
  const folder = { getFileHandle: async () => file } as unknown as FileSystemDirectoryHandle
  return { folder, file }
}

test('rouvrir le fichier vide après refus initial puis enregistrer sans doublon', async () => {
  const { folder, file } = directory()
  file.createWritable.mockRejectedValueOnce(Error('refus'))
  await expect(save(folder, 'A', [a], [])).rejects.toThrow('refus')
  await expect(read(folder, 'A')).resolves.toEqual([])
  await save(folder, 'A', [a], [])
  expect(await read(folder, 'A')).toEqual([a])
  await expect(read(directory('garbage').folder, 'A')).rejects.toThrow()
})

test('identifier le conflit et conserver les deux versions dans des dossiers distincts', async () => {
  const source = directory(raw)
  const draft = [{ ...a, name: 'Correction' }]
  await expect(save(source.folder, 'A', draft, [a])).rejects.toMatchObject({ name: 'SaveConflict' })
  const copy = directory()
  await save(copy.folder, 'A', draft, null)
  expect(await read(copy.folder, 'A')).toEqual(draft)
  expect(await read(source.folder, 'A')).toEqual([a, b])
  expect(source.file.createWritable).not.toHaveBeenCalled()
})

test('refuser une copie sur un fichier existant même si sa liste est vide', async () => {
  const target = directory(JSON.stringify({ version: 1, owner: 'A', years: [] }))
  await expect(save(target.folder, 'A', [a], null)).rejects.toThrow('déjà')
  expect(target.file.createWritable).not.toHaveBeenCalled()
})
