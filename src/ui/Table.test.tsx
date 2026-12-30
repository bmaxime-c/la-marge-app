import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Table')>('./Table.tsx', { eager: true })

test('réserver une colonne nommée en fin de ligne aux actions', () => {
  const found = modules['./Table.tsx']
  assert.isDefined(found)
  const { ActionsHeader, ActionsCell } = found
  const html = renderToStaticMarkup(
    <Theme>
      <table><thead><tr><ActionsHeader /></tr></thead><tbody><tr><ActionsCell><button>Agir</button></ActionsCell></tr></tbody></table>
    </Theme>,
  )
  expect(html).toMatch(/<th scope="col" class="row-actions"><span[^>]*>Actions<\/span><\/th>/)
  expect(html).toContain('<td class="row-actions"><button>Agir</button></td>')
})
