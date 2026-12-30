import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
const modules = import.meta.glob<typeof import('./Choices')>('./Choices.tsx', { eager: true })

test('proposer un choix unique sous sa légende, le choix courant coché', () => {
  const Choices = modules['./Choices.tsx']?.Choices
  assert.isDefined(Choices)
  const html = renderToStaticMarkup(
    <Choices legend="Teinte" name="teinte" value="b" onChange={() => {}} options={[['a', 'Une'], ['b', 'Deux']]} />,
  )
  expect(html).toContain('<legend>Teinte</legend>')
  expect(html.match(/type="radio" name="teinte"/g)).toHaveLength(2)
  expect(html).toMatch(/checked="" value="b"\/>Deux/)
})
