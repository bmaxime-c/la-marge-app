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
const armistice = { date: '2026-11-11', name: 'Armistice de 1918' }
const file = (y: unknown) => JSON.stringify({ version: 1, owner: 'A', years: [y] })

test('écrire le premier du mois « 1er », sans toucher au 11 ni au 21', () => {
  const { longDate, mediumDate, plainDate } = module()
  expect(longDate('2026-11-01')).toBe('dimanche 1er novembre 2026')
  expect(mediumDate('2026-11-01')).toBe('1er nov. 2026')
  expect(plainDate('2027-05-01')).toBe('1er mai 2027')
  expect(longDate('2026-11-11')).toBe('mercredi 11 novembre 2026')
  expect(plainDate('2026-11-21')).toBe('21 novembre 2026')
})

test('travailler du lundi au samedi, sans mercredi à part ni dimanche', () => {
  const { status } = module()
  const week = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11', '2026-09-12', '2026-09-13']
  expect(week.map((day) => status(year, day).kind)).toEqual(['day', 'day', 'day', 'day', 'day', 'day', 'off'])
  expect(status(year, '2026-09-13').reason).toBe('Dimanche')
})

test('exclure les vacances bornes incluses et les jours hors de l’année', () => {
  const { status } = module()
  for (const day of ['2026-10-17', '2026-10-20', '2026-11-01'])
    expect(status(year, day).kind).toBe('off')
  expect(status(year, '2026-10-20').reason).toBe('Vacances de la Toussaint')
  expect(status(year, '2026-10-16').kind).toBe('day')
  expect(status(year, '2026-08-31')).toEqual({ kind: 'off', look: 'outside', reason: 'Hors de l’année scolaire' })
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

test('ajouter ou retirer un jour férié pour toute l’année', () => {
  const { resumption, status } = module()
  expect(resumption(year, toussaint)).toBe('2026-11-02')
  expect(status(year, '2026-11-11')).toEqual({ kind: 'off', look: 'public', reason: 'Armistice de 1918' })
  const saint = { date: '2027-03-26', name: 'Vendredi saint' }
  const custom = { ...year, publicHolidays: [saint] }
  expect(status(custom, '2027-03-26')).toEqual({ kind: 'off', look: 'public', reason: 'Vendredi saint' })
  expect(status(custom, '2026-11-11').kind).toBe('day')
  expect(status(year, '2027-03-26').kind).toBe('day')
})

test('lister les jours fériés nationaux compris dans l’année', () => {
  const { nationalHolidays } = module()
  assert.isFunction(nationalHolidays)
  expect(nationalHolidays(year).map((h) => h.date)).toEqual([
    '2026-11-01', '2026-11-11', '2026-12-25', '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17',
  ])
  expect(nationalHolidays(year)[1]).toEqual(armistice)
})

test('expliquer un jour férié sans nom, hors de l’année, un dimanche ou déjà non travaillé', () => {
  const { publicError } = module()
  assert.isFunction(publicError)
  const check = (date: string, name = 'Vendredi saint') => publicError(year, { date, name })
  expect(check('2027-03-26')).toBeUndefined()
  expect(check('2027-03-26', ' ')).toContain('nom')
  expect(check('')).toContain('date')
  expect(check('2026-08-31')).toContain('01/09/2026')
  expect(check('2026-11-08')).toContain('dimanche')
  expect(check('2026-11-11')).toContain('Armistice de 1918')
  expect(check('2026-10-20')).toContain('Vacances de la Toussaint')
  // Renommer un jour férié qui tombe déjà un dimanche reste possible.
  const sunday = { date: '2026-11-01', name: 'Toussaint' }
  expect(publicError(year, { ...sunday, name: 'La Toussaint' }, sunday)).toBeUndefined()
  expect(publicError(year, { ...armistice, date: '2026-12-25' }, armistice)).toContain('Noël')
})

test('n’accepter un glissement que sur des jours de l’année sans vacances', () => {
  const { canSelect } = module()
  assert.isFunction(canSelect)
  expect(canSelect(year, '2026-11-02', '2026-11-06')).toBe(true)
  expect(canSelect(year, '2026-11-09', '2026-11-13')).toBe(true)
  expect(canSelect(year, '2026-10-12', '2026-10-17')).toBe(false)
  expect(canSelect(year, '2026-11-01', '2026-11-03')).toBe(false)
  expect(canSelect(year, '2026-08-31', '2026-09-02')).toBe(false)
  expect(canSelect({ ...year, publicHolidays: [{ date: '2026-11-07', name: 'Pont' }] }, '2026-11-07', '2026-11-08')).toBe(false)
})

test('refuser des vacances qui en chevauchent d’autres', () => {
  const { breakError } = module()
  const pont = { name: 'Pont', start: '2026-10-30', back: '2026-11-03' }
  expect(breakError(year, pont, [toussaint])).toContain('Vacances de la Toussaint')
  expect(breakError(year, { ...pont, start: '2026-11-02' }, [toussaint])).toBeUndefined()
  expect(breakError(year, pont)).toBeUndefined()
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
  const full = { ...year, custom: true, publicHolidays: [armistice] }
  expect(decode(file(full), 'A')).toEqual([full])
  const { holidays: _, ...old } = year
  expect(decode(file(old), 'A')).toEqual([old])
  const broken = [
    { holidays: {} }, { holidays: [null] }, { holidays: [{ ...toussaint, name: '' }] },
    { holidays: [{ ...toussaint, end: '2026-02-30' }] },
    { publicHolidays: {} }, { publicHolidays: [null] }, { publicHolidays: [{ ...armistice, name: ' ' }] },
    { publicHolidays: [{ ...armistice, date: '2026-13-01' }] }, { publicHolidays: [armistice, armistice] },
    { wednesday: 'oui' }, { custom: 'oui' }, { exceptions: {} }, { exceptions: [null] },
    { exceptions: [{ date: '2026-13-01', open: true }] }, { exceptions: [{ date: '2026-11-03' }] },
    { exceptions: [{ date: '2026-11-03', open: true }, { date: '2026-11-03', open: false }] },
  ]
  for (const change of broken) expect(() => decode(file({ ...year, ...change }), 'A'), JSON.stringify(change)).toThrow()
})

test('reprendre un ancien calendrier : un jour fermé devient férié, mercredi et ouvertures sans effet', () => {
  const { status } = module()
  const exceptions = [
    { date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }, { date: '2026-11-11', open: false },
  ]
  const [read] = decode(file({ ...year, wednesday: true, exceptions }), 'A')
  assert.isDefined(read)
  expect(read).not.toHaveProperty('wednesday')
  expect(read).not.toHaveProperty('exceptions')
  expect(read.custom).toBe(true)
  expect(status(read, '2026-11-03')).toEqual({ kind: 'off', look: 'public', reason: 'Jour fermé' })
  expect(status(read, '2026-11-04').kind).toBe('day')
  expect(status(read, '2026-11-11').reason).toBe('Armistice de 1918')
  expect(status(read, '2026-12-25').reason).toBe('Noël')
  expect(read.classes).toEqual(year.classes)
  expect(decode(file(read), 'A')).toEqual([read])
  expect(decode(file({ ...year, wednesday: false, exceptions: [] }), 'A')).toEqual([year])
})

test('avertir quand une date du calendrier sort des nouvelles bornes de l’année', () => {
  const late = { ...year, start: '2026-11-02' }
  expect(warnings([year], late).join()).toContain('calendrier')
  expect(warnings([year], { ...late, holidays: [], publicHolidays: [{ date: '2026-10-05', name: 'Pont' }] }).join())
    .toContain('calendrier')
  expect(warnings([year], year)).toEqual([])
})
