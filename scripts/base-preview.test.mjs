import { assert, expect, test } from 'vitest'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du script.
const modules = import.meta.glob('./base-preview.mjs', { eager: true })
function module() {
  const found = modules['./base-preview.mjs']
  assert.isDefined(found)
  return found
}
const m = '20261230000000'
const a = '20270101000000'
const b = '20270102000000'
const file = (version) => version + '_essai.sql'

test('ne jamais bloquer une PR sans migration', () => {
  const { decide } = module()
  for (const applied of [[], [m], [m, a]])
    expect(decide({ head: [m], main: [m], applied })).toEqual({ action: 'none' })
})

test('installer la migration d’une PR si la base est libre, et ne rien changer au rejeu', () => {
  const { decide } = module()
  expect(decide({ head: [m, a], main: [m], applied: [] })).toEqual({ action: 'install' })
  expect(decide({ head: [m, a], main: [m], applied: [m] })).toEqual({ action: 'install' })
  expect(decide({ head: [m, a], main: [m], applied: [m, a] })).toEqual({ action: 'none' })
})

test('bloquer une seconde migration, puis l’admettre après la fusion de la première', () => {
  const { decide } = module()
  expect(decide({ head: [m, b], main: [m], applied: [m, a] })).toEqual({ action: 'block', foreign: [a] })
  expect(decide({ head: [m, a, b], main: [m, a], applied: [m, a] })).toEqual({ action: 'install' })
})

test('bloquer aussi un script renommé par sa propre PR', () => {
  const { decide } = module()
  expect(decide({ head: [m, b], main: [m], applied: [m, a] }).action).toBe('block')
})

test('nommer la PR qui occupe la base, ou signaler un reste et la marche à suivre', () => {
  const { explain } = module()
  const pulls = [{ number: 7, files: ['src/App.tsx'] }, { number: 12, files: ['supabase/migrations/' + file(a)] }]
  expect(explain([a], pulls)).toContain('PR #12')
  expect(explain([a], pulls)).not.toContain('PR #7')
  const leftover = explain([a], [])
  expect(leftover).toContain('abandonnée')
  expect(leftover).toContain('Remise à zéro de la base de test')
})

test('ne viser que la base de test, en session, jamais la production', () => {
  const { allowed } = module()
  const test = 'zuwywpxknczstjzmzakg'
  const production = 'xeosgdmtmhgmsbjacfjh'
  const pooler = (ref, port = 5432) => `postgresql://postgres.${ref}:x@aws-0-eu-west-3.pooler.supabase.com:${port}/postgres`
  expect(allowed(pooler(test))).toBe(true)
  expect(allowed(`postgresql://postgres:x@db.${test}.supabase.co:5432/postgres`)).toBe(true)
  expect(allowed('postgresql://postgres:postgres@127.0.0.1:54322/postgres')).toBe(true)
  for (const url of [pooler(production), pooler(test, 6543), `postgresql://postgres.${production}:${test}@db.${production}.supabase.co:5432/postgres`,
    `postgresql://postgres.${test}:x@evil.example:5432/postgres`, pooler(test) + '?host=db.' + production + '.supabase.co', '', 'bonjour'])
    expect(allowed(url), url).toBe(false)
})

const sources = import.meta.glob(['../.github/workflows/base-preview*.yml', './base-preview.mjs'],
  { eager: true, query: '?raw', import: 'default' })

test('lire l’adresse dans une variable et le mot de passe dans un secret, dans les deux workflows', () => {
  const found = Object.entries(sources).filter(([path]) => path.endsWith('.yml'))
  expect(found).toHaveLength(2)
  for (const [path, source] of found) {
    expect(source, path).toContain('PREVIEW_DB_URL: ${{ vars.SUPABASE_PREVIEW_DB_URL }}')
    expect(source, path).toContain('PGPASSWORD: ${{ secrets.SUPABASE_PREVIEW_DB_PASSWORD }}')
  }
})

test('retirer de l’adresse le texte à la place du mot de passe, ou un mot de passe collé par erreur', () => {
  const { connection } = module()
  assert.isFunction(connection)
  const host = '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'
  const user = 'postgresql://postgres.zuwywpxknczstjzmzakg'
  for (const password of [':[YOUR-DATABASE-PASSWORD]', ':secret%40colle', ''])
    expect(connection(user + password + host)).toBe(user + host)
  expect(() => connection(user + ':x' + host.replace('5432', '6543'))).toThrow('SUPABASE_PREVIEW_DB_URL')
})
