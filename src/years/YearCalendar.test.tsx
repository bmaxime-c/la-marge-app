import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import { Editor, Years } from './Years'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./YearCalendar')>('./YearCalendar.tsx', { eager: true })
function module() {
  const found = modules['./YearCalendar.tsx']
  assert.isDefined(found)
  return found
}
const year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false, periods: [],
  classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }],
  activeClass: 1, wednesday: true,
  exceptions: [{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }],
  holidays: [{ name: 'Vacances de la Toussaint', start: '2026-10-17', end: '2026-11-01' }],
}
const nothing = () => {}

test('régler un seul calendrier pour toute l’année, sans nommer de classe', () => {
  const { YearCalendar } = module()
  const html = render(
    <Theme><YearCalendar year={year} month="2026-11" busy={false} onChange={nothing} onHolidays={nothing} onBack={nothing} /></Theme>,
  )
  for (const text of [
    'Calendrier · 2026-2027', 'communs à toutes les classes', 'Travailler le mercredi matin', 'Armistice de 1918',
    'reprise le lundi 2 novembre 2026', 'Modifier les vacances', 'Retour à l’année',
    'Rétablir le mardi 3 novembre 2026', 'Rétablir le samedi 7 novembre 2026',
  ]) expect(html).toContain(text)
  expect(html).toMatch(/type="checkbox"[^>]*checked/)
  expect(html).not.toContain('CP A')
})

test('placer le calendrier puis les classes sous l’année, et les autres années à part', () => {
  const html = render(
    <Theme>
      <Years owner="A" folder={{} as FileSystemDirectoryHandle} initial={[year, { ...year, id: 2, name: '2027-2028', start: '2099-09-01', end: '2100-07-02' }]}
        onMove={async () => ''} onFailure={nothing} />
    </Theme>,
  )
  const block = html.match(/<section[^>]*aria-label="Année 2026-2027"[\s\S]*?<\/section><\/section>/)?.[0] ?? ''
  expect(block).toMatch(/Calendrier de l’année[\s\S]*Régler le calendrier[\s\S]*Classes de l’année[\s\S]*Renommer CP A/)
  expect(block).not.toContain('2027-2028')
  expect(html.split('Autres années').at(-1)).toContain('Activer le n° 2')
})

test('annoncer les vacances et la reprise, ou comment les ajouter', () => {
  const { Holidays } = module()
  const html = render(<Holidays year={year} />)
  expect(html).toContain('Vacances de la Toussaint')
  expect(html).toContain('reprise le lundi 2 novembre 2026')
  expect(render(<Holidays year={{ ...year, holidays: [] }} />)).toContain('Aucunes vacances')
})

test('corriger, retirer, ajouter ou proposer les vacances depuis le calendrier', () => {
  const { HolidayEditor } = module()
  const html = render(<Theme><HolidayEditor year={year} busy={false} onSave={nothing} onCancel={nothing} /></Theme>)
  for (const text of [
    'Premier jour sans classe', 'Dernier jour sans classe', 'value="2026-10-17"', 'value="2026-11-01"',
    'Retirer Vacances de la Toussaint', 'Ajouter des vacances', 'Proposer les vacances du ministère',
  ]) expect(html).toContain(text)
  const editor = render(<Theme><Editor year={year} /></Theme>)
  expect(editor).toContain('Vacances de la Toussaint')
  expect(editor).not.toContain('Premier jour sans classe')
})
