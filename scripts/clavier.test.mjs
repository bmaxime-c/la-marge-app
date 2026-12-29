import { expect, test } from 'vitest'
import { clavierValide } from './revue.mjs'

test('une seule exécution clavier réussie est requise', () => {
  const ok = { name: 'clavier', conclusion: 'success' }
  expect(clavierValide([ok])).toBe(true)
  for (const runs of [[], [ok, ok], [{ ...ok, name: 'check' }], [{ ...ok, conclusion: null }], [{ ...ok, conclusion: 'failure' }]]) {
    expect(clavierValide(runs)).toBe(false)
  }
})
