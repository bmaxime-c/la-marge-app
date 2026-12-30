import { canonical, InvalidData, SaveConflict } from '../years/store'
import { isSettings, type Settings } from './model'

// Une ligne par compte. La base fait monter `version` à chaque modification.
export type SettingsRow = { version: number; format: number; data: unknown }
export type SettingsTable = {
  get(owner: string): Promise<SettingsRow | undefined>
  // Faux si le compte a déjà sa ligne.
  insert(owner: string, data: Settings): Promise<boolean>
  // Sans résultat si la ligne a changé.
  update(owner: string, version: number, data: Settings): Promise<SettingsRow | undefined>
}
// Une version absente signale des matières jamais enregistrées.
export type Saved = { data: Settings; version?: number }

// Format 1 : les matières personnelles et les réglages des matières officielles.
function fromRow({ version, format, data }: SettingsRow): Saved {
  if (format !== 1 || !isSettings(data)) throw new InvalidData('Matières illisibles')
  return { data, version }
}

export function subjectStore(table: SettingsTable, owner: string) {
  return {
    async load(): Promise<Saved> {
      const row = await table.get(owner)
      return row ? fromRow(row) : { data: { custom: [], official: {} } }
    },
    async save({ data, version }: Saved): Promise<Saved> {
      if (version === undefined) {
        if (await table.insert(owner, data)) return { data, version: 1 }
      } else {
        const row = await table.update(owner, version, data)
        if (row) return { data, version: row.version }
      }
      // Notre écriture a pu réussir alors que sa réponse s’est perdue.
      const found = await table.get(owner)
      const expected = (version ?? 0) + 1
      if (found?.version === expected && canonical(found.data) === canonical(data))
        return { data, version: expected }
      throw new SaveConflict()
    },
  }
}
export type SubjectStore = ReturnType<typeof subjectStore>
