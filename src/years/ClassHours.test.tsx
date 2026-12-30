import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import { Classes } from './Classes'
import type { Classroom, ClassSchedule, Weekday, Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./ClassHours')>('./ClassHours.tsx', { eager: true })
const full = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const morning = { start: '08:30', end: '11:45', recesses: [{ start: '10:00', end: '10:15' }] }
const four: Weekday[] = ['monday', 'tuesday', 'thursday', 'friday']
const week: ClassSchedule = { days: four, week: full }
const mixed: ClassSchedule = { days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], week: full, custom: { wednesday: morning } }
const cp = (hours?: ClassSchedule): Classroom => ({ id: 1, name: 'CP A', archived: false, grid: [], hours })
const year = (classroom: Classroom): Year => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-11-09', end: '2026-11-20', archived: false, periods: [],
  classes: [classroom], activeClass: 1,
})
// Texte lu par l’enseignant, sans balises ni espaces insécables.
const text = (html: string) =>
  Array.from(html.matchAll(/>([^<]+)/g), (part) => part[1]).join(' ').replace(/[\s\u00a0]+/g, ' ')
function render(classroom: Classroom, form?: 'week' | Weekday) {
  const found = modules['./ClassHours.tsx']
  assert.isDefined(found)
  const { ClassHours } = found
  return renderToStaticMarkup(
    <Theme>
      <ClassHours
        year={year(classroom)} classroom={classroom} form={form} busy={false}
        onOpen={() => {}} onChange={() => {}} onBack={() => {}}
      />
    </Theme>,
  )
}
const checked = (html: string) => html.match(/type="checkbox"[^>]*checked/g)?.length

test('commencer par les horaires de la semaine, avec quatre jours cochés sur six', () => {
  const html = render(cp())
  for (const part of ['Horaires · CP A', 'Renseigner les horaires de la semaine', 'Mercredi', 'Samedi', 'Retour aux classes'])
    expect(text(html)).toContain(part)
  expect(html.match(/type="checkbox"/g)).toHaveLength(6)
  expect(checked(html)).toBe(4)
  expect(text(html)).not.toMatch(/Dimanche|Personnaliser|matin/)
})

test('afficher le volume de la semaine et de l’année, jour férié déduit', () => {
  const html = text(render(cp(mixed)))
  // Deux semaines, moins le mercredi 11 novembre.
  expect(html).toContain('25 h par semaine')
  expect(html).toContain('47 h dans l’année')
  expect(html).toContain('9 jours')
})

test('distinguer le jour personnalisé des jours qui suivent la semaine', () => {
  const html = text(render(cp(mixed)))
  for (const part of [
    'De 8 h 30 à 16 h 30 · 5 h 30 disponibles', 'Récréations de 10 h à 10 h 15 et de 15 h à 15 h 15',
    'Pause méridienne de 11 h 30 à 13 h 30', 'Modifier les horaires de la semaine', 'Personnaliser les horaires du lundi',
    'Personnalisé', 'De 8 h 30 à 11 h 45 · 3 h disponibles', 'Modifier les horaires du mercredi',
    'Reprendre les horaires de la semaine le mercredi', 'Non travaillé',
  ]) expect(html).toContain(part)
  expect(html).not.toContain('Personnaliser les horaires du mercredi')
  expect(html).not.toContain('Personnaliser les horaires du samedi')
  expect(html).not.toContain('Recopier')
})

test('ouvrir la saisie à la place de la carte, sans autre action concurrente', () => {
  const common = render(cp(mixed), 'week')
  expect(common).toContain('card-form')
  for (const value of ['08:30', '16:30', '10:15', '11:30']) expect(common).toContain('value="' + value + '"')
  expect(text(common)).toContain('Le mercredi garde ses horaires personnalisés.')
  expect(text(common)).toContain('5 h 30 disponibles hors pauses')
  expect(text(common)).not.toMatch(/Personnaliser |Reprendre|Retour aux classes/)
  // Un jour part des horaires de la semaine.
  const day = render(cp(week), 'friday')
  expect(day).toContain('value="16:30"')
  expect(text(day)).toContain('Enregistrer les horaires du vendredi')
})

test('afficher le total sur la carte de la classe, après la création de l’année seulement', () => {
  const show = (classroom: Classroom, onHours?: () => void) => text(renderToStaticMarkup(
    <Theme>
      <Classes
        year={year(classroom)} hidden={false} busy={false} creating={!onHours}
        onEdit={() => {}} onChange={() => {}} onHours={onHours}
      />
    </Theme>,
  ))
  expect(show(cp(), () => {})).toContain('Horaires à renseigner')
  expect(show(cp({ days: four }), () => {})).toContain('Horaires à renseigner')
  expect(show(cp(week), () => {})).toContain('22 h par semaine')
  expect(show(cp(week), () => {})).toContain('Régler les horaires de CP A')
  expect(show(cp())).not.toMatch(/horaires/i)
})

test('annoncer que les périodes suivent les horaires de la classe', () => {
  const html = text(render(cp(week)))
  expect(html).toContain('Les périodes de cette classe suivent ces horaires')
  expect(html).not.toContain('ne changent pas')
})
