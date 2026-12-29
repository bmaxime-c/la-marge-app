import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Select')>('./Select.tsx', { eager: true })

test('nommer une liste native par son libellé visible et transmettre ses attributs', () => {
  const Select = modules['./Select.tsx']?.Select
  assert.isDefined(Select)
  const html = render(
    <Select label="Académie" required defaultValue="Lyon" aria-invalid data-focus="academy">
      <option>Lille</option>
      <option>Lyon</option>
    </Select>,
  )
  expect(html).toMatch(/^<label class="select">Académie<select[^>]*>.*<\/select><\/label>$/)
  for (const attribute of ['required=""', 'aria-invalid="true"', 'data-focus="academy"']) expect(html).toContain(attribute)
  expect(html).toMatch(/<option selected="">Lyon/)
})
