import { assert, expect, test } from 'vitest'
import { putClass, removable, retireClass, type Classroom, type DayHours, type Weekday, type Year } from './model'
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
const four: Weekday[] = ['monday', 'tuesday', 'thursday', 'friday']
const five: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
const week = { days: four, week: full }
const year = (classes: Classroom[], change: Partial<Year> = {}): Year => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
  periods: [{ start: '2026-09-01', end: '2026-10-16' }], classes, activeClass: 1, ...change,
})
// Le rejeu TDD charge aussi cette suite sur main, avant l’existence de `isYear`.
const model = import.meta.glob<typeof import('./model')>('./model.ts', { eager: true })
function valid(year: unknown) {
  const check = model['./model.ts']?.isYear
  assert.isDefined(check)
  return check(year)
}

test('régler une seule fois la semaine, du lundi au vendredi sans mercredi', () => {
  const { available, setWeek, weekMinutes, workdays } = module()
  assert.isFunction(setWeek)
  expect(available(full)).toBe(330)
  expect(workdays(cp())).toEqual(four)
  expect(weekMinutes(cp())).toBe(0)
  const set = setWeek(cp(), full)
  expect(set.hours).toEqual(week)
  expect(weekMinutes(set)).toBe(1320)
})

test('cocher le mercredi, le personnaliser puis reprendre les horaires de la semaine', () => {
  const { dayHours, setDay, setWeek, toggleWorkday, weekMinutes } = module()
  assert.isFunction(toggleWorkday)
  const checked = toggleWorkday(cp({ hours: week }), 'wednesday')
  expect(checked.hours).toEqual({ days: five, week: full })
  expect(weekMinutes(checked)).toBe(1650)
  const custom = setDay(checked, 'wednesday', morning)
  expect(dayHours(custom, 'wednesday')).toEqual(morning)
  expect(weekMinutes(custom)).toBe(1500)
  // La semaine change, le jour personnalisé reste.
  const shorter = setWeek(custom, { ...full, end: '16:00' })
  expect(dayHours(shorter, 'monday')?.end).toBe('16:00')
  expect(dayHours(shorter, 'wednesday')).toEqual(morning)
  expect(setDay(custom, 'wednesday')).toEqual(checked)
  // Un jour décoché garde ses horaires pour plus tard.
  const off = toggleWorkday(custom, 'wednesday')
  expect(dayHours(off, 'wednesday')).toBeUndefined()
  expect(weekMinutes(off)).toBe(1320)
  expect(toggleWorkday(off, 'wednesday')).toEqual(custom)
  expect(toggleWorkday(cp(), 'saturday').hours).toEqual({ days: [...four, 'saturday'] })
})

