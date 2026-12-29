import { expect, test } from 'vitest'
import { bilan } from './revue.mjs'

const sha = 'a'.repeat(40)
const max = body => ({ user: { login: 'bmaxime-c' }, body })
const accord = max('Accord de fusion ' + sha)
const quota = max('Dérogation Codex ' + sha + ' quota épuisé')
const review = { user: { login: 'chatgpt-codex-connector[bot]' }, commit_id: sha, state: 'COMMENTED' }
const ok = { sha, check: 'success', codeql: 'success', reviews: [review], comments: [accord], anomalies: [] }

test('revue unique et accord distinct sur la version courante', () => {
  expect(bilan(ok).blocages).toEqual([])
  expect(bilan({ ...ok, comments: [] }).blocages).toContain('Accord de Maxime absent')
})
test('un test vert ne couvre pas une anomalie RGPD', () => {
  expect(bilan({ ...ok, anomalies: ['RGPD'] }).blocages).toContain('RGPD')
})
test('une revue absente, périmée ou dupliquée bloque', () => {
  for (const reviews of [[], [{ ...review, commit_id: 'ancien' }], [review, review]]) {
    expect(bilan({ ...ok, reviews }).blocages.length).toBeGreaterThan(0)
  }
})
test('dérogation de quota limitée au responsable et au commit, sans neutraliser les contrôles', () => {
  const absent = { ...ok, reviews: [] }
  const derogation = { ...absent, comments: [quota, accord] }
  expect(bilan(derogation)).toMatchObject({ codex: 'dispensée', blocages: [] })
  for (const comment of [max('Dérogation Codex ancien quota épuisé'), { ...quota, user: { login: 'autre' } }]) {
    expect(bilan({ ...absent, comments: [comment, accord] }).blocages.length).toBeGreaterThan(0)
  }
  for (const check of ['failure', 'pending', null]) {
    expect(bilan({ ...derogation, check }).blocages.length).toBeGreaterThan(0)
  }
  expect(bilan({ ...derogation, comments: [quota] }).blocages).toContain('Accord de Maxime absent')
  expect(bilan({ ...derogation, reviews: [{ ...review, state: 'CHANGES_REQUESTED' }] }).blocages.length).toBeGreaterThan(0)
})

test('une revue humaine ne remplace pas Codex et une dérogation ne vaut pas accord', () => {
  const reviews = [{ ...review, user: { login: 'autre' } }]
  expect(bilan({ ...ok, reviews }).codex).toBe('absente')
  expect(bilan({ ...ok, comments: [quota] }).blocages).toContain('Accord de Maxime absent')
})

test('après un nouvel envoi, accord et dispense sont caducs', () => {
  const suite = bilan({ ...ok, sha: 'b'.repeat(40), comments: [quota, accord] })
  expect(suite.blocages).toEqual(['Revue Codex périmée', 'Accord de Maxime absent'])
})

test('le résumé natif doit provenir du robot et concerner la dernière révision', () => {
  const synthese = (status, commit_sha = sha, has_unresolved_findings = false) => ({
    user: review.user,
    body: '<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 ' +
      JSON.stringify({ code_review: { status, commit_sha, has_unresolved_findings } }) + ' -->'
  })
  const avec = comment => bilan({ ...ok, reviews: [], comments: [accord, comment] })
  expect(avec(synthese('completed')).blocages).toEqual([])
  for (const c of [synthese('running'), synthese('completed', 'ancien'),
    synthese('completed', sha, true), max(synthese('completed').body)]) {
    expect(avec(c).blocages.length).toBeGreaterThan(0)
  }
})

test('une nouvelle revue native remplace la précédente sans reconduire l’accord', () => {
  const nouveau = 'b'.repeat(40)
  const verifier = commit_sha => bilan({
    ...ok,
    sha: nouveau,
    reviews: [review],
    comments: [accord, {
      user: review.user,
      body: '<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 ' +
        JSON.stringify({ code_review: { commit_sha, status: 'completed', has_unresolved_findings: false } }) + ' -->'
    }]
  })
  expect(verifier(sha).codex).toBe('périmée')
  expect(verifier(nouveau)).toMatchObject({
    codex: 'publiée',
    blocages: ['Accord de Maxime absent']
  })
})

test('une preuve TDD alternative doit être validée séparément pour le bon commit', () => {
  const dossier = { ...ok, alternativeTdd: true }
  const preuve = max('Preuve TDD validée ' + sha)
  for (const commentaire of [max('Preuve TDD validée ancien'), { ...preuve, user: { login: 'autre' } }]) {
    expect(bilan({ ...dossier, comments: [accord, commentaire] }).blocages)
      .toContain('Preuve TDD alternative à examiner')
  }
  expect(bilan({ ...dossier, comments: [accord, preuve] }).blocages).toEqual([])
  expect(bilan({ ...dossier, comments: [preuve] }).blocages).toEqual(['Accord de Maxime absent'])
})

test('l’analyse CodeQL du commit est exigée et doit réussir', () => {
  for (const codeql of [undefined, null, 'failure', 'neutral']) {
    expect(bilan({ ...ok, codeql }).blocages).toContain('Analyse CodeQL absente ou non réussie')
  }
  expect(bilan(ok).blocages).toEqual([])
})

test('le statut publié reste bloquant tant qu’un point est ouvert', () => {
  expect(bilan(ok).statut).toEqual({ state: 'success', description: 'Toutes les conditions de fusion sont réunies' })
  expect(bilan({ ...ok, comments: [] }).statut).toEqual({ state: 'pending', description: 'Accord de Maxime absent' })
  const { statut } = bilan({ ...ok, comments: [], anomalies: ['x'.repeat(200)] })
  expect(statut.state).toBe('pending')
  expect(statut.description).toMatch(/^2 points à régler/)
  expect(statut.description.length).toBeLessThanOrEqual(140)
})
