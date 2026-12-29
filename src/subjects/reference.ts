export const levels = ['CP', 'CE1', 'CE2', 'CM1', 'CM2'] as const
export type Level = (typeof levels)[number]
// Volume annuel en heures et moyenne hebdomadaire en minutes, tels que publiés.
export type Subject = { id: string; name: string; annual: number; weekly: number }
export type Reference = {
  // Identifiant permanent. Une correction ajoute une version sans modifier les précédentes.
  version: string
  // Années de rentrée concernées pour chaque niveau.
  applies: Partial<Record<Level, readonly number[]>>
  source: { title: string; url: string }
  subjects: readonly Subject[]
}

const hours = (h: number, minutes = 0) => h * 60 + minutes
const decree = {
  title: 'Arrêté du 9 novembre 2015, article 2',
  url: 'https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000031519252',
}
const maths = { id: 'mathematiques', name: 'Mathématiques', annual: 180, weekly: hours(5) }
const languages = { id: 'langues', name: 'Langues vivantes (étrangères ou régionales)', annual: 54, weekly: hours(1, 30) }
const sport = { id: 'eps', name: 'Éducation physique et sportive', annual: 108, weekly: hours(3) }
const arts = { id: 'arts', name: 'Enseignements artistiques', annual: 72, weekly: hours(2) }
const history = { id: 'histoire-geographie-emc', name: 'Histoire-géographie, enseignement moral et civique' }
const cycle2 = [
  { id: 'francais', name: 'Français', annual: 360, weekly: hours(10) }, maths, languages, sport, arts,
]

// Ajouter les nouvelles versions à la fin. Ne jamais modifier ni retirer une version publiée.
export const references: readonly Reference[] = [
  {
    version: 'cycle-2-2015',
    applies: { CE1: [2026], CE2: [2026] },
    source: decree,
    subjects: [
      ...cycle2,
      { id: 'monde-emc', name: 'Questionner le monde, enseignement moral et civique', annual: 90, weekly: hours(2, 30) },
    ],
  },
  {
    version: 'cycle-2-2026',
    applies: { CP: [2026, 2027], CE1: [2027], CE2: [2027] },
    source: {
      title: 'Arrêté du 12 juin 2026 modifiant l’arrêté du 9 novembre 2015',
      url: 'https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000054421246',
    },
    subjects: [
      ...cycle2,
      { id: 'sciences', name: 'Sciences et technologie', annual: 40, weekly: hours(1, 10) },
      { ...history, annual: 50, weekly: hours(1, 20) },
    ],
  },
  {
    version: 'cycle-3-2015',
    applies: { CM1: [2026, 2027], CM2: [2026, 2027] },
    source: decree,
    subjects: [
      { id: 'francais', name: 'Français', annual: 288, weekly: hours(8) }, maths, languages, sport,
      { id: 'sciences', name: 'Sciences et technologie', annual: 72, weekly: hours(2) }, arts,
      { ...history, annual: 90, weekly: hours(2, 30) },
    ],
  },
]

// La dernière version ajoutée s’applique aux nouveaux choix.
export const reference = (level: Level, year: number, list = references) =>
  list.filter((r) => r.applies[level]?.includes(year)).at(-1)
// Une période validée retrouve ici la version qu’elle a conservée.
export const version = (id: string, list = references) => list.find((r) => r.version === id)

// Un créneau sans matière est une pause ou du temps libre.
export type Slot = { subject?: string; minutes: number; levels: readonly Level[]; activities: readonly string[] }
type Custom = { id: string; name: string }
export type Row = Custom & {
  minutes: number
  share: number
  national?: { annual: number; weekly: number; share: number }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

// Compare le temps planifié d’un niveau à sa référence nationale.
export function compare(level: Level, slots: readonly Slot[], official: Reference, custom: readonly Custom[] = []) {
  const planned = slots.filter((s) => s.subject !== undefined && s.levels.includes(level))
  const total = sum(planned.map((s) => s.minutes))
  const annual = sum(official.subjects.map((s) => s.annual))
  const row = ({ id, name }: Custom, national?: Row['national']): Row => {
    const minutes = sum(planned.filter((s) => s.subject === id).map((s) => s.minutes))
    return { id, name, minutes, share: total ? minutes / total : 0, national }
  }
  // Une matière officielle d’un autre niveau peut figurer dans un créneau commun, sans cible ici.
  const others = [...references.flatMap((r) => r.subjects), ...custom]
  const extra = [...new Set(planned.map((s) => s.subject))]
    .filter((id) => !official.subjects.some((s) => s.id === id))
    .map((id) => {
      const found = others.find((s) => s.id === id)
      if (!found) throw Error('Matière inconnue')
      return row(found)
    })
  return {
    total,
    rows: [
      ...official.subjects.map((s) => row(s, { annual: s.annual, weekly: s.weekly, share: s.annual / annual })),
      ...extra,
    ],
  }
}
