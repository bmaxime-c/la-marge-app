import { cheminUX, verifierUX } from './ux.mjs'
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const robot = 'github-actions[bot]'
const domainesAttendus = ['Qualité du code et tests', 'UX', 'Accessibilité', 'Sécurité', 'RGPD', 'Pérennité des données', 'Documentation']

// Nombre d’anomalies bloquantes de la revue, ou null si la marque manque.
function lireMarque(review) {
  if (review.user.login !== robot || review.state !== 'COMMENTED') return null
  const marque = review.body?.split(/\r?\n/)[0].match(/^<!-- revue-claude:v1 \{"anomalies":(\d+)\} -->$/)
  return marque ? Number(marque[1]) : null
}

// Une seule revue par commit. Un motif renvoyé dispense de consommer le quota.
export function motifSansRevue({ pr, sha, reviews }) {
  if (pr.state !== 'open') return 'PR fermée'
  if (pr.base !== 'main') return 'PR qui ne vise pas main'
  if (pr.draft) return 'PR en brouillon'
  if (sha && sha !== pr.sha) return 'Commit remplacé par un nouvel envoi'
  if (reviews.some(r => r.commit_id === pr.sha && lireMarque(r) !== null)) return 'Commit déjà relu'
  return null
}

// Le texte vient d’un modèle qui a lu la PR. Neutraliser mentions, balises et tableaux.
const texte = valeur => String(valeur ?? '').replace(/\s+/g, ' ').replaceAll('<', '&lt;')
  .replaceAll('|', '\\|').replaceAll('@', '@\u200b').trim()

export function corpsRevue({ synthese, domaines, anomalies }) {
  const manquants = domainesAttendus.filter(d => domaines.filter(x => x.domaine === d).length !== 1)
  if (manquants.length) throw new Error('Revue incomplète : ' + manquants.join(', '))
  const bloquantes = anomalies.filter(a => a.bloquant).length
  const echecs = domaines.filter(d => d.verdict === 'échec').length
  const corps = [
    '<!-- revue-claude:v1 ' + JSON.stringify({ anomalies: Math.max(bloquantes, echecs) }) + ' -->',
    '## Revue Claude', '', texte(synthese), '',
    ...anomalies.flatMap(a => [
      '### ' + (a.bloquant ? 'Bloquant' : 'À noter') + ' — ' + texte(a.fichier) + ':' + texte(a.ligne), '',
      '- **Constat** — ' + texte(a.constat), '- **Scénario** — ' + texte(a.scenario),
      '- **Correction** — ' + texte(a.correction), '- **Test de contrôle** — ' + texte(a.test), '']),
    'Domaine | Verdict | Analyse | Preuves | Reste à vérifier', '--- | --- | --- | --- | ---',
    ...domaines.map(d => [d.domaine, d.verdict, d.analyse, d.preuves, d.restant].map(texte).join(' | ')),
  ].join('\n')
  if (/sk-ant-|gh[opsu]_|github_pat_/.test(corps)) throw new Error('Un jeton apparaît dans la revue, publication refusée')
  return corps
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
  const revues = reviews.map(r => ({ sha: r.commit_id, anomalies: lireMarque(r) })).filter(r => r.anomalies !== null)
  const actuelles = revues.filter(r => r.sha === sha)
  let revue = revues.length ? 'périmée' : 'absente'
  if (actuelles.some(r => r.anomalies > 0) && !decisions.includes('Anomalies écartées ' + sha)) {
    revue = 'avec anomalies à traiter'
  } else if (actuelles.length) {
    revue = 'publiée'
  } else if (decisions.includes('Dérogation Claude ' + sha + ' quota épuisé')) {
    revue = 'dispensée'
  }
  if (!['publiée', 'dispensée'].includes(revue)) blocages.push('Revue Claude ' + revue)
  if (check !== 'success') blocages.push('Vérifications GitHub manquantes ou non réussies')
  if (codeql !== 'success') blocages.push('Analyse CodeQL absente ou non réussie')
  if (alternativeTdd && !decisions.includes('Preuve TDD validée ' + sha)) {
    blocages.push('Preuve TDD alternative à examiner')
  }
  if (!decisions.includes('Accord de fusion ' + sha)) blocages.push('Accord de Maxime absent')
  return { sha, check, codeql, revue, blocages, statut: resumer(blocages) }
}