test('compter les jours et les heures de l’année sans vacances, fériés ni jours décochés', () => {
  const { volume } = module()
  assert.isFunction(volume)
  const mine = cp({ hours: { days: five, week: full, custom: { wednesday: morning } } })
  const y = year([mine])
  expect(volume(y, mine, '2026-11-16', '2026-11-22')).toEqual({ days: 5, minutes: 1500 })
  // Le mercredi 11 novembre est férié.
  expect(volume(y, mine, '2026-11-09', '2026-11-15')).toEqual({ days: 4, minutes: 1320 })
  const short = { ...y, start: '2026-10-12', end: '2026-11-13', holidays: [{ name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' }] }
  expect(volume(short, mine)).toEqual({ days: 14, minutes: 1500 + 1500 + 1320 })
  expect(volume({ ...short, publicHolidays: [] }, mine)).toEqual({ days: 15, minutes: 4500 })
  expect(volume(short, cp())).toEqual({ days: 0, minutes: 0 })
})

test('refuser les heures incohérentes en nommant le jour et les heures', () => {
  const { dayError } = module()
  const check = (change: Partial<DayHours>) => dayError('lundi', { ...full, ...change })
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
  const { setDay, setWeek } = module()
  assert.isFunction(setWeek)
  const [first, second] = full.recesses
  const mixed = { ...full, recesses: [second!, first!] }
  expect(setWeek(cp(), mixed).hours?.week).toEqual(full)
  expect(setDay(cp(), 'monday', mixed).hours?.custom).toEqual({ monday: full })
})

test('avancer la récréation de CP A sans toucher CP B, les périodes ni les grilles', () => {
  const { setWeek } = module()
  assert.isFunction(setWeek)
  const b = cp({ id: 2, name: 'CP B', hours: week })
  const before = year([cp({ hours: week }), b])
  const copy = structuredClone(before)
  const earlier = { ...full, recesses: [{ start: '09:50', end: '10:05' }, full.recesses[1]!] }
  const after = putClass(before, setWeek(before.classes[0]!, earlier))
  expect(after).toEqual({ ...copy, classes: [cp({ hours: { days: four, week: earlier } }), b] })
  expect(before).toEqual(copy)
})

test('accepter des horaires enregistrés ou absents, refuser un horaire invalide', () => {
  expect(valid(year([cp({ hours: { days: five, week: full, custom: { wednesday: morning } } })]))).toBe(true)
  const old = year([cp()])
  expect(valid(old)).toBe(true)
  for (const hours of [
    null, [], 'lundi', { sunday: full }, { monday: { ...full, end: '08:00' } }, { monday: null }, { days: [] }, { days: ['sunday'] }, { days: ['monday', 'monday'] }, { days: four, week: null },
    { days: four, week: { ...full, recesses: undefined } }, { days: four, week: { ...full, start: '8h30' } },
    { days: four, week: { ...full, end: '24:30' } }, { days: four, week: { ...full, end: '08:00' } },
    { days: four, week: { ...full, recesses: [null] } }, { days: four, week: { ...full, lunch: null } },
    { days: four, week: { ...full, recesses: [{ start: '12:00', end: '12:15' }] } },
    { days: four, week: full, custom: null }, { days: four, week: full, custom: { sunday: full } },
    { days: four, week: full, custom: { monday: { ...full, end: '08:00' } } },
  ])
    expect(valid({ ...old, classes: [{ ...cp(), hours }] }), JSON.stringify(hours)).toBe(false)
})

test('supprimer une classe qui n’a que des horaires, archiver celle qui a une grille', () => {
  const hours = week
  const only = year([cp({ grid: [], hours })])
  expect(retireClass(only, 1).classes).toEqual([])
  expect(removable(retireClass({ ...only, periods: [] }, 1))).toBe(true)
  const linked = cp({ hours })
  expect(retireClass(year([linked]), 1).classes).toEqual([{ ...linked, archived: true }])
})

// Journée de l’exemple de LM-005 : début à 8 h 30, récréation de 10 h à 10 h 20.
const example: DayHours = { start: '08:30', end: '16:30', recesses: [{ start: '10:00', end: '10:20' }] }
function timetable(day: DayHours, lessons: number[][]) {
  const compute = module().timetable
  assert.isFunction(compute)
  return compute(day, lessons)
}
// Horaires et dépassement de chaque cours d’une plage.
const times = ({ lessons }: ReturnType<typeof timetable>[number]) =>
  lessons.map(({ start, end, overflow }) => [start, end, overflow])

test('C1 · enchaîner les cours et reprendre après la récréation', () => {
  const [before, after] = timetable(example, [[30, 60], [10]])
  expect(times(before!)).toEqual([['08:30', '09:00', 0], ['09:00', '10:00', 0]])
  expect(times(after!)).toEqual([['10:20', '10:30', 0]])
  expect([before!.overflow, after!.overflow]).toEqual([0, 0])
})

test('C2 · signaler cinq minutes de dépassement sans déplacer la reprise', () => {
  const [before, after] = timetable(example, [[35, 60], [10]])
  expect(times(before!)).toEqual([['08:30', '09:05', 0], ['09:05', '10:05', 5]])
  expect(before!.overflow).toBe(5)
  expect(times(after!)).toEqual([['10:20', '10:30', 0]])
})

test('C3 · additionner les dépassements des cours qui se suivent', () => {
  const [before] = timetable(example, [[60, 45, 15]])
  expect(times(before!)).toEqual([['08:30', '09:30', 0], ['09:30', '10:15', 15], ['10:15', '10:30', 30]])
  expect(before!.overflow).toBe(30)
})

test('C4 · traiter la pause méridienne et la fin de journée comme une récréation', () => {
  const slots = timetable(full, [[], [80], [], [65, 20]])
  expect(slots.map(({ start, end }) => [start, end])).toEqual([
    ['08:30', '10:00'], ['10:15', '11:30'], ['13:30', '15:00'], ['15:15', '16:30'],
  ])
  // Le deuxième créneau bute sur la pause méridienne.
  expect(times(slots[1]!)).toEqual([['10:15', '11:35', 5]])
  expect(slots[1]!.overflow).toBe(5)
  expect(slots[2]).toMatchObject({ start: '13:30', lessons: [] })
  // Le dernier bute sur la fin de journée.
  expect(times(slots[3]!)).toEqual([['15:15', '16:20', 0], ['16:20', '16:40', 10]])
  expect(slots[3]!.overflow).toBe(10)
})

test('C5 · donner le temps qui reste à planifier', () => {
  const state = (lessons: number[]) => {
    const { remaining, overflow } = timetable(example, [lessons])[0]!
    return { remaining, overflow }
  }
  expect(state([30, 45])).toEqual({ remaining: 15, overflow: 0 })
  expect(state([])).toEqual({ remaining: 90, overflow: 0 })
  expect(state([30, 60])).toEqual({ remaining: 0, overflow: 0 })
  expect(state([120])).toEqual({ remaining: 0, overflow: 30 })
  // Une plage sans aucun cours transmis reste à planifier en entier.
  expect(timetable(example, [])[1]).toMatchObject({ remaining: 370, overflow: 0, lessons: [] })
})

test('C6 · recalculer la seule plage dont les durées ou l’ordre changent', () => {
  const initial = timetable(example, [[30, 60], [10, 20]])
  const longer = timetable(example, [[40, 60], [10, 20]])
  expect(times(longer[0]!)).toEqual([['08:30', '09:10', 0], ['09:10', '10:10', 10]])
  expect(longer[1]).toEqual(initial[1])
  const swapped = timetable(example, [[60, 30], [10, 20]])
  expect(times(swapped[0]!)).toEqual([['08:30', '09:30', 0], ['09:30', '10:00', 0]])
  expect(swapped[1]).toEqual(initial[1])
})

test('C7 · suivre les bornes propres à un jour personnalisé', () => {
  const { dayHours } = module()
  const classroom = cp({ hours: { days: five, week: full, custom: { wednesday: morning } } })
  const slots = timetable(dayHours(classroom, 'wednesday')!, [[90], [100]])
  expect(slots.map(({ start, end }) => [start, end])).toEqual([['08:30', '10:00'], ['10:15', '11:45']])
  expect(slots[1]!.overflow).toBe(10)
})

test('ignorer une plage sans durée et ranger les pauses par heure', () => {
  const day: DayHours = {
    start: '08:30', end: '12:00',
    // Récréation au début, deux pauses collées, saisies dans le désordre.
    recesses: [{ start: '10:15', end: '10:30' }, { start: '08:30', end: '08:45' }, { start: '10:00', end: '10:15' }],
  }
  const copy = structuredClone(day)
  const slots = timetable(day, [[75], [90]])
  expect(day).toEqual(copy)
  expect(slots.map(({ start, end, remaining }) => [start, end, remaining])).toEqual([
    ['08:45', '10:00', 0], ['10:30', '12:00', 0],
  ])
})
