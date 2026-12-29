import { expect, test, vi } from 'vitest'
import { resolveConfig } from 'vite'

const prod = 'xeosgdmtmhgmsbjacfjh'
const ref = 'abcdefghijklmnopqrst'
const config = () => resolveConfig({ logLevel: 'silent' }, 'build')

test.each([
  ['', ''],
  [prod, 'sb_publishable_production'],
  ['zuwywpxknczstjzmzakg', 'sb_publishable_shared'],
  [ref, 'sb_secret_forbidden'],
  [ref, ''],
  [ref, 'sb_publishable_branch'],
  ['invalid', 'sb_publishable_invalid'],
])('la preview utilise uniquement la-marge-preview malgré la cible héritée %s', async (id, key) => {
  try {
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('SUPABASE_URL', id ? 'https://' + id + '.supabase.co' : '')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', key)
    vi.stubEnv('VITE_SUPABASE_URL', 'https://' + prod + '.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_production')
    const { define, env } = await config()
    expect(env.VITE_SUPABASE_URL).toBeUndefined()
    expect(env.VITE_SUPABASE_PUBLISHABLE_KEY).toBeUndefined()
    expect(define['import.meta.env.VITE_SUPABASE_URL']).toBe('"https://zuwywpxknczstjzmzakg.supabase.co"')
    const publicKey = JSON.parse(define['import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY'])
    expect(publicKey).toMatch(/^sb_publishable_[a-zA-Z0-9_-]+$/)
    expect(publicKey).not.toBe(key)
    expect(publicKey).not.toBe('sb_publishable_production')
    expect(define['import.meta.env.LM_PREVIEW']).toBe('"true"')
  } finally {
    vi.unstubAllEnvs()
  }
})

test.each([ref, 'zuwywpxknczstjzmzakg'])('la production refuse le projet de test %s', async (id) => {
  try {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://' + id + '.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
    vi.stubEnv('VERCEL_ENV', 'production')
    await expect(config()).rejects.toThrow(/Supabase/)
    vi.stubEnv('VITE_SUPABASE_URL', 'https://' + prod + '.supabase.co')
    expect((await config()).define['import.meta.env.LM_PREVIEW']).toBe('"false"')
  } finally {
    vi.unstubAllEnvs()
  }
})

test('le fichier de recette est indépendant du fichier de production', async () => {
  try {
    vi.stubEnv('LM_PREVIEW', 'true')
    const { read } = await import('../src/years/model')
    const getFileHandle = vi.fn().mockRejectedValue(new DOMException('', 'NotFoundError'))
    await read({ getFileHandle }, 'test')
    expect(getFileHandle).toHaveBeenCalledWith('la-marge-annees-preview.json')
  } finally {
    vi.unstubAllEnvs()
  }
})