// Lecture seule. Seuls publier() et publierRevue() écrivent, un statut et une revue sans approbation.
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
  const reviews = pages(pr + '/reviews', '--jq', '.[] | {user:{login:.user.login},commit_id,state,body}')
  const comments = pages(repo + 'issues/' + numero + '/comments', '--jq',
    '.[] | select(.user.login=="bmaxime-c") | {user:{login:.user.login},body}')
  const controles = pages(repo + 'commits/' + sha + '/check-runs', '--jq',
    '.check_runs[] | {id,name,conclusion,app:.app.slug}')
  // Le contrôle qui exécute ce script est en cours. La revue Claude est jugée sur son contenu publié.
  const runs = controles.filter(r => r.app === 'github-actions' && !['evaluer-revue', 'revue-claude'].includes(r.name))
  const codeql = controles.filter(r => r.app === 'github-advanced-security' && r.name === 'CodeQL')
    .sort((a, b) => b.id - a.id)[0]?.conclusion
  const anomalies = pages('graphql', '-F', 'number=' + numero, '-f', 'query=' +
    'query($number:Int!,$endCursor:String){repository(owner:"bmaxime-c",name:"la-marge-app")' +
    '{pullRequest(number:$number){reviewThreads(first:100,after:$endCursor)' +
    '{nodes{isResolved} pageInfo{hasNextPage endCursor}}}}}', '--jq',
    '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved==false) | {isResolved}').map(() => "Discussion non résolue")
  // La sortie du brouillon relance ce contrôle sur le même commit. Le plus récent fait foi.
  const check = runs.filter(r => r.name === 'check').sort((a, b) => b.id - a.id)[0]?.conclusion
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
  return bilan({ sha, codeql, ux, alternativeTdd, check, reviews, comments, anomalies })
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

// Désigne au workflow le commit à relire, uniquement s’il doit l’être.
function choisirRevue(numero) {
  if (!/^[1-9]\d*$/.test(numero ?? '')) throw new Error('Numéro de PR attendu')
  const chemin = repo + 'pulls/' + numero
  const pr = pages(chemin, '--jq', '{sha:.head.sha,base:.base.ref,state,draft,depot:.head.repo.full_name}')[0]
  if ('repos/' + pr.depot + '/' !== repo) throw new Error('PR externe, revue refusée')
  const reviews = pages(chemin + '/reviews', '--jq', '.[] | {user:{login:.user.login},commit_id,state,body}')
  const motif = motifSansRevue({ pr, sha: process.env.SHA_ATTENDU, reviews })
  console.log(motif ? 'Aucune revue — ' + motif : 'Commit à relire — ' + pr.sha)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'sha=' + (motif ? '' : pr.sha) + '\n')
}

// Le verdict est rattaché au commit relu, même si la PR a reçu un nouvel envoi entre-temps.
function publierRevue(numero) {
  if (!/^[1-9]\d*$/.test(numero ?? '')) throw new Error('Numéro de PR attendu')
  if (!process.env.RESULTAT) throw new Error('Aucun résultat de revue à publier')
  const body = corpsRevue(JSON.parse(process.env.RESULTAT))
  execFileSync('gh', ['api', '-X', 'POST', repo + 'pulls/' + numero + '/reviews', '--silent', '--input', '-'],
    { input: JSON.stringify({ commit_id: process.env.SHA, event: 'COMMENT', body }) })
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, body + '\n')
}

if (import.meta.main) {
  if (process.argv[2] === '--publier') publier()
  else if (process.argv[2] === '--choisir-revue') choisirRevue(process.argv[3])
  else if (process.argv[2] === '--publier-revue') publierRevue(process.argv[3])
  else {
    const resultat = examiner(process.argv[2])
    console.log(JSON.stringify(resultat, null, 2))
    console.log('Lecture seule. Relire le bilan, les décisions et les preuves avant toute fusion.')
    if (resultat.blocages.length) process.exitCode = 1
  }
}
