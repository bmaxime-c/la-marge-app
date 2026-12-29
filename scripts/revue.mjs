import { cheminUX, verifierUX } from './ux.mjs'
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const robot = 'chatgpt-codex-connector[bot]'

// Le résumé natif peut être le seul résultat publié. Refuser un format inconnu.
function resume(comment) {
  if (comment.user.login !== robot || !comment.body.startsWith('<!-- codex-pull-request-review-summary -->')) return []
  const line = comment.body.split('\n')[1]
  const match = line?.match(/^<!-- codex-review-state:v1 (.+) -->$/)
  if (!match) throw new Error('Résumé Codex non reconnu, vérifier la PR')
  const state = JSON.parse(match[1]).code_review
  if (!state?.commit_sha) throw new Error('Révision Codex inconnue')
  return [state]
}

// Le premier point ouvert reste lisible dans la liste des contrôles de la PR.
function resumer(blocages) {
  if (!blocages.length) return { state: 'success', description: 'Toutes les conditions de fusion sont réunies' }
  const texte = blocages.length === 1 ? blocages[0] : blocages.length + ' points à régler, dont ' + blocages[0]
  return { state: 'pending', description: texte.length > 140 ? texte.slice(0, 139) + '…' : texte }
}

export function bilan({ sha, check, codeql, reviews, comments, anomalies, alternativeTdd, ux }) {
  const blocages = [...anomalies]
  if (ux) blocages.push(...verifierUX(sha, ux))
  const decisions = comments.filter(c => c.user.login === 'bmaxime-c').map(c => c.body.trim())
  const revues = reviews.filter(r =>
    r.user.login === robot && r.commit_id === sha && r.state !== 'PENDING')
  const traces = comments.flatMap(resume)
  const actuelles = traces.filter(t => t.commit_sha === sha)
  let codex = 'absente'
  if (revues.length > 1 || actuelles.length > 1) codex = 'doublon à examiner'
  else if (actuelles.length && (actuelles[0].status !== 'completed' ||
    actuelles[0].has_unresolved_findings !== false)) {
    codex = 'inachevée ou anomalies à examiner'
  } else if (revues.length === 1) {
    codex = ['COMMENTED', 'APPROVED'].includes(revues[0].state) ? 'publiée' : 'à reprendre'
  } else if (actuelles.length) {
    codex = 'publiée'
  } else if (decisions.includes('Dérogation Codex ' + sha + ' quota épuisé')) {
    codex = 'dispensée'
  } else if (traces.length || reviews.some(r => r.user.login === robot)) {
    codex = 'périmée'
  }
  if (!['publiée', 'dispensée'].includes(codex)) blocages.push('Revue Codex ' + codex)
  if (check !== 'success') blocages.push('Vérifications GitHub manquantes ou non réussies')
  if (codeql !== 'success') blocages.push('Analyse CodeQL absente ou non réussie')
  if (alternativeTdd && !decisions.includes('Preuve TDD validée ' + sha)) {
    blocages.push('Preuve TDD alternative à examiner')
  }
  if (!decisions.includes('Accord de fusion ' + sha)) blocages.push('Accord de Maxime absent')
  return { sha, check, codeql, codex, blocages, statut: resumer(blocages) }
}

// Lecture seule. Seul publier() écrit, et uniquement le statut « revue » du commit.
function pages(endpoint, ...args) {
  const output = execFileSync('gh', ['api', '--paginate', endpoint, ...args], { encoding: 'utf8' })
  return output.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
}

const rapportsSnyk = {
  'security/snyk (bmaxime-c)': 'pr-checks/'
}

// Le statut combiné de GitHub fournit le dernier état de chaque contexte du SHA.
export function controlesSnyk(statuts) {
  return Object.keys(rapportsSnyk).filter(context => {
    const statut = statuts.find(item => item.context === context)
    const prefixe = 'https://app.snyk.io/org/bmaxime-c/' + rapportsSnyk[context]
    return statut?.state !== 'success' || !statut.target_url?.startsWith(prefixe) ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(statut.target_url.slice(prefixe.length))
  })
}

export function clavierValide(runs) {
  const clavier = runs.filter(run => run.name === "clavier")
  return clavier.length === 1 && clavier[0].conclusion === "success"
}

const repo = 'repos/bmaxime-c/la-marge-app/'

