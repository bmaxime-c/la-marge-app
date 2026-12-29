import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'

// Une vraie paire de commits, sans toucher à la branche de travail.
let cwd
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
const ecrire = (nom, contenu) => writeFileSync(join(cwd, nom), contenu)
const assertion = valeur => `import { expect, test } from 'vitest'
import { valeur } from './source.mjs'
test('valeur', () => expect(valeur).toBe(${valeur}))`

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), 'depot-tdd-'))
  git('init', '-q')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.invalid')
  mkdirSync(join(cwd, 'src'))
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
  ecrire('src/source.mjs', 'export const valeur = 1')
  ecrire('src/initial.test.mjs', assertion(1))
  git('add', 'src')
  git('commit', '-qm', 'Référence')
  ecrire('src/source.mjs', 'export const valeur = 2')
})
afterEach(() => rmSync(cwd, { recursive: true, force: true }))

function rejouer(message = 'Évolution') {
  git('add', 'src')
  git('commit', '-qm', message)
  const { status, stdout, stderr } = spawnSync(process.execPath,
    [resolve('scripts/tdd.mjs'), 'HEAD^'], {
      cwd, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' },
    })
  return { status, journal: stdout + stderr }
}

test('refuse le code sans test et sans justification', () => {
  expect(rejouer()).toMatchObject({ status: 1, journal: expect.stringContaining('sans test unitaire') })
})
test('exige un motif et sa preuve', () => {
  expect(rejouer('TDD-Motif: extraction').status).toBe(1)
})
test('signale la validation manuelle pour une preuve complète', () => {
  expect(rejouer('TDD-Motif: extraction\nTDD-Preuve: comparaison')).toMatchObject({
    status: 0, journal: expect.stringContaining('Validation explicite'),
  })
})
test('un test renommé doit échouer sur la référence puis réussir', () => {
  renameSync(join(cwd, 'src/initial.test.mjs'), join(cwd, 'src/nouveau.test.mjs'))
  ecrire('src/nouveau.test.mjs', assertion(2))
  expect(rejouer()).toMatchObject({ status: 0, journal: expect.stringContaining('1 échec(s)') })
}, 30000)
test('un import absent ne constitue pas un rouge', () => {
  ecrire('src/initial.test.mjs', "import './introuvable.mjs'\n" + assertion(2))
  expect(rejouer()).toMatchObject({ status: 1, journal: expect.stringContaining('Suite non exécutée') })
}, 30000)
test('refuse une assertion qui reste rouge', () => {
  ecrire('src/initial.test.mjs', assertion(3))
  expect(rejouer()).toMatchObject({ status: 1, journal: expect.stringContaining('Résultat Vitest inattendu') })
}, 30000)

test('un test d’intégration seul ne déclenche pas le rejeu unitaire', () => {
  git('restore', 'src/source.mjs')
  mkdirSync(join(cwd, 'scripts'))
  ecrire('scripts/exemple.integration.mjs', "import { test } from 'vitest'\ntest('exemple', () => {})")
  git('add', 'scripts')
  expect(rejouer()).toMatchObject({ status: 0, journal: expect.stringContaining('Aucun changement de code') })
})
