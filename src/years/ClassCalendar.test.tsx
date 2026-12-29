import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import { Editor } from './Years'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./ClassCalendar')>('./ClassCalendar.tsx', { eager: true })
function module() {
  const found = modules['./ClassCalendar.tsx']
  assert.isDefined(found)
  return found
}
const year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
  classes: [{
    id: 1, name: 'CP A', archived: false, grid: [], wednesday: true,
    exceptions: [{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }],
  }],
  activeClass: 1,
  holidays: [{ name: 'Vacances de la Toussaint', start: '2026-10-17', end: '2026-11-01' }],
}

test('distinguer en texte les jours de classe des jours sans cours', () => {
  const { ClassCalendar } = module()
  const html = render(
    <Theme><ClassCalendar year={year} classroom={year.classes[0]!} month="2026-11" busy={false} onChange={() => {}} /></Theme>,
  )
  for (const text of [
    'Calendrier · CP A', 'Travailler le mercredi matin', 'Armistice de 1918',
    'Rétablir le mardi 3 novembre 2026', 'Rétablir le samedi 7 novembre 2026',
  ]) expect(html).toContain(text)
  expect(html).toMatch(/type="checkbox"[^>]*checked/)
})

test('annoncer les vacances et la reprise, ou comment les ajouter', () => {
  const { Holidays } = module()
  const html = render(<Holidays year={year} />)
  expect(html).toContain('Vacances de la Toussaint')
  expect(html).toContain('reprise le lundi 2 novembre 2026')
  expect(render(<Holidays year={{ ...year, holidays: [] }} />)).toContain('Aucunes vacances')
})

test('corriger, retirer et ajouter des vacances à la main', () => {
  const html = render(<Theme><Editor year={year} /></Theme>)
  for (const text of [
    'Premier jour sans classe', 'Dernier jour sans classe', 'value="2026-10-17"', 'value="2026-11-01"',
    'Retirer Vacances de la Toussaint', 'Ajouter des vacances',
  ]) expect(html).toContain(text)
})
