import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from './Theme'
// Le rejeu TDD charge aussi cette suite sur main, avant la création du module.
const modules = import.meta.glob<typeof import('./Startup')>('./Startup.tsx', { eager: true })
function module() {
  const found = modules['./Startup.tsx']
  assert.isDefined(found)
  return found
}
const rpc = (answer: { data?: unknown; error?: { code?: string; message: string } | null }) =>
  async () => ({ data: null, error: null, ...answer })

test('démarrer seulement si la base confirme la migration attendue', async () => {
  const { checkSchema } = module()
  expect(await checkSchema(rpc({ data: true }), '1')).toBe('ready')
  expect(await checkSchema(rpc({ data: false }), '1')).toBe('outdated')
})

test('tenir pour non à jour une base sans la fonction de contrôle', async () => {
  const { checkSchema } = module()
  const error = { code: 'PGRST202', message: 'Could not find the function' }
  expect(await checkSchema(rpc({ error }), '1')).toBe('outdated')
})

test('distinguer une panne de réseau d’une base non à jour', async () => {
  const { checkSchema } = module()
  expect(await checkSchema(rpc({ error: { code: '', message: 'TypeError: Failed to fetch' } }), '1')).toBe('offline')
  expect(await checkSchema(async () => { throw Error('coupure') }, '1')).toBe('offline')
})

test('interroger la base sur la dernière migration du dépôt', async () => {
  const { checkSchema } = module()
  const calls: unknown[] = []
  await checkSchema(async (...args) => { calls.push(args); return { data: true, error: null } }, '20261230000000')
  expect(calls).toEqual([['schema_ready', { migration: '20261230000000' }]])
  assert.isString(import.meta.env.LM_MIGRATION)
  expect(import.meta.env.LM_MIGRATION).toMatch(/^\d{14}$/)
})

test('expliquer chaque blocage, sans connexion ni espace de travail', () => {
  const { Blocked } = module()
  const html = (check: 'outdated' | 'offline', preview: boolean) =>
    renderToStaticMarkup(<Theme><Blocked check={check} preview={preview} busy={false} retry={() => {}} /></Theme>)
  expect(html('outdated', true)).toMatch(/base de test n’est pas à jour.*autre PR/)
  expect(html('outdated', false)).toContain('Mise à jour en cours')
  expect(html('outdated', false)).not.toContain('PR')
  expect(html('offline', true)).toContain('connexion Internet')
  expect(html('offline', true)).not.toContain('à jour')
  for (const value of ['outdated', 'offline'] as const) {
    expect(html(value, false)).toContain('role="alert"')
    expect(html(value, false)).toContain('Réessayer')
  }
})
