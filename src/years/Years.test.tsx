import { renderToStaticMarkup as render } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Theme } from '../Theme'
import { ConflictActions, Details } from './Years'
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
test('distinguer les doublons et signaler la période hors limites', () => {
  const html = render(<Details year={year} />)
  for (const value of ['n° 2', 'Lyon', '01/09/2026', '31/08/2026', 'à corriger'])
    expect(html).toContain(value)
})

test('après un conflit, ne proposer que le rechargement explicite', () => {
  const html = render(
    <Theme><ConflictActions busy={false} reload={() => {}} /></Theme>,
  )
  expect(html).not.toContain('Conserver une copie')
  expect(html).not.toContain('dossier')
  expect(html).toContain('Abandonner mes modifications et recharger')
})
