import { assert, expect, test } from 'vitest'
import type { Classroom, ClassPeriod, Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./periods')>('./periods.ts', { eager: true })
function load() {
  const found = modules['./periods.ts']
  assert.isDefined(found)
  return found
}

// Exemple de la carte LM-067 : Lyon, quatre jours de 5 h 30.
const day = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const cpA = (periods?: ClassPeriod[]): Classroom => ({
  id: 1, name: 'CP A', archived: false, grid: [], periods,
  hours: { days: ['monday', 'tuesday', 'thursday', 'friday'], week: day },
})
const year: Year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
  classes: [], holidays: [
    { name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' },
    { name: 'Noël', start: '2026-12-19', end: '2027-01-03' },
    { name: 'Hiver', start: '2027-02-13', end: '2027-02-28' },
    { name: 'Printemps', start: '2027-04-10', end: '2027-04-25' },
    { name: 'Pont de l’Ascension', start: '2027-05-07', end: '2027-05-08' },
  ],
}
const one: ClassPeriod = { id: 1, name: 'Période 1', start: '2026-09-01', end: '2026-10-16' }
const two: ClassPeriod = { id: 2, name: 'Période 2', start: '2026-11-02', end: '2026-12-18' }

test('C1 · proposer « Période 1 » du 1er septembre au 16 octobre : 27 jours et 148 h 30', () => {
  const { propose, volumeOf } = load()
  expect(propose(year, cpA())).toEqual(one)
  expect(volumeOf(year, cpA(), one)).toEqual({ days: 27, minutes: 148.5 * 60 })
})

test('C2 · proposer ensuite « Période 2 » jusqu’à Noël : 28 jours et 154 h', () => {
  const { propose, volumeOf } = load()
  expect(propose(year, cpA([one]))).toEqual(two)
  expect(volumeOf(year, cpA([one]), two)).toEqual({ days: 28, minutes: 154 * 60 })
})

test('C3 · renommer et raccourcir la période 2 sans toucher à la période 1', () => {
  const { putPeriod, volumeOf } = load()
  const short = { ...two, name: ' Hiver ', end: '2026-12-11' }
  const next = putPeriod(cpA([one, two]), short)
  expect(next.periods).toEqual([one, { ...short, name: 'Hiver' }])
  expect(volumeOf(year, next, short)).toEqual({ days: 24, minutes: 132 * 60 })
})

test('C4 · signaler les seuls jours de classe non couverts, par tranche entre deux vacances', () => {
  const { uncovered } = load()
  const gaps = uncovered(year, cpA([one, { ...two, end: '2026-12-11' }]))
  expect(gaps[0]).toEqual({ start: '2026-12-14', end: '2026-12-18', days: 4 })
  expect(gaps[1]).toMatchObject({ start: '2027-01-04', end: '2027-02-12' })
  expect(uncovered(year, cpA([one, two]))[0]?.start).toBe('2027-01-04')
})

test.each([
  ['name', { name: '  ' }, /nom/],
  ['name', { name: ' période 1 ' }, /existe déjà/],
  ['start', { start: '' }, /premier jour/],
  ['start', { start: '2026-02-30' }, /premier jour/],
  ['end', { end: '' }, /dernier jour/],
  ['end', { end: '2026-11-01' }, /avant le premier/],
  ['start', { start: '2026-08-31' }, /entre le 01\/09\/2026 et le 02\/07\/2027/],
  ['end', { end: '2027-07-03' }, /entre le/],
  ['start', { start: '2026-10-19', end: '2026-10-30' }, /Aucun jour/],
  ['start', { start: '2026-10-16' }, /Période 1/],
  ['start', { start: '2026-08-31', end: '2026-09-01' }, /entre le/],
] as const)('C5 · refuser sur le champ %s : %o', (field, change, text) => {
  const { periodError } = load()
  const error = periodError(year, cpA([one]), { ...two, ...change })
  expect(error?.field).toBe(field)
  expect(error?.text).toMatch(text)
})

test('C5 · refuser un chevauchement d’un jour par la fin, accepter la période elle-même', () => {
  const { periodError } = load()
  expect(periodError(year, cpA([two]), { ...one, end: '2026-11-02' })).toMatchObject({ field: 'end' })
  expect(periodError(year, cpA([one, two]), two)).toBeUndefined()
})

test('C6 · ne pas couper au pont de l’Ascension, proposer un trou puis rien', () => {
  const { propose } = load()
  const spring = { id: 1, name: 'Période 2', start: '2026-09-01', end: '2027-04-09' }
  expect(propose(year, cpA([spring]))).toEqual({ id: 2, name: 'Période 1', start: '2027-04-26', end: '2027-07-02' })
  const late = { ...two, start: '2026-11-16' }
  expect(propose(year, cpA([one, late]))).toMatchObject({ start: '2026-11-02', end: '2026-11-15' })
  expect(propose(year, cpA([{ ...one, end: year.end }]))).toBeUndefined()
})

test('C7 · suivre les horaires actuels de la classe', () => {
  const { volumeOf } = load()
  const short = { ...cpA(), hours: { days: cpA().hours!.days, week: { ...day, end: '16:15' } } }
  expect(volumeOf(year, short, one)).toEqual({ days: 27, minutes: 141.75 * 60 })
})

test('C10 · supprimer une seule période', () => {
  const { removePeriod } = load()
  expect(removePeriod(cpA([one, two]), 1).periods).toEqual([two])
})

test('P-04 · afficher la période du jour, sinon la prochaine, sinon la dernière', () => {
  const { shown } = load()
  expect(shown([two, one], '2026-09-20')).toEqual(one)
  expect(shown([two, one], '2026-10-20')).toEqual(two)
  expect(shown([two, one], '2027-03-01')).toEqual(two)
  expect(shown([], '2027-03-01')).toBeUndefined()
})
