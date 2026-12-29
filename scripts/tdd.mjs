// Exécution depuis la racine d'une copie propre, après npm ci.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
const test = /\.(test|spec)\.[cm]?[jt]sx?$/

function extraire(ref, dossier, fichiers = []) {
  const contenu = execFileSync('git', ['--literal-pathspecs', 'archive', ref, '--', ...fichiers],
    { maxBuffer: 128 * 1024 * 1024 })
  execFileSync('tar', ['-xf', '-', '-C', dossier], { input: contenu })
}

function verifier(base, fichiers, dossier) {
  extraire(base, dossier)
  symlinkSync(resolve('node_modules'), join(dossier, 'node_modules'), 'dir')
  extraire('HEAD', dossier, fichiers)
  const rapport = join(dossier, 'resultats.json')
  function lancer(cwd, statut) {
    const resultat = spawnSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'),
      'run', '--reporter=default', '--reporter=json', '--outputFile.json=' + rapport, ...fichiers],
    { cwd, stdio: 'inherit' })
    if (resultat.status !== statut) throw new Error('Résultat Vitest inattendu sur ' + cwd)
    const bilan = JSON.parse(readFileSync(rapport, 'utf8'))
    rmSync(rapport)
    if (bilan.numPendingTests || bilan.numTodoTests) throw new Error('Tests incomplets')
    const echecs = []
    for (const fichier of fichiers) {
      const suite = bilan.testResults.find(s => relative(cwd, s.name) === fichier)
      if (!suite?.assertionResults.length) throw new Error('Suite non exécutée : ' + fichier)
      for (const assertion of suite.assertionResults) {
        if (assertion.status === 'passed') continue
        if (assertion.status !== 'failed' || !assertion.failureMessages.length ||
          !assertion.failureMessages.every(m => m.startsWith('AssertionError:'))) {
          throw new Error('Erreur technique ou test ignoré : ' + assertion.fullName)
        }
        echecs.push(fichier + ' — ' + assertion.fullName)
      }
    }
    return { bilan, echecs }
  }
  console.log('Référence', base, '— échecs d’assertion attendus')
  const rouge = lancer(dossier, 1)
  if (!rouge.echecs.length || rouge.echecs.length !== rouge.bilan.numFailedTests) {
    throw new Error('Rouge non démontré')
  }
  console.log('Révision proposée — réussite attendue')
  const vert = lancer(process.cwd(), 0)
  for (const nom of rouge.echecs) {
    if (!vert.bilan.testResults.some(s => s.assertionResults.some(a =>
      a.status === 'passed' && relative(process.cwd(), s.name) + ' — ' + a.fullName === nom))) {
      throw new Error('Assertion non retrouvée au vert : ' + nom)
    }
  }
  return rouge.echecs.length + ' échec(s) d’assertion puis réussite. Vérifier les motifs dans le journal.'
}

function rejouer() {
  const base = git('merge-base', process.argv[2] || 'origin/main', 'HEAD')
  const message = git('log', '-1', '--format=%B')
  if (/^TDD-(Motif|Preuve):/m.test(message)) {
    if (!/^TDD-Motif:[ \t]+\S/m.test(message) || !/^TDD-Preuve:[ \t]+\S/m.test(message)) {
      throw new Error('Motif et preuve alternative obligatoires')
    }
    return 'Rejeu remplacé. Validation explicite de la preuve par Maxime requise avant fusion.'
  }
  const chemins = (...options) => git('diff', '--name-only', '--no-renames', '-z',
    ...options, base, 'HEAD').split('\0').filter(Boolean)
  if (!chemins().some(f => /^(src|scripts)\/.*\.[cm]?[jt]sx?$/.test(f) &&
    !test.test(f) && !/^scripts\/[^/]+\.integration\.mjs$/.test(f))) {
    return 'Aucun changement de code dans src ou scripts. Suite complète requise.'
  }
  // Un renommage produit deux chemins. Seule la destination existe dans HEAD.
  const fichiers = chemins('--diff-filter=d').filter(f => test.test(f))
  if (!fichiers.length) throw new Error('Code modifié sans test unitaire ni justification')
  const dossier = mkdtempSync(join(tmpdir(), 'rejeu-'))
  try {
    return verifier(base, fichiers, dossier)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

const resultat = rejouer()
console.log(resultat)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, resultat + '\n')
