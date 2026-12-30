import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création des modules.
const cards = import.meta.glob<typeof import('./Card')>('./Card.tsx', { eager: true })
const notes = import.meta.glob<typeof import('./Note')>('./Note.tsx', { eager: true })

test('présenter un élément dans une carte, avec ses détails et ses actions', () => {
  const found = cards['./Card.tsx']
  assert.isDefined(found)
  const { Card } = found
  const html = render(<Card icon="people" title="CP A" details={['24 places', undefined]} active><button>Agir</button></Card>)
  expect(html).toMatch(/data-active="true"[\s\S]*aria-hidden="true"[\s\S]*<strong>CP A<\/strong><span>24 places<\/span><\/div><button>/)
  expect(render(<Card icon="people" title="CP B" />)).not.toContain('data-active')
})

test('donner un conseil lisible, ou l’annoncer comme un état', () => {
  const found = notes['./Note.tsx']
  assert.isDefined(found)
  const { Note } = found
  expect(render(<Note>Un conseil</Note>)).toMatch(/<svg[^>]*aria-hidden="true"[\s\S]*Un conseil/)
  expect(render(<Note>Un conseil</Note>)).not.toContain('role=')
  expect(render(<Note role="status" icon="check" good>Trouvé</Note>)).toMatch(/role="status"[\s\S]*Trouvé/)
})

test('appliquer le contour de focus et l’annonce d’erreur à tout champ, sans réglage local', async () => {
  const { TextInput } = await import('@mantine/core')
  const html = render(<Theme><TextInput label="Nom" error="Indique un nom." /></Theme>)
  expect(html).toMatch(/<input[^>]*mantine-focus-always/)
  expect(html).toMatch(/role="alert"[^>]*>Indique un nom\./)
})

test('teinter la vignette et l’abréviation sans que la couleur porte seule le sens', async () => {
  const { Tile, Badge } = await import('./Card')
  assert.isFunction(Badge)
  expect(render(<Tile icon="subject" color="vert" />)).toContain('aria-hidden="true" data-color="vert"')
  expect(render(<Badge color="brun">EPS</Badge>)).toBe('<span class="badge" data-color="brun">EPS</span>')
})
