import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
const modules = import.meta.glob<typeof import('./Feedback')>('./Feedback.tsx', { eager: true })
function api() {
  const module = modules['./Feedback.tsx']
  assert.isDefined(module)
  return module
}
const render = (node: React.ReactNode) => renderToStaticMarkup(<Theme>{node}</Theme>)

test('annoncer l’état, proposer de réessayer après un échec', () => {
  const { SaveFeedback } = api()
  const props = { status: 'Échec', pending: false, retry: () => {}, reload: () => {} }
  expect(render(<SaveFeedback {...props} status="Enregistré" />)).not.toContain('<button')
  const failed = render(<SaveFeedback {...props} failed />)
  expect(failed).toContain('<p role="status">Échec</p>')
  expect(failed).toContain('Réessayer l’enregistrement')
})

test('après un conflit, proposer seulement de recharger', () => {
  const html = render(api().SaveFeedback({ status: 'Conflit', pending: false, failed: true, conflict: true, retry: () => {}, reload: () => {} }))
  expect(html).toContain('Abandonner mes modifications et recharger')
  expect(html).not.toContain('Réessayer')
})

test('signaler un chargement échoué', () => {
  const html = render(api().LoadProblem({ message: 'Chargement impossible.', retry: () => {} }))
  expect(html).toContain('<p role="alert">Chargement impossible.</p>')
  expect(html).toContain('Réessayer')
})
