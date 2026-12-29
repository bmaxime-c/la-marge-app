import { assert, expect, test } from 'vitest'
import { decode, warnings, type Classroom, type Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./calendar')>('./calendar.ts', { eager: true })
function module() {
  const found = modules['./calendar.ts']
  assert.isDefined(found)
  return found
}

const cpA: Classroom = { id: 1, name: 'CP A', archived: false, grid: ['lecture'] }
const cpB: Classroom = { id: 2, name: 'CP B', archived: false, grid: ['calcul'] }
const toussaint = { name: 'Vacances de la Toussaint', start: '2026-10-17', end: '2026-11-01' }
const year: Year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02',
  archived: false, classes: [cpA, cpB], activeClass: 1, periods: [], holidays: [toussaint],
}
const file = (y: unknown) => JSON.stringify({ version: 1, owner: 'A', years: [y] })

test('travailler quatre jours par défaut et le mercredi matin pour toute l’année choisie', () => {
  const { status } = module()
  const week = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11', '2026-09-12', '2026-09-13']
  const kinds = (y: Year) => week.map((day) => status(y, day).kind)
  expect(kinds({ ...year, wednesday: true })).toEqual(['day', 'day', 'morning', 'day', 'day', 'off', 'off'])
  expect(kinds({ ...year, id: 2 })).toEqual(['day', 'day', 'off', 'day', 'day', 'off', 'off'])
})

test('exclure les vacances bornes incluses et les jours hors de l’année', () => {
  const { status } = module()
  for (const day of ['2026-10-17', '2026-10-20', '2026-11-01'])
    expect(status(year, day).kind).toBe('off')
  expect(status(year, '2026-10-20').reason).toBe('Vacances de la Toussaint')
  expect(status(year, '2026-10-16').kind).toBe('day')
  expect(status(year, '2026-08-31')).toEqual({ kind: 'off', reason: 'Hors de l’année scolaire' })
  expect(status(year, '2027-07-05').kind).toBe('off')
})

test('exclure les onze jours fériés nationaux, fêtes mobiles comprises', () => {
  const { publicHoliday } = module()
  const found = (n: number) => Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(n, 0, 1 + i)))
    .map((d) => d.toISOString().slice(0, 10))
    .filter((day) => day.startsWith(n + '-') && publicHoliday(day))
  expect(found(2027)).toEqual([
    '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17',
    '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25',
  ])
  // Pâques le 31 mars 2024 et le 20 avril 2025.
  expect(['2024-04-01', '2025-04-21', '2025-05-29', '2025-06-09'].map(publicHoliday)).toEqual([
    'Lundi de Pâques', 'Lundi de Pâques', 'Ascension', 'Lundi de Pentecôte',
  ])
})

test('recette de la Toussaint 2026 : reprise, fermeture, rattrapage et 11 novembre', () => {
  const { resumption, setException, status } = module()
  expect(resumption(year, toussaint)).toBe('2026-11-02')
  const both = setException(setException(year, '2026-11-03', false), '2026-11-07', true)
  expect(status(both, '2026-11-03')).toEqual({ kind: 'off', reason: 'Fermeture exceptionnelle' })
  expect(status(both, '2026-11-07')).toEqual({ kind: 'day', reason: 'Ouverture exceptionnelle' })
  expect(status({ ...both, activeClass: 2 }, '2026-11-03')).toEqual(status(both, '2026-11-03'))
  expect(status(year, '2026-11-03').kind).toBe('day')
  expect(status({ ...both, wednesday: true }, '2026-11-11')).toEqual({ kind: 'off', reason: 'Armistice de 1918' })
  expect(status({ ...both, wednesday: true }, '2026-11-18').kind).toBe('morning')
})

test('faire primer une exception sur les vacances et les fériés, puis rétablir', () => {
  const { setException, status } = module()
  for (const day of ['2026-10-20', '2026-11-11'])
    expect(status(setException(year, day, true), day).kind).toBe('day')
  const twice = setException(setException(year, '2026-11-07', true), '2026-11-03', false)
  expect(twice.exceptions).toEqual([{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }])
  expect(setException(twice, '2026-11-03', true).exceptions).toHaveLength(2)
  expect(setException(twice, '2026-11-03').exceptions).toEqual([{ date: '2026-11-07', open: true }])
  expect(status(setException(year, '2026-08-31', true), '2026-08-31').kind).toBe('off')
})

