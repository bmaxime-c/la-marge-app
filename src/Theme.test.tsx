import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Theme } from './Theme'

// Rapport de contraste WCAG entre du blanc et une couleur #rrggbb.
function surBlanc(couleur: string) {
  const [r = 0, v = 0, b = 0] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 1.05 / (0.2126 * r + 0.7152 * v + 0.0722 * b + 0.05)
}

test('garder le texte blanc lisible au survol des boutons pleins, dans les deux thèmes', () => {
  const html = renderToStaticMarkup(<Theme>x</Theme>)
  const survols = [...html.matchAll(/--mantine-color-teal-filled-hover:\s*(#[0-9a-f]{6})/g)]
  expect(survols).toHaveLength(2)
  for (const [, couleur] of survols) expect(surBlanc(String(couleur))).toBeGreaterThanOrEqual(4.5)
})