function examiner(numero) {
  if (!/^[1-9]\d*$/.test(numero ?? '')) throw new Error('Numéro de PR attendu')
  const pr = repo + 'pulls/' + numero
  const head = () => pages(pr, '--jq', '. | {sha:.head.sha, base:.base.ref, state:.state, body:.body}')[0]
  const { sha, base, state, body } = head()
  if (base !== 'main' || state !== 'open') throw new Error('PR ouverte vers main requise')
  const message = pages(repo + 'commits/' + sha, '--jq', '.commit | {message}')[0].message
  const alternativeTdd = /^TDD-Motif:/m.test(message)
  const reviews = pages(pr + '/reviews', '--jq', '.[] | {user:{login:.user.login},commit_id,state}')
  const comments = pages(repo + 'issues/' + numero + '/comments', '--jq',
    '.[] | select(.user.login=="bmaxime-c" or .user.login=="chatgpt-codex-connector[bot]") | {user:{login:.user.login},body}')
  const controles = pages(repo + 'commits/' + sha + '/check-runs', '--jq',
    '.check_runs[] | {id,name,conclusion,app:.app.slug}')
  // Le contrôle qui exécute ce script est encore en cours pendant l’évaluation.
  const runs = controles.filter(r => r.app === 'github-actions' && r.name !== 'evaluer-revue')
  const codeql = controles.filter(r => r.app === 'github-advanced-security' && r.name === 'CodeQL')
    .sort((a, b) => b.id - a.id)[0]?.conclusion
  const anomalies = pages('graphql', '-F', 'number=' + numero, '-f', 'query=' +
    'query($number:Int!,$endCursor:String){repository(owner:"bmaxime-c",name:"la-marge-app")' +
    '{pullRequest(number:$number){reviewThreads(first:100,after:$endCursor)' +
    '{nodes{isResolved} pageInfo{hasNextPage endCursor}}}}}', '--jq',
    '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved==false) | {isResolved}').map(() => "Discussion non résolue")
  const checks = runs.filter(r => r.name === 'check')
  const statuts = pages(repo + 'commits/' + sha + '/status', '--jq',
    '.statuses[] | {context,state,target_url}')
  for (const name of controlesSnyk(statuts)) anomalies.push('Contrôle absent ou à vérifier : ' + name)
  for (const run of runs) {
    if (run.name !== 'check' && run.name !== 'ux' && run.conclusion !== 'success') anomalies.push('Contrôle à vérifier : ' + run.name)
  }
  if (!clavierValide(runs)) anomalies.push("Contrôle clavier absent, ambigu ou non réussi")
  const fichier = pages(repo + 'contents/' + cheminUX + '?ref=' + sha, '--jq', '{content}')[0]
  const ux = { guide: Buffer.from(fichier.content, 'base64').toString('utf8'), body, controles: runs }
  const last = head()
  if (sha !== last.sha || state !== last.state || base !== last.base || body !== last.body) throw new Error('PR modifiée, relancer')
  return bilan({ sha, codeql, ux, alternativeTdd, check: checks.length === 1 ? checks[0].conclusion : null, reviews, comments, anomalies })
}

// Appelé par le workflow de main. Une erreur d’évaluation bloque aussi la fusion.
function publier() {
  const ouvertes = pages(repo + 'pulls?state=open&base=main&per_page=100', '--jq', '.[] | {number,sha:.head.sha}')
  for (const { number, sha } of ouvertes) {
    let resultat = { sha, statut: { state: 'error', description: 'Évaluation impossible, consulter le journal' } }
    try {
      resultat = examiner(String(number))
    } catch (erreur) {
      console.error('PR ' + number + ' — ' + erreur.message)
      process.exitCode = 1
    }
    const { state, description } = resultat.statut
    execFileSync('gh', ['api', '-X', 'POST', repo + 'statuses/' + resultat.sha, '-f', 'context=revue',
      '-f', 'state=' + state, '-f', 'description=' + description, '-f', 'target_url=' + process.env.LIEN_JOURNAL])
    const lignes = ['## PR ' + number + ' · ' + resultat.sha, '', description, '',
      ...(resultat.blocages ?? []).map(b => '- ' + b), '',
      'Pour donner ton accord sur ce commit, publier ce commentaire seul sur la PR.', '',
      '```text', 'Accord de fusion ' + resultat.sha, '```', '']
    console.log(lignes.join('\n'))
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignes.join('\n') + '\n')
  }
}

if (import.meta.main) {
  if (process.argv[2] === '--publier') publier()
  else {
    const resultat = examiner(process.argv[2])
    console.log(JSON.stringify(resultat, null, 2))
    console.log('Lecture seule. Relire le bilan, les décisions et les preuves avant toute fusion.')
    if (resultat.blocages.length) process.exitCode = 1
  }
}
