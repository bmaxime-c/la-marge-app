import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test, vi } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Notebook')>('./Notebook.tsx', { eager: true })
function module() {
  const found = modules['./Notebook.tsx']
  assert.isDefined(found)
  return found
}
const render = (node: React.ReactNode) => renderToStaticMarkup(<Theme>{node}</Theme>)
const without = (html: string) => expect(html).not.toMatch(/dossier|clé USB|fichier|Aucune année|Créer une année/i)

test('annoncer le chargement sans proposer de créer une année', () => {
  const { Notebook } = module()
  const store = { load: () => new Promise<never>(() => {}), save: vi.fn(), remove: vi.fn() }
  const html = render(<Notebook store={store} status={{ current: null }} />)
  expect(html).toContain('role="status"')
  expect(html).toContain('Chargement')
  without(html)
})

test('annoncer un chargement échoué et proposer de réessayer', () => {
  const { LoadProblem } = module()
  assert.isFunction(LoadProblem)
  const html = render(<LoadProblem problem="unreachable" retry={() => {}} />)
  expect(html).toContain('role="alert"')
  expect(html).toContain('connexion Internet')
  expect(html).toContain('Réessayer')
  without(html)
})

test('signaler une donnée illisible sans la présenter comme vide', () => {
  const { LoadProblem } = module()
  assert.isFunction(LoadProblem)
  const html = render(<LoadProblem problem="invalid" retry={() => {}} />)
  expect(html).toContain('role="alert"')
  expect(html).toContain('illisible')
  expect(html).toContain('Rien n’a été modifié')
  without(html)
})