test('préserver les classes et leur grille quand le calendrier change', () => {
  const { setException } = module()
  const { exceptions, ...rest } = setException({ ...year, wednesday: true }, '2026-11-03', false)
  expect(exceptions).toEqual([{ date: '2026-11-03', open: false }])
  expect(rest).toEqual({ ...year, wednesday: true })
  expect(year.exceptions).toBeUndefined()
})

test('proposer les petites vacances des élèves sans doublon ni vacances d’été', () => {
  const { proposeHolidays } = module()
  const row = (description: string, start: string | null, end: string | null, population = '-') =>
    ({ description, population, start_date: start, end_date: end })
  const autumn = row('Vacances de la Toussaint', '2026-10-17T00:00:00+02:00', '2026-11-02T00:00:00+01:00')
  expect(proposeHolidays([
    row('Vacances de Noël', '2026-12-19T00:00:00+01:00', '2027-01-04T00:00:00+01:00'),
    autumn, autumn,
    row('Vacances de la Toussaint', '2025-10-18T00:00:00+02:00', '2025-11-03T00:00:00+01:00'),
    row('Vacances d\'Été', '2026-07-04T00:00:00+02:00', '2026-09-01T00:00:00+02:00', 'Élèves'),
    row('Vacances d\'Hiver', '2027-02-13T00:00:00+01:00', '2027-02-26T00:00:00+01:00', 'Enseignants'),
    row('Vacances de Printemps', '2027-04-10T00:00:00+02:00', null),
    row('Pont de l\'Ascension', '2027-05-07T00:00:00+02:00', '2027-05-10T00:00:00+02:00'),
  ], 2026)).toEqual([
    toussaint,
    { name: 'Vacances de Noël', start: '2026-12-19', end: '2027-01-03' },
    { name: 'Pont de l\'Ascension', start: '2027-05-07', end: '2027-05-09' },
  ])
})

test('garder un pont d’un seul jour publié avec deux dates identiques', () => {
  const { proposeHolidays } = module()
  const day = '2027-05-07T00:00:00+02:00'
  expect(proposeHolidays([{ description: 'Pont de l\'Ascension', population: '-', start_date: day, end_date: day }], 2026))
    .toEqual([{ name: 'Pont de l\'Ascension', start: '2027-05-07', end: '2027-05-07' }])
})

test('expliquer des vacances sans nom, inversées ou hors de l’année', () => {
  const { holidayError } = module()
  expect(holidayError(year, toussaint)).toBeUndefined()
  expect(holidayError(year, { ...toussaint, name: ' ' })).toContain('nom')
  expect(holidayError(year, { ...toussaint, end: '' })).toContain('dates')
  expect(holidayError(year, { ...toussaint, end: '2026-10-16' })).toContain('avant')
  expect(holidayError(year, { ...toussaint, start: '2026-08-20' })).toContain('01/09/2026')
})

test('relire le calendrier, accepter un ancien fichier et refuser un calendrier invalide', () => {
  const full = { ...year, wednesday: true, custom: true, exceptions: [{ date: '2026-11-03', open: false }] }
  expect(decode(file(full), 'A')).toEqual([full])
  const { holidays: _, ...old } = year
  expect(decode(file(old), 'A')).toEqual([old])
  const broken = [
    { holidays: {} }, { holidays: [null] }, { holidays: [{ ...toussaint, name: '' }] },
    { holidays: [{ ...toussaint, end: '2026-02-30' }] },
    { wednesday: 'oui' }, { custom: 'oui' }, { exceptions: {} }, { exceptions: [null] },
    { exceptions: [{ date: '2026-13-01', open: true }] }, { exceptions: [{ date: '2026-11-03' }] },
    { exceptions: [{ date: '2026-11-03', open: true }, { date: '2026-11-03', open: false }] },
  ]
  for (const change of broken) expect(() => decode(file({ ...year, ...change }), 'A'), JSON.stringify(change)).toThrow()
})

test('avertir quand une date du calendrier sort des nouvelles bornes de l’année', () => {
  const late = { ...year, start: '2026-11-02' }
  expect(warnings([year], late).join()).toContain('calendrier')
  expect(warnings([year], { ...late, holidays: [], exceptions: [{ date: '2026-10-05', open: false }] }).join())
    .toContain('calendrier')
  expect(warnings([year], year)).toEqual([])
})
