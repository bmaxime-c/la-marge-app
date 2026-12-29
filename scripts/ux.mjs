import { readFileSync } from 'node:fs'

export const cheminUX = 'docs/design/principes-ux.md'

export function verifierUX(sha, { guide, body, controles }) {
  const erreurs = []
  const regles = [...guide.matchAll(/^## (UX-\d{2,}) — \S.*$/gm)].map(m => m[1])
  if (!regles.length || new Set(regles).size !== regles.length) {
    erreurs.push('UX — référentiel vide ou identifiants dupliqués')
  }
  const lignes = (body ?? '').split(/\r?\n/).map(l => l.trim())
  const revisions = lignes.filter(l => l.startsWith('UX-SHA'))
  if (revisions.length !== 1 || revisions[0] !== 'UX-SHA ' + sha) {
    erreurs.push('UX — SHA absent, périmé ou dupliqué')
  }
  const avis = new Map()
  for (const ligne of lignes.filter(l => /^UX-\d/.test(l))) {
    const [id, verdict, ...details] = ligne.split('|').map(s => s.trim())
    if (!regles.includes(id)) {
      erreurs.push('UX — identifiant inconnu ou ligne mal formée')
      continue
    }
    avis.set(id, (avis.get(id) ?? 0) + 1)
    if (!['réussi', 'sans objet'].includes(verdict)) erreurs.push(id + ' — verdict bloquant ou invalide')
    if (!details.some(d => /\p{L}/u.test(d))) erreurs.push(id + ' — preuve ou justification manquante')
  }
  for (const id of regles) {
    if (avis.get(id) !== 1) erreurs.push(id + ' — verdict absent ou dupliqué')
  }
  // Dans la revue finale, vérifier aussi les résultats Actions du même commit.
  if (controles) {
    for (const nom of ['check', 'clavier', 'ux']) {
      const jobs = controles.filter(c => c.name === nom)
      // Une édition de description recrée uniquement ux sur le même SHA.
      if (nom === 'ux') jobs.sort((a, b) => b.id - a.id)
      if ((nom !== 'ux' && jobs.length !== 1) || jobs[0]?.conclusion !== 'success') erreurs.push('UX — contrôle à vérifier : ' + nom)
    }
  }
  return erreurs
}

if (import.meta.main) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const guide = readFileSync(cheminUX, 'utf8')
  const erreurs = verifierUX(pr.head.sha, { guide, body: pr.body })
  console.log('Révision', pr.head.sha)
  for (const erreur of erreurs) console.error(erreur)
  if (erreurs.length) process.exitCode = 1
  else console.log('Toutes les règles ont un verdict justifié. Examiner les preuves en revue commune.')
}
