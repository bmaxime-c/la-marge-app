import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import type { Classroom } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./ClassHours')>('./ClassHours.tsx', { eager: true })
const full = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const monday: Classroom = { id: 1, name: 'CP A', archived: false, grid: [], hours: { monday: full } }
const week = { monday: full, tuesday: full, thursday: full, friday: full }
function render(classroom: Classroom, open?: { day: 'monday' | 'tuesday' | 'wednesday'; copy: boolean }) {
  const found = modules['./ClassHours.tsx']
  assert.isDefined(found)
  const { ClassHours } = found
  return renderToStaticMarkup(
    <Theme><ClassHours classroom={classroom} open={open} busy={false} onOpen={() => {}} onChange={() => {}} /></Theme>,
  ).replaceAll('\u00a0', ' ')
}

test('annoncer un total provisoire et les jours à renseigner', () => {
  const html = render(monday)
  for (const text of [
    'Horaires habituels · CP A', 'Total provisoire · 5 h 30', 'mardi, jeudi et vendredi',
    'de 8 h 30 à 16 h 30', 'Modifier les horaires du lundi', 'Renseigner les horaires du mardi',
    'Recopier les horaires du lundi',
  ]) expect(html).toContain(text)
  expect(html).not.toContain('mercredi')
})

test('annoncer le total complet, puis provisoire avec le mercredi matin', () => {
  expect(render({ ...monday, hours: week })).toContain('Total de la semaine · 22 h')
  const html = render({ ...monday, wednesday: true, hours: week })
  expect(html).toContain('Total provisoire · 22 h')
  expect(html).toContain('Renseigner les horaires du mercredi matin')
})

test('retrouver les heures et les pauses à modifier', () => {
  const html = render(monday, { day: 'monday', copy: false })
  for (const text of [
    'Horaires du lundi', 'value="08:30"', 'value="16:30"', 'value="10:15"', 'value="11:30"',
    'Retirer la récréation 2', 'Ajouter une récréation', '5 h 30 disponibles',
  ]) expect(html).toContain(text)
})

test('annoncer les jours remplacés avant la copie et exclure le mercredi', () => {
  const html = render({ ...monday, wednesday: true, hours: { monday: full, tuesday: full } }, { day: 'monday', copy: true })
  expect(html).toContain('Mardi · remplace de 8 h 30 à 16 h 30')
  expect(html).toContain('Jeudi · à renseigner')
  expect(html).not.toMatch(/mercredi/i)
})
