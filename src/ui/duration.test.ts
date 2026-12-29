import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./duration')>('./duration.ts', { eager: true })

test('écrire une durée comme un enseignant, sans la couper en fin de ligne', () => {
  const found = modules['./duration.ts']
  assert.isDefined(found)
  expect([330, 1320, 605, 45, 0].map(found.duration)).toEqual(
    ['5\u00a0h\u00a030', '22\u00a0h', '10\u00a0h\u00a005', '45\u00a0min', '0\u00a0min'],
  )
})
