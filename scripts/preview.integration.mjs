import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('livre des pages autonomes et sépare le scénario fictif du produit', () => {
  execFileSync(process.execPath, ['scripts/preview.mjs'])
  const recette = existsSync('e2e/recette/index.html')
  expect(existsSync('dist-preview/recette.html')).toBe(recette)
  for (const nom of recette ? ['index', 'recette'] : ['index']) {
    const html = readFileSync('dist-preview/' + nom + '.html', 'utf8')
    expect(html).toMatch(/<script [^>]*type="module"[^>]*>[^<]+/)
    expect(html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script[^>]*>/gi, '$1')).not.toMatch(/<script [^>]*src=|<link [^>]*rel="stylesheet"/i)
  }
}, 30000)
