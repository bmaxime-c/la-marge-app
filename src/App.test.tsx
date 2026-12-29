import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { App } from './App'

test('présente le projet dès le premier rendu', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('<h1>La Marge</h1>')
  expect(html).toContain('cahier journal')
})

test('applique la couleur principale commune sans inclure le dialogue de recette', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toMatch(/--mantine-primary-color-filled:\s*var\(--mantine-color-teal-filled\)/)
  expect(html).not.toContain('Reporter la séance')
})

test('présente une connexion accessible même dans un aperçu sans Supabase', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('Adresse e-mail')
  expect(html).toMatch(/autocomplete="current-password"/i)
  expect(html).toContain('La connexion est indisponible sur cette version.')
  expect(html).toContain('Créer un compte')
  expect(html).toContain('Mot de passe oublié')
})

test('identifie le statut du compte indépendamment des sauvegardes des années', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('role="status" aria-label="État du compte"')
})

test('affiche le logo sur la connexion et réserve le menu au compte', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('class="logo"')
  expect(html).not.toContain('Semaine type')
})

test('identifie la preview Vercel et explique la configuration manquante', () => {
  vi.stubEnv('LM_PREVIEW', 'true')
  try {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('Version de test')
    expect(html).toContain('la-marge-preview')
  } finally {
    vi.unstubAllEnvs()
  }
})
