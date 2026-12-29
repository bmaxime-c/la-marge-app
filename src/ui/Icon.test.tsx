import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Icon')>('./Icon.tsx', { eager: true })

test('nommer un bouton icône pour tous et masquer son dessin aux lecteurs d’écran', () => {
  const found = modules['./Icon.tsx']
  assert.isDefined(found)
  const { IconButton } = found
  const html = render(<Theme><IconButton icon="pencil" label="Modifier CP A" onClick={() => {}} /></Theme>)
  expect(html).toMatch(/<button[^>]*type="button"[^>]*>/)
  expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
  expect(html).toContain('Modifier CP A')
})
