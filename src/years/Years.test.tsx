import { renderToStaticMarkup as render } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Theme } from '../Theme'
import { ConflictActions, Details, Editor, Years } from './Years'
const year = {
  id: 2,
  name: '2026-2027',
  academy: 'Lyon',
  start: '2026-09-01',
  end: '2027-07-02',
  classes: [{ id: 1, name: 'CE1', archived: false, grid: [] }],
  periods: [{ start: '2026-08-31', end: '2026-09-15' }],
  archived: false,
}
test('expliquer la compatibilité', () => expect(render(<Years />)).toContain('Chrome ou Edge'))
test('offrir le calendrier, la Corse et les corrections manuelles', () => {
  const html = render(
    <Theme>
      <Editor year={year} />
    </Theme>,
  )
  for (const label of ['Corse', 'Intitulé', 'Rentrée', 'Dernier jour', 'Proposer les dates'])
    expect(html).toContain(label)
  expect(html).not.toContain('Guadeloupe')
})
test('distinguer les doublons et signaler la période hors limites', () => {
  const html = render(<Details year={year} />)
  for (const value of ['n° 2', 'Lyon', '01/09/2026', '31/08/2026', 'à corriger'])
    expect(html).toContain(value)
})

test('applique le contour de focus partagé aux trois champs de saisie', () => {
  const html = render(<Theme><Editor year={year} /></Theme>)
  expect(html.match(/<input\b[^>]*\bmantine-focus-always\b/g) ?? []).toHaveLength(3)
})

test('proposer une copie ou un rechargement explicite après conflit', () => {
  const html = render(
    <Theme><ConflictActions busy={false} copy={() => {}} reload={() => {}} /></Theme>,
  )
  expect(html).toContain('Conserver une copie')
  expect(html).toContain('Abandonner mes modifications')
})
