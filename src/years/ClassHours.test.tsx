import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import { Classes } from './Classes'
import type { Classroom, Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./ClassHours')>('./ClassHours.tsx', { eager: true })
const full = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const week = { monday: full, tuesday: full, thursday: full, friday: full }
const cp = (hours?: Classroom['hours']): Classroom => ({ id: 1, name: 'CP A', archived: false, grid: [], hours })
const year = (classroom: Classroom, wednesday?: boolean): Year => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
  classes: [classroom], activeClass: 1, wednesday,
})
// Texte lu par l’enseignant, sans balises ni espaces insécables.
const text = (html: string) =>
  html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ')
function render(classroom: Classroom, form?: { day: 'monday'; copy: boolean }, wednesday?: boolean) {
  const found = modules['./ClassHours.tsx']
  assert.isDefined(found)
  const { ClassHours } = found
  return renderToStaticMarkup(
    <Theme>
      <ClassHours
        year={year(classroom, wednesday)} classroom={classroom} form={form} busy={false}
        onOpen={() => {}} onChange={() => {}} onBack={() => {}}
      />
    </Theme>,
  )
}
const cards = (html: string) => html.match(/class="card"/g)?.length

test('présenter une carte par jour travaillé, avec un total provisoire', () => {
  const html = render(cp({ monday: full }))
  expect(cards(html)).toBe(4)
  for (const part of [
    'Horaires · CP A', 'Total provisoire · 5 h 30', 'mardi, jeudi et vendredi', 'De 8 h 30 à 16 h 30 · 5 h 30 disponibles',
    'Récréations de 10 h à 10 h 15 et de 15 h à 15 h 15', 'Pause méridienne de 11 h 30 à 13 h 30',
    'Modifier les horaires du lundi', 'Recopier les horaires du lundi', 'Renseigner les horaires du mardi', 'Retour aux classes',
  ]) expect(text(html)).toContain(part)
  expect(text(html)).not.toMatch(/mercredi/i)
})

test('n’ajouter la carte du mercredi matin que si l’année le prévoit', () => {
  expect(text(render(cp(week)))).toContain('Total de la semaine · 22 h')
  const html = render(cp(week), undefined, true)
  expect(cards(html)).toBe(5)
  expect(text(html)).toContain('Total provisoire · 22 h')
  expect(text(html)).toContain('Renseigner les horaires du mercredi matin')
})

test('remplacer la carte du jour par sa saisie, sans autre action concurrente', () => {
  const html = render(cp({ monday: full }), { day: 'monday', copy: false })
  expect(html).toContain('card-form')
  expect(cards(html)).toBe(3)
  for (const value of ['08:30', '16:30', '10:15', '11:30']) expect(html).toContain('value="' + value + '"')
  expect(text(html)).toContain('Retirer la récréation 2')
  expect(text(html)).toContain('5 h 30 disponibles hors pauses')
  expect(text(html)).not.toMatch(/Recopier|Renseigner|Retour aux classes/)
})

test('annoncer les jours remplacés avant la copie et exclure le mercredi', () => {
  const html = text(render(cp({ monday: full, tuesday: full }), { day: 'monday', copy: true }, true))
  expect(html).toContain('Mardi · remplace de 8 h 30 à 16 h 30')
  expect(html).toContain('Jeudi · à renseigner')
  expect(html).not.toContain('Mercredi matin · remplace')
  expect(render(cp({ monday: full }), { day: 'monday', copy: true }, true).match(/type="checkbox"/g)).toHaveLength(3)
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
  expect(show(cp({ monday: full }), () => {})).toContain('Horaires à compléter · 5 h 30')
  expect(show(cp(week), () => {})).toContain('22 h par semaine')
  expect(show(cp(week), () => {})).toContain('Régler les horaires de CP A')
  expect(show(cp())).not.toMatch(/horaires/i)
})
