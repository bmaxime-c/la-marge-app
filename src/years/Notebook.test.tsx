import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Notebook')>('./Notebook.tsx', { eager: true })

test('sans accès possible à un dossier, expliquer pourquoi et ne proposer que la déconnexion', () => {
  const Notebook = modules['./Notebook.tsx']?.Notebook
  assert.isDefined(Notebook)
  const html = renderToStaticMarkup(
    <Theme>
      <Notebook owner="A" heading={{ current: null }} status={{ current: null }} busy={false} onLogout={() => {}}>
        Compte
      </Notebook>
    </Theme>,
  )
  expect(html).toContain('Chrome ou Edge')
  expect(html).toContain('Se déconnecter')
  expect(html).not.toContain('Année et classes')
  expect(html).not.toContain('Choisir mon dossier')
})
