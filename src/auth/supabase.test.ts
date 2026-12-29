import { describe, expect, it, vi } from 'vitest'
// Le rejeu TDD doit aussi pouvoir charger la suite avant l’ajout du module.
const modules = import.meta.glob<{ createAuth: (url?: string, key?: string) => unknown }>(
  './supabase.ts', { eager: true },
)
const createAuth = modules['./supabase.ts']?.createAuth ?? (() => null)

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn(() => ({ auth: {} })) }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

describe('Configuration Supabase Auth', () => {
  it('initialise un client PKCE avec la clé publique du projet', () => {
    expect(createAuth('https://essai.supabase.co', 'sb_publishable_fictive')).not.toBeNull()
    expect(createClient).toHaveBeenLastCalledWith(
      'https://essai.supabase.co',
      'sb_publishable_fictive',
      { auth: { flowType: 'pkce', detectSessionInUrl: false } },
    )
  })

  it('laisse les prévisualisations sans configuration fonctionner sans Supabase', () => {
    expect(createAuth()).toBeNull()
  })

  it('refuse une configuration partielle ou une clé privilégiée', () => {
    expect(() => createAuth('https://essai.supabase.co')).toThrow()
    expect(() => createAuth('https://essai.supabase.co', 'sb_secret_fictive')).toThrow()
  })
})
