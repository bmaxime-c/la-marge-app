import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from './Theme'
// Le rejeu TDD charge également cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Workspace')>('./Workspace.tsx', { eager: true })

function account() {
  const Workspace = modules['./Workspace.tsx']?.Workspace
  assert.isDefined(Workspace)
  return renderToStaticMarkup(<Theme><Workspace settings="Réglages" subjects="Référentiel">Compte</Workspace></Theme>)
}

test('sépare le cahier du paramétrage et annonce les destinations futures', () => {
  const html = account()
  for (const name of ['Cahier journal', 'Journée', 'Semaine', 'Progressions', 'Guide et supports',
    'Paramétrage', 'Année et classes', 'Matières', 'Semaine type', 'Mon compte', 'À venir']) {
    expect(html).toContain(name)
  }
  expect(html.match(/aria-disabled="true"/g)).toHaveLength(4)
  expect(html).toContain('aria-controls="navigation"')
  expect(html).toContain('aria-current="page"')
})

test('ouvre les années et les classes depuis leur propre entrée du menu', () => {
  const html = account()
  expect(html).toMatch(/<a href="#annee-et-classes"[^>]*>.*?Année et classes<\/a>/)
  expect(html).toMatch(/<div class="account" hidden="">.*Réglages/)
})

test('ouvre le référentiel depuis l’entrée Matières', () => {
  const html = account()
  expect(html).toMatch(/<a href="#matieres"[^>]*>.*?Matières<\/a>/)
  expect(html).toMatch(/<div class="account" hidden="">.*Référentiel/)
})

test('ouvre les périodes depuis l’entrée Semaine type', () => {
  expect(account()).toMatch(/<a href="#semaine-type"[^>]*>.*?Semaine type<\/a>/)
})

test('propose les trois préférences dans le compte', () => {
  for (const name of ['Apparence', 'Automatique', 'Clair', 'Sombre']) expect(account()).toContain(name)
})

test('chaque mode de consultation peut maintenir la même infobulle', () => {
  const update = modules['./Workspace.tsx']?.updateHelp
  assert.isDefined(update)
  const both = update(update({}, { focus: 'day' }), { hover: 'day' })
  expect(update(both, { hover: undefined }).visible).toBe('day')
  expect(update(both, { focus: undefined }).visible).toBe('day')
  expect(update(update(both, { hover: undefined }), { focus: undefined }).visible).toBeUndefined()
  expect(update(update(both, 'dismiss'), { hover: undefined }).visible).toBeUndefined()
})

test('rend la main à la rubrique encore active après une interaction sur une autre', () => {
  const update = modules['./Workspace.tsx']?.updateHelp
  assert.isDefined(update)
  const focused = update({}, { focus: 'week' })
  const hovered = update(focused, { hover: 'day' })
  expect(hovered.visible).toBe('day')
  expect(update(hovered, { hover: undefined }).visible).toBe('week')
  expect(update(hovered, { focus: 'guide' }).visible).toBe('guide')
})
