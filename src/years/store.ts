import { isYear, type Year } from './model'

// Une ligne par année. La base fait monter `version` à chaque modification.
export type Row = { id: string; number: number; version: number; format: number; data: unknown }
export type Table = {
  all(owner: string): Promise<Row[]>
  one(owner: string, id: string): Promise<Row | undefined>
  // Faux si la clé ou le numéro est déjà pris.
  insert(row: { id: string; owner: string; number: number; data: unknown }): Promise<boolean>
  // Sans résultat si la ligne a changé ou disparu.
  update(owner: string, id: string, version: number, data: unknown): Promise<Row | undefined>
  remove(owner: string, id: string, version: number): Promise<boolean>
}

export class SaveConflict extends Error {
  name = 'SaveConflict'
}
export class InvalidData extends Error {
  name = 'InvalidData'
}

// La base ne conserve pas l’ordre des clés.
export const canonical = (value: unknown) =>
  JSON.stringify(value, (_, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item,
  )

// Format 1 : l’année telle quelle, sa clé et sa version restant dans les colonnes de la ligne.
function fromRow({ id, number, version, format, data }: Row): Year {
  if (format !== 1 || !isYear(data) || data.id !== number) throw new InvalidData('Année illisible')
  return { ...data, key: id, version }
}

export function yearStore(table: Table, owner: string) {
  async function create(key: string, data: Year): Promise<Year> {
    let number = data.id
    for (let attempt = 0; attempt < 5; attempt++) {
      const next = { ...data, id: number }
      if (await table.insert({ id: key, owner, number, data: next })) return { ...next, key, version: 1 }
      // La clé existe déjà après une réponse perdue. Sinon, un autre onglet a pris ce numéro.
      const found = await table.one(owner, key)
      if (found) {
        if (canonical(found.data) !== canonical({ ...data, id: found.number })) throw new SaveConflict()
        return fromRow(found)
      }
      number = Math.max(number, ...(await table.all(owner)).map((row) => row.number)) + 1
    }
    throw Error('Année non créée')
  }

  return {
    async load() {
      return (await table.all(owner)).sort((a, b) => a.number - b.number).map(fromRow)
    },
    // Renvoie l’année enregistrée, avec sa version et le numéro finalement attribué.
    async save({ key = crypto.randomUUID(), version, ...data }: Year): Promise<Year> {
      if (version === undefined) return create(key, data)
      const row = await table.update(owner, key, version, data)
      if (row) return { ...data, key, version: row.version }
      // Notre écriture a pu réussir alors que sa réponse s’est perdue.
      const found = await table.one(owner, key)
      if (found?.version === version + 1 && canonical(found.data) === canonical(data))
        return { ...data, key, version: found.version }
      throw new SaveConflict()
    },
    async remove({ key = '', version = 0 }: Year) {
      if (await table.remove(owner, key, version)) return
      if (await table.one(owner, key)) throw new SaveConflict()
    },
  }
}
export type YearStore = ReturnType<typeof yearStore>
