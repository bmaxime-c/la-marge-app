import type { SupabaseClient } from '@supabase/supabase-js'
import type { SettingsRow, SettingsTable } from './store'

const columns = 'version,format,data'
function check(error: { message: string } | null) {
  if (error) throw Error(error.message)
}

// La base n’accorde à chaque compte que sa ligne. Le filtre sur le compte évite en plus
// d’écrire avec la session d’un autre compte, ouverte dans un autre onglet.
export function subjectTable(client: Pick<SupabaseClient, 'from'>): SettingsTable {
  const rows = () => client.from('subject_settings')
  return {
    async get(owner) {
      const { data, error } = await rows().select(columns).eq('owner', owner).maybeSingle()
      check(error)
      return (data ?? undefined) as SettingsRow | undefined
    },
    async insert(owner, content) {
      const { error } = await rows().insert({ owner, data: content })
      if (error?.code === '23505') return false
      check(error)
      return true
    },
    async update(owner, version, content) {
      const { data, error } = await rows().update({ data: content })
        .eq('owner', owner).eq('version', version).select(columns)
      check(error)
      return data?.[0] as SettingsRow | undefined
    },
  }
}
