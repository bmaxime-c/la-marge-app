import type { Row, Table } from '../../src/years/store'

// Base fictive dans le navigateur : les onglets la partagent et elle survit au rechargement.
// `refus` coupe les écritures, `panne` les lectures.
type Stored = Row & { owner: string }
const rows = (): Stored[] => JSON.parse(localStorage.getItem('base') ?? '[]')
const keep = (next: Stored[]) => {
  localStorage.setItem('base', JSON.stringify(next))
  localStorage.setItem('ecritures', String(Number(localStorage.getItem('ecritures')) + 1))
}
function cut(name: 'refus' | 'panne') {
  if (sessionStorage.getItem(name)) throw Error('Réseau fictif coupé')
}

export const table: Table = {
  async all(owner) {
    cut('panne')
    return rows().filter((row) => row.owner === owner)
  },
  async one(owner, id) {
    cut('panne')
    return rows().find((row) => row.owner === owner && row.id === id)
  },
  async insert(row) {
    cut('refus')
    if (rows().some((r) => r.id === row.id || (r.owner === row.owner && r.number === row.number))) return false
    keep([...rows(), { ...row, version: 1, format: 1 }])
    return true
  },
  async update(owner, id, version, data) {
    cut('refus')
    const found = rows().find((r) => r.owner === owner && r.id === id && r.version === version)
    if (!found) return
    const next = { ...found, data, version: version + 1 }
    keep(rows().map((r) => (r.id === id ? next : r)))
    return next
  },
  async remove(owner, id, version) {
    cut('refus')
    const left = rows().filter((r) => !(r.owner === owner && r.id === id && r.version === version))
    if (left.length === rows().length) return false
    keep(left)
    return true
  },
}
