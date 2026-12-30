import { createClient } from '@supabase/supabase-js'

export function createSupabase(url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  if (!url && !key) return null
  if (!url || !key?.startsWith('sb_publishable_')) {
    throw new Error('Renseignez l’URL Supabase et une clé publiable.')
  }

  return createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: false } })
}

export const createAuth = (url?: string, key?: string) => createSupabase(url, key)?.auth ?? null
