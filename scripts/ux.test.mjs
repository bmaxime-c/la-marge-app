import { expect, test } from 'vitest'
import { bilan } from './revue.mjs'

const sha = 'a'.repeat(40)
const reference = '## UX-01 — Actions\n## UX-02 — Liens'
const ligne = 'UX-01 | réussi | Le test confirme une seule action principale'
const texte = 'UX-SHA ' + sha + '\n' + ligne + '\nUX-02 | sans objet | Aucun lien modifié'
const runs = ['check', 'clavier', 'ux'].map(name => ({ name, conclusion: 'success' }))

function verifier(body = texte, guide = reference, controles = runs) {
  const { blocages } = bilan({
    sha, check: 'success', comments: [], reviews: [], anomalies: [],
    ux: { body, guide, controles },
  })
  return blocages.filter(b => b.startsWith('UX'))
}

test('vérifie chaque règle du référentiel courant et signale les omissions', () => {
  expect(verifier(texte, reference + '\n## UX-03 — Aide')).toEqual(['UX-03 — verdict absent ou dupliqué'])
  expect(verifier()).toEqual([])
})

test('refuse une preuve ancienne ou ambiguë', () => {
  expect(verifier(texte.replace(sha, 'b'.repeat(40)))).toContain('UX — SHA absent, périmé ou dupliqué')
  expect(verifier(texte + '\nUX-SHA ' + sha)).not.toEqual([])
})

test('refuse les règles inconnues, doublons, doutes, échecs et preuves vides', () => {
  for (const ajout of [ligne, 'UX-03 | réussi | Test vérifié']) {
    expect(verifier(texte + '\n' + ajout)).not.toEqual([])
  }
  for (const verdict of ['échec', 'non testé', 'incertain']) {
    expect(verifier(texte.replace('réussi', verdict))).not.toEqual([])
  }
  expect(verifier(texte.replace(ligne, 'UX-01 | réussi |   '))).not.toEqual([])
})

test('refuse un référentiel vide ou ambigu et les contrôles absents ou en échec', () => {
  for (const guide of ['', reference + '\n' + reference]) expect(verifier(texte, guide)).not.toEqual([])
  for (const run of runs) {
    expect(verifier(texte, reference, runs.filter(r => r !== run))).not.toEqual([])
    expect(verifier(texte, reference, runs.map(r => r === run ? { ...r, conclusion: 'failure' } : r))).not.toEqual([])
  }
})

test('une correction de description remplace seulement le verdict UX précédent du même SHA', () => {
  const corrige = { name: 'ux', id: 21, conclusion: 'success' }
  const ancien = { name: 'ux', id: 12, conclusion: 'failure' }
  const autres = runs.slice(0, 2)
  expect(verifier(texte, reference, [ancien, corrige, ...autres])).toEqual([])
  expect(verifier(texte, reference, [corrige, { ...ancien, id: 22 }, ...autres])).not.toEqual([])
  expect(verifier(texte, reference, [corrige, ...autres, autres[0]])).not.toEqual([])
})
