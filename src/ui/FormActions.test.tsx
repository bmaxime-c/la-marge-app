import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./FormActions')>('./FormActions.tsx', { eager: true })

test('proposer la validation puis l’annulation d’un formulaire', () => {
  const FormActions = modules['./FormActions.tsx']?.FormActions
  assert.isDefined(FormActions)
  const html = render(<Theme><FormActions submit="Enregistrer" onCancel={() => {}} /></Theme>)
  expect(html).toMatch(/type="submit"[\s\S]*Enregistrer[\s\S]*type="button"[\s\S]*Annuler/)
})
