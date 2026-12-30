import { assert, expect, test } from 'vitest'
import { decode, putClass, removable, retireClass, type Classroom, type DayHours, type Weekday, type Year } from './model'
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
const file = (years: unknown) => JSON.stringify({ version: 1, owner: 'fictif', years })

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

test('relire les horaires et les fichiers antérieurs, refuser un horaire invalide', () => {
  const saved = year([cp({ hours: { days: five, week: full, custom: { wednesday: morning } } })])
  expect(decode(file([saved]), 'fictif')).toEqual([saved])
  const old = year([cp()])
  expect(decode(file([old]), 'fictif')).toEqual([old])
  for (const hours of [
    null, [], 'lundi', { sunday: full }, { monday: { ...full, end: '08:00' } }, { monday: null }, { days: [] }, { days: ['sunday'] }, { days: ['monday', 'monday'] }, { days: four, week: null },
    { days: four, week: { ...full, recesses: undefined } }, { days: four, week: { ...full, start: '8h30' } },
    { days: four, week: { ...full, end: '24:30' } }, { days: four, week: { ...full, end: '08:00' } },
    { days: four, week: { ...full, recesses: [null] } }, { days: four, week: { ...full, lunch: null } },
    { days: four, week: { ...full, recesses: [{ start: '12:00', end: '12:15' }] } },
    { days: four, week: full, custom: null }, { days: four, week: full, custom: { sunday: full } },
    { days: four, week: full, custom: { monday: { ...full, end: '08:00' } } },
  ])
    expect(() => decode(file([{ ...old, classes: [{ ...cp(), hours }] }]), 'fictif'), JSON.stringify(hours)).toThrow()
})

test('convertir les horaires saisis jour par jour, sans rien perdre ni inventer', () => {
  const read = (hours: unknown, calendar: object, extra: object = {}) =>
    decode(file([{ ...year([]), ...calendar, classes: [{ ...cp(), ...extra, hours }] }]), 'fictif')[0]!.classes[0]!
  const same = { monday: full, tuesday: full, thursday: full, friday: full }
  const complete = { days: five, week: full, custom: { wednesday: morning } }
  // Le mercredi matin se lisait sur l’année, et d’abord sur la classe.
  expect(read({ ...same, wednesday: morning }, { wednesday: true }).hours).toEqual(complete)
  expect(read({ ...same, wednesday: morning }, {}, { wednesday: true }).hours).toEqual(complete)
  // Des horaires du mercredi non travaillé étaient gardés sans être comptés.
  expect(read({ ...same, wednesday: morning }, { wednesday: false }).hours).toEqual({ ...complete, days: four })
  // Les horaires les plus fréquents deviennent ceux de la semaine, les autres restent propres à leur jour.
  expect(read({ ...same, monday: morning }, {}).hours).toEqual({ days: four, week: full, custom: { monday: morning } })
  // Un jour resté à renseigner n’est pas coché : le total ne change pas.
  expect(read({ monday: full, friday: morning }, {}).hours)
    .toEqual({ days: ['monday', 'friday'], week: full, custom: { friday: morning } })
  expect(read({ wednesday: morning }, {}).hours).toEqual({ days: four, custom: { wednesday: morning } })
  expect(read({}, {})).toEqual(cp())
})

test('rouvrir tous les formats déjà écrits par l’application, y compris en aperçu', () => {
  const plain = { id: 1, name: 'CP A', archived: false, grid: ['lecture'] }
  const { activeClass: _, ...bare } = year([])
  const exceptions = [{ date: '2026-11-13', open: false }, { date: '2026-11-14', open: true }]
  const formats: [string, object][] = [
    ['classes réduites à leur nom', { ...bare, classes: ['CP A'] }],
    ['classes complètes', { ...bare, activeClass: 1, classes: [plain] }],
    ['calendrier par classe', { ...bare, activeClass: 1, classes: [{ ...plain, wednesday: true, exceptions }] }],
    ['calendrier par année', { ...bare, activeClass: 1, wednesday: true, exceptions, custom: true, classes: [plain] }],
    ['horaires et mercredi par classe', {
      ...bare, activeClass: 1, classes: [{ ...plain, wednesday: true, hours: { monday: full, wednesday: morning } }],
    }],
    ['horaires par jour, mercredi par année', {
      ...bare, activeClass: 1, wednesday: true, classes: [{ ...plain, hours: { monday: full, wednesday: morning } }],
    }],
    ['format actuel', { ...bare, activeClass: 1, publicHolidays: [], classes: [{ ...plain, hours: week }] }],
  ]
  for (const [name, stored] of formats) {
    let opened: Year[] = []
    expect(() => { opened = decode(file([stored]), 'fictif') }, name).not.toThrow()
    expect(opened[0]?.classes[0]?.name, name).toBe('CP A')
    // Réenregistré, le cahier se relit à l’identique.
    expect(decode(file(opened), 'fictif'), name).toEqual(opened)
  }
})

test('supprimer une classe qui n’a que des horaires, archiver celle qui a une grille', () => {
  const hours = week
  const only = year([cp({ grid: [], hours })])
  expect(retireClass(only, 1).classes).toEqual([])
  expect(removable(retireClass({ ...only, periods: [] }, 1))).toBe(true)
  const linked = cp({ hours })
  expect(retireClass(year([linked]), 1).classes).toEqual([{ ...linked, archived: true }])
})
