import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./duration')>('./duration.ts', { eager: true })

test.each([
  [0, '0\u00a0min'], [45, '45\u00a0min'], [60, '1\u00a0h'], [65, '1\u00a0h\u00a005'], [70, '1\u00a0h\u00a010'],
  [1440, '24\u00a0h'], [51840, '864\u00a0h'],
])('écrire %i minutes sans coupure de ligne', (minutes, text) => {
  const duration = modules['./duration.ts']?.duration
  assert.isDefined(duration)
  expect(duration(minutes)).toBe(text)
})
