import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création des modules.
const modules = import.meta.glob<typeof import('./reference')>('./reference.ts', { eager: true })
const screens = import.meta.glob<typeof import('./Subjects')>('./Subjects.tsx', { eager: true })
function api() {
  const module = modules['./reference.ts']
  assert.isDefined(module)
  return module
}
function screen(props: { year?: number; level?: 'CP' | 'CE1' | 'CM1' }) {
  const Subjects = screens['./Subjects.tsx']?.Subjects
  assert.isDefined(Subjects)
  return renderToStaticMarkup(<Theme><Subjects {...props} /></Theme>)
}

// Volumes annuels en heures, moyennes hebdomadaires en minutes.
const common = { francais: [360, 600], mathematiques: [180, 300], langues: [54, 90], eps: [108, 180], arts: [72, 120] }
const before = { ...common, 'monde-emc': [90, 150] }
const after = { ...common, sciences: [40, 70], 'histoire-geographie-emc': [50, 80] }
const cm = { ...common, francais: [288, 480], sciences: [72, 120], 'histoire-geographie-emc': [90, 150] }

test.each([
  ['CP', 2026, after], ['CE1', 2026, before], ['CE2', 2026, before], ['CM1', 2026, cm], ['CM2', 2026, cm],
  ['CP', 2027, after], ['CE1', 2027, after], ['CE2', 2027, after], ['CM1', 2027, cm], ['CM2', 2027, cm],
] as const)('horaires officiels du %s à la rentrée %i', (level, year, expected) => {
  const found = api().reference(level, year)
  assert.isDefined(found)
  expect(Object.fromEntries(found.subjects.map((s) => [s.id, [s.annual, s.weekly]]))).toEqual(expected)
  expect(found.subjects.reduce((n, s) => n + s.annual, 0)).toBe(864)
  expect(found.subjects.reduce((n, s) => n + s.weekly, 0)).toBe(24 * 60)
  expect(found.source.url).toMatch(/^https:\/\/www\.legifrance\.gouv\.fr\//)
})

test('chaque version officielle a un identifiant unique et reste accessible', () => {
  const { references, version } = api()
  expect(references.length).toBeGreaterThan(0)
  for (const r of references) expect(version(r.version)).toBe(r)
})

test('en CE2-CM1, un créneau commun compte une fois par niveau et chaque niveau garde sa référence', () => {
  const { compare, reference } = api()
  const slots = [
    { subject: 'francais', minutes: 45, levels: ['CE2', 'CM1'] as const, activities: [] },
    { subject: 'monde-emc', minutes: 30, levels: ['CE2', 'CM1'] as const, activities: [] },
    { subject: 'mathematiques', minutes: 60, levels: ['CM1'] as const, activities: [] },
  ]
  const result = (level: 'CE2' | 'CM1') => {
    const official = reference(level, 2026)
    assert.isDefined(official)
    return compare(level, slots, official)
  }
  const ce2 = result('CE2')
  const cm1 = result('CM1')
  expect([ce2.total, cm1.total]).toEqual([75, 135])
  const french = (r: typeof ce2) => r.rows.find((row) => row.id === 'francais')
  expect(french(ce2)).toMatchObject({ minutes: 45, national: { annual: 360, share: 360 / 864 } })
  expect(french(cm1)).toMatchObject({ minutes: 45, national: { annual: 288, share: 288 / 864 } })
  // « Questionner le monde » n’existe pas au CM1. Son temps y compte sans cible nationale.
  expect(cm1.rows.find((row) => row.id === 'monde-emc')).toMatchObject({ minutes: 30, national: undefined })
})

test('afficher les matières, les volumes, la source et la version du niveau choisi', () => {
  const html = screen({ level: 'CP', year: 2026 })
  for (const text of ['Français', '360\u00a0h', '10\u00a0h', '1\u00a0h\u00a010', '864\u00a0h', '24\u00a0h', 'Sciences et technologie',
    'Arrêté du 12 juin 2026', 'cycle-2-2026', 'https://www.legifrance.gouv.fr/']) expect(html).toContain(text)
  expect(html).not.toContain('Questionner le monde')
  const ce1 = screen({ level: 'CE1', year: 2026 })
  expect(ce1).toContain('Questionner le monde')
  expect(ce1).toContain('cycle-2-2015')
})

test('garder un vrai tableau, avec ses en-têtes et des vignettes décoratives', () => {
  const html = screen({ level: 'CP', year: 2026 })
  expect(html.match(/<th scope="col"/g)).toHaveLength(3)
  expect(html.match(/<th scope="row"/g)).toHaveLength(8)
  expect(html.match(/<th scope="row"><span class="subject"><span class="tile" aria-hidden="true">/g)).toHaveLength(7)
  // Une image propre à chaque matière.
  expect(new Set(html.match(/<tbody>.*<\/tbody>/s)?.[0].match(/<path d="[^"]*"/g)).size).toBe(7)
})

test('employer les conseils, les listes et la carte partagés', () => {
  const empty = screen({ year: 2026 })
  expect(empty.match(/class="note"/g)).toHaveLength(2)
  expect(empty).toMatch(/<div class="note" role="status">.*Choisis un niveau/)
  expect(empty.match(/<label class="select">/g)).toHaveLength(2)
  const html = screen({ level: 'CP', year: 2026 })
  expect(html).toMatch(/<div class="note good" role="status">.*Horaires du CP/)
  expect(html).toMatch(/<div class="card">.*Arrêté du 12 juin 2026.*cycle-2-2026/)
})

test('proposer les cinq niveaux et demander un choix avant tout tableau', () => {
  const html = screen({ year: 2026 })
  for (const level of ['CP', 'CE1', 'CE2', 'CM1', 'CM2']) expect(html).toContain('>' + level + '</option>')
  expect(html).toContain('2027-2028')
  expect(html).not.toContain('<table')
  expect(html).toContain('Choisis un niveau')
})

test('présélectionner l’année scolaire du jour dans les limites couvertes', () => {
  const start = screens['./Subjects.tsx']?.coveredYear
  assert.isDefined(start)
  expect(start('2026-12-29')).toBe(2026)
  expect(start('2027-07-31')).toBe(2026)
  expect(start('2027-08-01')).toBe(2027)
  expect(start('2026-03-01')).toBe(2026)
  expect(start('2030-03-01')).toBe(2027)
})
