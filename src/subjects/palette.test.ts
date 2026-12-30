/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { assert, expect, test } from 'vitest'
const modules = import.meta.glob<typeof import('./model')>('./model.ts', { eager: true })
const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8')

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

test.each([['clair', ':root {'], ['sombre', ':root[data-mantine-color-scheme="dark"] {']])(
  'C10 · chaque couleur de la palette atteint 4,5:1 en thème %s', (_, selector) => {
    const palette = modules['./model.ts']?.palette
    assert.isDefined(palette)
    const block = css.slice(css.indexOf(selector)).split('}')[0]!
    const value = (name: string) => new RegExp(name + ': (#[0-9a-f]{6});').exec(block)?.[1]
    for (const { id } of palette) {
      const [fond, encre] = [value('--' + id), value('--' + id + '-ink')]
      assert.isDefined(fond, id)
      assert.isDefined(encre, id)
      expect(contrast(fond, encre), id).toBeGreaterThanOrEqual(4.5)
      expect(css, id).toContain('[data-color="' + id + '"]')
    }
  })
