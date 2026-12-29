import { expect, test } from 'vitest'
import * as revue from './revue.mjs'

const { bilan } = revue

const sha = 'a'.repeat(40)
const max = body => ({ user: { login: 'bmaxime-c' }, body })
const accord = max('Accord de fusion ' + sha)
const quota = max('Dérogation Claude ' + sha + ' quota épuisé')
const marque = anomalies => '<!-- revue-claude:v1 {"anomalies":' + anomalies + '} -->\n## Revue'
const review = { user: { login: 'github-actions[bot]' }, commit_id: sha, state: 'COMMENTED', body: marque(0) }
const ok = { sha, check: 'success', codeql: 'success', reviews: [review], comments: [accord], anomalies: [] }

test('revue unique et accord distinct sur la version courante', () => {
  expect(bilan(ok).blocages).toEqual([])
  expect(bilan({ ...ok, comments: [] }).blocages).toContain('Accord de Maxime absent')
})
test('un test vert ne couvre pas une anomalie RGPD', () => {
  expect(bilan({ ...ok, anomalies: ['RGPD'] }).blocages).toContain('RGPD')
})
test('une revue absente, périmée ou sans marque reconnue bloque', () => {
  for (const reviews of [[], [{ ...review, commit_id: 'ancien' }], [{ ...review, body: 'Revue' }],
    [{ ...review, body: 'Citation\n' + marque(0) }], [{ ...review, body: marque('"0"') }]]) {
    expect(bilan({ ...ok, reviews }).blocages.length).toBeGreaterThan(0)
  }
})
test('dérogation de quota limitée au responsable et au commit, sans neutraliser les contrôles', () => {
  const absent = { ...ok, reviews: [] }
  const derogation = { ...absent, comments: [quota, accord] }
  expect(bilan(derogation)).toMatchObject({ revue: 'dispensée', blocages: [] })
  for (const comment of [max('Dérogation Claude ancien quota épuisé'), { ...quota, user: { login: 'autre' } }]) {
    expect(bilan({ ...absent, comments: [comment, accord] }).blocages.length).toBeGreaterThan(0)
  }
  for (const check of ['failure', 'pending', null]) {
    expect(bilan({ ...derogation, check }).blocages.length).toBeGreaterThan(0)
  }
  expect(bilan({ ...derogation, comments: [quota] }).blocages).toContain('Accord de Maxime absent')
  expect(bilan({ ...derogation, reviews: [{ ...review, body: marque(1) }] }).blocages.length).toBeGreaterThan(0)
})

test('une revue humaine ne remplace pas Claude et une dérogation ne vaut pas accord', () => {
  const reviews = [{ ...review, user: { login: 'autre' } }]
  expect(bilan({ ...ok, reviews }).revue).toBe('absente')
  expect(bilan({ ...ok, comments: [quota] }).blocages).toContain('Accord de Maxime absent')
})

test('après un nouvel envoi, accord et dispense sont caducs', () => {
  const suite = bilan({ ...ok, sha: 'b'.repeat(40), comments: [quota, accord] })
  expect(suite.blocages).toEqual(['Revue Claude périmée', 'Accord de Maxime absent'])
})

test('une anomalie bloquante exige une correction ou une décision de Maxime sur ce commit', () => {
  const signalee = { ...ok, reviews: [{ ...review, body: marque(2) }] }
  expect(bilan(signalee).blocages).toEqual(['Revue Claude avec anomalies à traiter'])
  expect(bilan({ ...signalee, comments: [accord, max('Anomalies écartées ' + sha)] }).blocages).toEqual([])
  for (const c of [max('Anomalies écartées ancien'), { user: { login: 'autre' }, body: 'Anomalies écartées ' + sha }]) {
    expect(bilan({ ...signalee, comments: [accord, c] }).blocages.length).toBeGreaterThan(0)
  }
})

test('relancer la revue ne masque pas une anomalie déjà signalée sur le même commit', () => {
  const reviews = [{ ...review, body: marque(1) }, review]
  expect(bilan({ ...ok, reviews }).blocages).toEqual(['Revue Claude avec anomalies à traiter'])
  expect(bilan({ ...ok, reviews: [review, review] }).blocages).toEqual([])
})

const domaines = ['Qualité du code et tests', 'UX', 'Accessibilité', 'Sécurité', 'RGPD', 'Pérennité des données', 'Documentation']
  .map(domaine => ({ domaine, verdict: 'réussi', analyse: 'Diff | relu', preuves: 'check', restant: '' }))
const anomalie = {
  bloquant: true, fichier: 'src/journal.ts', ligne: 12, constat: 'Prénom journalisé @bmaxime-c',
  scenario: 'Saisir Test-A', correction: 'Retirer le prénom', test: 'Journal sans prénom',
}
const rediger = r => revue.corpsRevue?.(r) ?? ''

test('la revue publiée porte une marque relue par le contrôle de fusion', () => {
  const propre = rediger({ synthese: 'Rien à signaler', domaines, anomalies: [{ ...anomalie, bloquant: false }] })
  expect(bilan({ ...ok, reviews: [{ ...review, body: propre }] }).blocages).toEqual([])
  const defaut = rediger({ synthese: 'Un défaut', domaines, anomalies: [anomalie] })
  expect(defaut.split('\n')[0]).toBe('<!-- revue-claude:v1 {"anomalies":1} -->')
  expect(defaut).toContain('src/journal.ts:12')
  expect(defaut).not.toContain('@bmaxime-c')
  const echec = rediger({ synthese: '', domaines: [{ ...domaines[0], verdict: 'échec' }, ...domaines.slice(1)], anomalies: [] })
  expect(echec.split('\n')[0]).toBe('<!-- revue-claude:v1 {"anomalies":1} -->')
})

test('une revue incomplète ou exposant un jeton n’est pas publiée', () => {
  const erreur = r => { try { rediger(r); return 'publiée' } catch (e) { return e.message } }
  expect(erreur({ synthese: '', domaines: domaines.slice(1), anomalies: [] })).toMatch(/incomplète/)
  expect(erreur({ synthese: 'sk-ant-' + 'oat01-fictif', domaines, anomalies: [] })).toMatch(/jeton/)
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

test('la revue Claude ne relit qu’une PR prête, à jour et pas encore relue', () => {
  const pr = { sha, base: 'main', state: 'open', draft: false }
  const motif = (changement, reviews = [], attendu = sha) =>
    revue.motifSansRevue?.({ pr: { ...pr, ...changement }, sha: attendu, reviews }) ?? 'à relire'
  expect(motif({ draft: true })).toMatch(/brouillon/)
  expect(motif({ state: 'closed' })).toMatch(/fermée/)
  expect(motif({ base: 'autre' })).toMatch(/main/)
  expect(motif({}, [], 'ancien')).toMatch(/nouvel envoi/)
  expect(motif({}, [review])).toMatch(/déjà relu/)
  expect(motif({}, [{ ...review, commit_id: 'ancien' }, { ...review, user: { login: 'autre' } }])).toBe('à relire')
  expect(motif({}, [], '')).toBe('à relire')
})
