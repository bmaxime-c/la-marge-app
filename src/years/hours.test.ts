import { assert, expect, test } from 'vitest'
import { decode, putClass, removable, retireClass, type Classroom, type DayHours, type Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./hours')>('./hours.ts', { eager: true })
function module() {
  const found = modules['./hours.ts']
  assert.isDefined(found)
  return found
}
const full: DayHours = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const morning: DayHours = { start: '08:30', end: '11:45', recesses: [{ start: '10:00', end: '10:15' }] }
const cp = (change: Partial<Classroom> = {}): Classroom =>
  ({ id: 1, name: 'CP A', archived: false, grid: ['lecture'], ...change })
const week = { monday: full, tuesday: full, thursday: full, friday: full }
const year = (classes: Classroom[], change: Partial<Year> = {}): Year => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
  periods: [{ start: '2026-09-01', end: '2026-10-16' }], classes, activeClass: 1, ...change,
})
const four = year([])
const five = year([], { wednesday: true })
const file = (years: unknown) => JSON.stringify({ version: 1, owner: 'fictif', years })

test('calculer 5 h 30 hors pauses et nommer les jours manquants après le lundi seul', () => {
  const { available, weekHours } = module()
  expect(available(full)).toBe(330)
  expect(weekHours(four, cp({ hours: { monday: full } }))).toEqual({
    minutes: 330, missing: ['tuesday', 'thursday', 'friday'],
  })
  expect(weekHours(four, cp())).toEqual({ minutes: 0, missing: ['monday', 'tuesday', 'thursday', 'friday'] })
})

test('recopier le lundi sur les journées complètes seulement et obtenir 22 h', () => {
  const { setHours, targets, weekHours } = module()
  const start = cp({ hours: { monday: full, wednesday: morning } })
  expect(targets(five, 'monday')).toEqual(['tuesday', 'thursday', 'friday'])
  expect(targets(five, 'thursday')).toEqual(['monday', 'tuesday', 'friday'])
  expect(targets(five, 'wednesday')).toEqual([])
  const copied = setHours(start, targets(five, 'monday'), full)
  expect(copied.hours).toEqual({ ...week, wednesday: morning })
  expect(start.hours).toEqual({ monday: full, wednesday: morning })
  expect(weekHours(four, copied)).toEqual({ minutes: 1320, missing: [] })
})

test('lire le mercredi matin sur l’année, commun à toutes ses classes', () => {
  const { available, weekHours, workdays } = module()
  expect(workdays(four)).toEqual(['monday', 'tuesday', 'thursday', 'friday'])
  expect(workdays(five)).toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'])
  expect(weekHours(five, cp({ hours: week }))).toEqual({ minutes: 1320, missing: ['wednesday'] })
  expect(available(morning)).toBe(180)
  const complete = cp({ hours: { ...week, wednesday: morning } })
  expect(weekHours(five, complete)).toEqual({ minutes: 1500, missing: [] })
  expect(weekHours(four, complete)).toEqual({ minutes: 1320, missing: [] })
})

test('refuser les heures incohérentes en nommant le jour et les heures', () => {
  const { dayError } = module()
  const check = (change: Partial<DayHours>) => dayError('monday', { ...full, ...change })
  const cases: [Partial<DayHours>, string | number, string[]][] = [
    [{ start: '' }, 'day', ['Lundi']],
    [{ end: '08:30' }, 'day', ['Lundi', '8 h 30']],
    [{ end: '08:00' }, 'day', ['Lundi', '8 h 30', '8 h']],
    [{ recesses: [{ start: '10:00', end: '' }] }, 0, ['Lundi', 'récréation']],
    [{ recesses: [{ start: '10:00', end: '10:00' }] }, 0, ['Lundi', '10 h']],
    [{ recesses: [{ start: '10:15', end: '10:00' }] }, 0, ['Lundi', '10 h 15', '10 h']],
    [{ recesses: [{ start: '08:15', end: '08:45' }] }, 0, ['Lundi', '8 h 15', '8 h 45', '8 h 30']],
    [{ recesses: [{ start: '16:20', end: '16:35' }] }, 0, ['Lundi', '16 h 35', '16 h 30']],
    [{ lunch: { start: '13:30', end: '11:30' } }, 'lunch', ['Lundi', '13 h 30', '11 h 30']],
    [{ recesses: [{ start: '10:10', end: '10:25' }, { start: '10:00', end: '10:15' }] }, 0,
      ['Lundi', '10 h 10', '10 h 25', '10 h 15']],
    [{ recesses: [{ start: '13:20', end: '13:35' }] }, 0, ['Lundi', '13 h 20', '11 h 30', '13 h 30']],
    [{ recesses: [{ start: '12:00', end: '12:15' }] }, 0, ['Lundi', '12 h', '11 h 30']],
  ]
  for (const [change, field, words] of cases) {
    const problem = check(change)
    expect(problem?.field, JSON.stringify(change)).toBe(field)
    for (const word of words) expect(problem?.text.replaceAll('\u00a0', ' ')).toContain(word)
  }
  // Deux pauses consécutives et une pause au bord de la journée sont admises.
  expect(check({ recesses: [{ start: '08:30', end: '08:45' }, { start: '11:15', end: '11:30' }, { start: '13:30', end: '13:45' }] })).toBeUndefined()
})

test('ranger les récréations par heure à l’enregistrement', () => {
  const { setHours } = module()
  const [first, second] = full.recesses
  expect(setHours(cp(), ['monday'], { ...full, recesses: [second!, first!] }).hours).toEqual({ monday: full })
})

test('avancer la récréation de CP A sans toucher CP B, les périodes ni les grilles', () => {
  const { setHours } = module()
  const b = cp({ id: 2, name: 'CP B', hours: week })
  const before = year([cp({ hours: week }), b])
  const copy = structuredClone(before)
  const earlier = { ...full, recesses: [{ start: '09:50', end: '10:05' }, full.recesses[1]!] }
  const after = putClass(before, setHours(before.classes[0]!, ['monday'], earlier))
  expect(after).toEqual({ ...copy, classes: [cp({ hours: { ...week, monday: earlier } }), b] })
  expect(before).toEqual(copy)
})

test('relire les horaires et les fichiers antérieurs, refuser un horaire invalide', () => {
  const saved = year([cp({ hours: { monday: full, wednesday: morning } })])
  expect(decode(file([saved]), 'fictif')).toEqual([saved])
  const old = year([cp()])
  expect(decode(file([old]), 'fictif')).toEqual([old])
  for (const hours of [
    null, [], 'lundi', { sunday: full }, { monday: null }, { monday: { ...full, recesses: undefined } },
    { monday: { ...full, start: '8h30' } }, { monday: { ...full, end: '24:30' } }, { monday: { ...full, end: '08:00' } },
    { monday: { ...full, recesses: [null] } }, { monday: { ...full, lunch: null } },
    { monday: { ...full, recesses: [{ start: '12:00', end: '12:15' }] } },
  ])
    expect(() => decode(file([{ ...old, classes: [{ ...cp(), hours }] }]), 'fictif'), JSON.stringify(hours)).toThrow()
})

test('supprimer une classe qui n’a que des horaires, archiver celle qui a une grille', () => {
  const hours = { monday: full }
  const only = year([cp({ grid: [], hours })])
  expect(retireClass(only, 1).classes).toEqual([])
  expect(removable(retireClass({ ...only, periods: [] }, 1))).toBe(true)
  const linked = cp({ hours })
  expect(retireClass(year([linked]), 1).classes).toEqual([{ ...linked, archived: true }])
})
