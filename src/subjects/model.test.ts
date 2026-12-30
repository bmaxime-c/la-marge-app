import { assert, expect, test } from 'vitest'
import type { Year } from '../years/model'
import { compare, reference } from './reference'
import type { Settings } from './model'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./model')>('./model.ts', { eager: true })
function api() {
  const module = modules['./model.ts']
  assert.isDefined(module)
  return module
}

const empty = (): Settings => ({ custom: [], official: {} })
const add = (settings: Settings, name: string, abbreviation = '') =>
  api().putSubject(settings, { ...api().newSubject(settings), name, abbreviation })
const garden = () => add(empty(), 'Jardin')
const year = (grid: unknown[], change: Partial<Year> = {}, archived = false): Year => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
  classes: [{ id: 1, name: 'CP A', archived, grid }], periods: [], ...change,
})

test('C1 · le seul nom crée une matière avec une couleur, sans abréviation', () => {
  const [subject] = add(empty(), '  Jardin ').custom
  assert.isDefined(subject)
  expect(subject).toEqual({ id: subject.id, name: 'Jardin', color: subject.color, archived: false })
  expect(subject.id).toMatch(/^perso-/)
  expect(api().palette.map((c) => c.id)).toContain(subject.color)
})

test('C1 · la couleur attribuée est la moins employée', () => {
  const { palette, appearance, officials, newSubject } = api()
  let settings = empty()
  const count = () => {
    const used = [...officials.map((s) => s.id), ...settings.custom.map((s) => s.id)]
      .map((id) => appearance(settings, id).color)
    return (color: string) => used.filter((c) => c === color).length
  }
  for (let i = 0; i < 12; i++) {
    const before = count()
    expect(before(newSubject(settings).color)).toBe(Math.min(...palette.map((c) => before(c.id))))
    settings = add(settings, 'Atelier ' + i)
  }
})

test.each([['jardin'], [' JARDIN '], ['Français'], ['français'], ['Questionner le monde, enseignement moral et civique'],
  [''], ['   ']])('C3 · refuser le nom « %s »', (name) => {
  const settings = garden()
  const draft = { ...api().newSubject(settings), name }
  expect(api().subjectError(settings, draft).name).toBeTruthy()
})

test('C3 · une matière garde son propre nom, un nom neuf est accepté', () => {
  const settings = garden()
  expect(api().subjectError(settings, settings.custom[0]!)).toEqual({})
  expect(api().subjectError(settings, { ...api().newSubject(settings), name: 'Potager' })).toEqual({})
})

test('une abréviation compte 8 caractères au plus', () => {
  const settings = empty()
  const draft = { ...api().newSubject(settings), name: 'Jardin' }
  expect(api().subjectError(settings, { ...draft, abbreviation: '12345678' })).toEqual({})
  expect(api().subjectError(settings, { ...draft, abbreviation: ' 12345678 ' })).toEqual({})
  expect(api().subjectError(settings, { ...draft, abbreviation: '123456789' }).abbreviation).toBeTruthy()
})

test('C4 · abréger et recolorer une matière officielle sans toucher au référentiel', () => {
  const { putOfficial, appearance } = api()
  const before = structuredClone(reference('CP', 2026))
  const settings = putOfficial(empty(), 'eps', { color: 'brun', abbreviation: ' EPS ' })
  expect(appearance(settings, 'eps')).toEqual({ color: 'brun', abbreviation: 'EPS' })
  expect(reference('CP', 2026)).toEqual(before)
  expect(appearance(putOfficial(settings, 'eps', { color: 'brun', abbreviation: '' }), 'eps')).toEqual({ color: 'brun' })
})

test('C5 · renommer conserve l’identifiant et le créneau reste relié', () => {
  const settings = garden()
  const id = settings.custom[0]!.id
  const renamed = api().putSubject(settings, { ...settings.custom[0]!, name: 'Potager' })
  expect(renamed.custom).toHaveLength(1)
  expect(renamed.custom[0]).toMatchObject({ id, name: 'Potager' })
  const { rows } = compare('CP', [{ subject: id, minutes: 45, levels: ['CP'], activities: [] }],
    reference('CP', 2026)!, renamed.custom)
  expect(rows.find((r) => r.id === id)).toMatchObject({ name: 'Potager', minutes: 45, national: undefined })
})

test('C6 · une matière inutilisée est supprimée', () => {
  const settings = garden()
  const id = settings.custom[0]!.id
  expect(api().used([year(['lecture', null, { subject: 'francais' }])], id)).toBe(false)
  expect(api().retire(settings, id, false).custom).toEqual([])
})

test.each([
  ['classe active', year([])],
  ['classe archivée', year([], {}, true)],
  ['année archivée', year([], { archived: true })],
])('C7 · une matière placée dans un créneau (%s) est archivée, pas supprimée', (_, base) => {
  const settings = garden()
  const id = settings.custom[0]!.id
  const placed = { ...base, classes: base.classes.map((c) => ({ ...c, grid: [{ subject: id }] })) }
  expect(api().used([year([]), { ...placed, id: 2 }], id)).toBe(true)
  const retired = api().retire(settings, id, true)
  expect(retired.custom[0]).toMatchObject({ id, name: 'Jardin', archived: true })
  expect(api().choices(retired)).toEqual([])
  expect(api().choices(api().restore(retired, id)).map((s) => s.name)).toEqual(['Jardin'])
})

test('le nom d’une matière archivée redevient libre, sa restauration en demande alors un autre', () => {
  const first = garden()
  const id = first.custom[0]!.id
  const retired = api().retire(first, id, true)
  const settings = add(retired, 'Jardin')
  expect(api().subjectError(retired, { ...api().newSubject(retired), name: 'Jardin' })).toEqual({})
  expect(api().subjectError(settings, { ...settings.custom[0]!, archived: false }).name).toBeTruthy()
})

test('C13 · refuser des matières illisibles', () => {
  const { isSettings } = api()
  const [subject] = garden().custom
  expect(isSettings(garden())).toBe(true)
  expect(isSettings({ custom: [], official: { eps: { color: 'brun', abbreviation: 'EPS' } } })).toBe(true)
  for (const value of [
    null, {}, { custom: [] }, { custom: [subject, subject], official: {} },
    { custom: [{ ...subject, name: ' ' }], official: {} },
    { custom: [{ ...subject, color: '#ff0000' }], official: {} },
    { custom: [{ ...subject, id: 'francais' }], official: {} },
    { custom: [{ ...subject, abbreviation: '123456789' }], official: {} },
    { custom: [], official: { eps: { color: 'inconnue' } } },
  ]) expect(isSettings(value), JSON.stringify(value)).toBe(false)
})
