import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'

test('la compilation de prévisualisation est accessible sans modifier le build produit', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'))
  expect(scripts.preview).toBe('node scripts/preview.mjs')
  expect(scripts.build).not.toContain('preview')
})
