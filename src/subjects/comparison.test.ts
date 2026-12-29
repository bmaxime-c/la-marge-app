import { assert, expect, test } from 'vitest'
import type { Reference, Slot } from './reference'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./reference')>('./reference.ts', { eager: true })
function api() {
  const module = modules['./reference.ts']
  assert.isDefined(module)
  return module
}

// Référence fictive de 8 h et 12 h par semaine.
const subject = (id: string, name: string, annual: number, weekly: number) => ({ id, name, annual, weekly })
const fictive: Reference = {
  version: 'fictive-1',
  applies: { CP: [2026] },
  source: { title: 'Texte fictif', url: 'https://example.org/1' },
  subjects: [subject('francais', 'Français', 288, 480), subject('mathematiques', 'Mathématiques', 432, 720)],
}
const slot = (id: string | undefined, minutes: number, change: Partial<Slot> = {}): Slot =>
  ({ subject: id, minutes, levels: ['CP'], activities: [], ...change })

test('lecture puis écriture dans un créneau de 45 min comptent 45 min de français, une seule fois', () => {
  const { compare } = api()
  const slots = [slot('francais', 45, { activities: ['Lecture', 'Écriture'] })]
  const { total, rows } = compare('CP', slots, fictive)
  expect(total).toBe(45)
  expect(rows.find((r) => r.id === 'francais')).toMatchObject({ name: 'Français', minutes: 45, share: 1 })
  expect(slots[0]?.activities).toEqual(['Lecture', 'Écriture'])
})

test('la part nationale compte aussi les matières non planifiées', () => {
  const { rows } = api().compare('CP', [slot('francais', 45)], fictive)
  expect(rows.map((r) => [r.id, r.minutes, r.national?.share])).toEqual([
    ['francais', 45, 0.4],
    ['mathematiques', 0, 0.6],
  ])
})

test('une matière personnelle compte dans le temps planifié sans cible, hors pauses et temps libre', () => {
  const before = structuredClone(fictive)
  const { total, rows } = api().compare(
    'CP',
    [slot('francais', 45), slot('perso-1', 15), slot(undefined, 30)],
    fictive,
    [{ id: 'perso-1', name: 'Jardin' }],
  )
  expect(total).toBe(60)
  const garden = rows.find((r) => r.id === 'perso-1')
  expect(garden).toEqual({ id: 'perso-1', name: 'Jardin', minutes: 15, share: 0.25, national: undefined })
  expect(rows.find((r) => r.id === 'francais')).toMatchObject({ share: 0.75, national: { share: 0.4 } })
  expect(fictive).toEqual(before)
})

test('un planning vide ne divise pas par zéro', () => {
  const { total, rows } = api().compare('CP', [], fictive)
  expect(total).toBe(0)
  expect(rows.map((r) => r.share)).toEqual([0, 0])
})

test('refuser une matière inconnue plutôt que fausser le total', () => {
  expect(() => api().compare('CP', [slot('inconnue', 30)], fictive)).toThrow('Matière inconnue')
})

test('une mise à jour sert les nouveaux choix, une version conservée reste lisible', () => {
  const { reference, version } = api()
  const updated: Reference = {
    ...fictive, version: 'fictive-2', subjects: [subject('francais', 'Français', 720, 1200)],
  }
  const history = [fictive, updated]
  expect(reference('CP', 2026, [fictive])?.version).toBe('fictive-1')
  expect(reference('CP', 2026, history)?.version).toBe('fictive-2')
  // Une période validée ne garde que l’identifiant de sa version.
  expect(version('fictive-1', history)).toEqual(fictive)
  expect(version('absente', history)).toBeUndefined()
})

test('aucune référence hors des niveaux et années couverts', () => {
  const { reference } = api()
  expect(reference('CM2', 2026, [fictive])).toBeUndefined()
  expect(reference('CP', 2025, [fictive])).toBeUndefined()
})
