import type { SupabaseClient } from '@supabase/supabase-js'
import type { Row, Table } from './store'

const columns = 'id,number,version,format,data'
function check(error: { message: string } | null) {
  if (error) throw Error(error.message)
}

// La base n’accorde à chaque compte que ses lignes. Le filtre sur le compte évite en plus
// d’écrire avec la session d’un autre compte, ouverte dans un autre onglet.
export function supabaseTable(client: Pick<SupabaseClient, 'from'>): Table {
  const years = () => client.from('school_years')
  return {
    async all(owner) {
      const { data, error } = await years().select(columns).eq('owner', owner)
      check(error)
      return (data ?? []) as Row[]
    },
    async one(owner, id) {
      const { data, error } = await years().select(columns).eq('owner', owner).eq('id', id).maybeSingle()
      check(error)
      return (data ?? undefined) as Row | undefined
    },
    async insert(row) {
      const { error } = await years().insert(row)
      if (error?.code === '23505') return false
      check(error)
      return true
    },
    async update(owner, id, version, content) {
      const { data, error } = await years().update({ data: content })
        .eq('owner', owner).eq('id', id).eq('version', version).select(columns)
      check(error)
      return data?.[0] as Row | undefined
    },
    async remove(owner, id, version) {
      const { data, error } = await years().delete()
        .eq('owner', owner).eq('id', id).eq('version', version).select('id')
      check(error)
      return Boolean(data?.length)
    },
  }
}
