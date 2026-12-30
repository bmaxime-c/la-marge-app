import { assert, test, expect } from 'vitest'
import {
  current, dates, warnings, removable,
  classError, newClass, putClass, retireClass, type Year,
} from './model'
// Le rejeu TDD charge aussi cette suite sur main, avant l’existence de `isYear`.
const model = import.meta.glob<typeof import('./model')>('./model.ts', { eager: true })
function valid(year: unknown) {
  const check = model['./model.ts']?.isYear
  assert.isDefined(check)
  return check(year)
}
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
  expect(removable({ ...a, classes: [{ id: 1, name: 'CE1', archived: true, grid: [] }] })).toBe(false)
  expect(removable({ ...a, periods: [{ start: a.start, end: a.end }] })).toBe(false)
  expect(removable(a)).toBe(true)
})

const cpA = { id: 1, name: 'CP A', archived: false, grid: ['lecture'] }
const cpB = { id: 2, name: 'CP B', archived: false, grid: ['calcul'] }
const school: Year = { ...a, classes: [cpA, cpB], activeClass: 1 }

test('activer la classe créée et numéroter chaque classe', () => {
  expect(putClass).toBeTypeOf('function')
  const first = putClass(a, { ...newClass(a), name: ' CP A ' })
  expect(first.classes).toEqual([{ id: 1, name: 'CP A', archived: false, grid: [] }])
  expect(first.activeClass).toBe(1)
  const second = putClass(first, { ...newClass(first), name: 'CP B' })
  expect(second.classes.map((c) => c.id)).toEqual([1, 2])
  expect(second.activeClass).toBe(2)
})
test('refuser un nom vide ou déjà pris parmi les classes non archivées de l’année', () => {
  expect(classError).toBeTypeOf('function')
  for (const name of ['', '   ']) expect(classError(school, { ...newClass(school), name })).toContain('nom')
  expect(classError(school, { ...newClass(school), name: '  cp a ' })).toContain('existe déjà')
  expect(classError(school, { ...cpB, name: 'cp A' })).toContain('existe déjà')
  expect(classError(school, { ...cpA, name: 'cp a' })).toBeUndefined()
  expect(classError(b, { ...newClass(b), name: 'CP A' })).toBeUndefined()
  const decomposed = { ...a, classes: [{ ...cpA, name: 'École' }] }
  expect(classError(decomposed, { ...cpB, name: 'École'.normalize('NFD') })).toContain('existe déjà')
})
test('renommer ou modifier une classe sans toucher aux autres ni à la sélection', () => {
  expect(putClass).toBeTypeOf('function')
  const renamed = putClass({ ...school, activeClass: 2 }, { ...cpA, name: 'CP Soleil' })
  expect(renamed).toEqual({ ...school, activeClass: 2, classes: [{ ...cpA, name: 'CP Soleil' }, cpB] })
  const changed = putClass(school, { ...cpA, grid: ['écriture'] })
  expect(changed.classes).toEqual([{ ...cpA, grid: ['écriture'] }, cpB])
  expect(cpA.grid).toEqual(['lecture'])
})
test('supprimer une classe vide, archiver une classe liée et demander un nouveau choix', () => {
  expect(retireClass).toBeTypeOf('function')
  const emptied = { ...school, classes: [{ ...cpA, grid: [] }, cpB] }
  expect(retireClass(emptied, 1)).toEqual({ ...a, classes: [cpB], activeClass: undefined })
  expect(retireClass(school, 1).classes).toEqual([{ ...cpA, archived: true }, cpB])
  expect(retireClass(school, 1).activeClass).toBeUndefined()
  expect(retireClass(school, 2).activeClass).toBe(1)
})
test('libérer le nom archivé puis imposer un autre nom à la restauration', () => {
  expect(retireClass).toBeTypeOf('function')
  const archived = retireClass(school, 1)
  const replaced = putClass(archived, { ...newClass(archived), name: 'CP A' })
  const old = { ...replaced.classes[0]!, archived: false }
  expect(classError(replaced, old)).toContain('existe déjà')
  const restored = putClass(replaced, { ...old, name: 'CP C' })
  expect(restored.activeClass).toBe(3)
  expect(restored.classes).toEqual([
    { ...cpA, name: 'CP C' }, cpB, { id: 3, name: 'CP A', archived: false, grid: [] },
  ])
})
test('accepter la sélection de chaque année et refuser des classes incohérentes', () => {
  for (const year of [school, { ...school, activeClass: 2 }]) expect(valid(year)).toBe(true)
  const broken = [
    { classes: [cpA, { ...cpB, id: 1 }] },
    { classes: [{ ...cpA, name: ' ' }] },
    { classes: [{ id: 1, name: 'CP A', archived: false }] },
    { classes: [null] },
    { classes: ['CE1'] },
    { classes: [cpA], activeClass: 9 },
    { classes: [{ ...cpA, archived: true }], activeClass: 1 },
  ]
  for (const change of broken) expect(valid({ ...a, ...change }), JSON.stringify(change)).toBe(false)
})

test('C10 · archiver au lieu de supprimer une classe qui a une période', () => {
  const periods = [{ id: 1, name: 'Période 1', start: a.start, end: a.end }]
  const year = { ...a, classes: [{ id: 1, name: 'CP A', archived: false, grid: [], periods }] }
  expect(retireClass(year, 1).classes).toEqual([{ ...year.classes[0], archived: true }])
})

test.each([
  ['sans nom', [{ id: 1, name: ' ', start: a.start, end: a.end }]],
  ['dates inversées', [{ id: 1, name: 'Période 1', start: a.end, end: a.start }]],
  ['numéros en double', [1, 1].map((id) => ({ id, name: 'Période', start: a.start, end: a.end }))],
  ['pas une liste', {}],
])('C11 · tenir pour illisible une période de classe %s', (_, periods) => {
  expect(valid({ ...a, classes: [{ id: 1, name: 'CP A', archived: false, grid: [], periods }] })).toBe(false)
})
