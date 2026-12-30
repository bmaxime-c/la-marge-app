import { afterEach, assert, expect, test, vi } from 'vitest'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./legacy')>('./legacy.ts', { eager: true })
afterEach(() => vi.unstubAllGlobals())

test('effacer l’accès au dossier gardé par le navigateur', () => {
  const forget = modules['./legacy.ts']?.forgetFolder
  assert.isDefined(forget)
  const deleteDatabase = vi.fn()
  vi.stubGlobal('indexedDB', { deleteDatabase })
  forget()
  expect(deleteDatabase).toHaveBeenCalledWith('la-marge')
})

test('ne pas bloquer un navigateur sans ce stockage', () => {
  const forget = modules['./legacy.ts']?.forgetFolder
  assert.isDefined(forget)
  vi.stubGlobal('indexedDB', undefined)
  expect(forget).not.toThrow()
})
