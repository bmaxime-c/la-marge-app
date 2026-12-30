import type { Year } from '../years/model'
import { references } from './reference'

// Palette fermée. Ses teintes sont dans `theme.css`, sous le même identifiant.
export const palette = [
  { id: 'bleu', name: 'Bleu' }, { id: 'vert', name: 'Vert' }, { id: 'rouge', name: 'Rouge' },
  { id: 'orange', name: 'Orange' }, { id: 'violet', name: 'Violet' }, { id: 'rose', name: 'Rose' },
  { id: 'turquoise', name: 'Turquoise' }, { id: 'brun', name: 'Brun' }, { id: 'ardoise', name: 'Ardoise' },
] as const
export type Color = (typeof palette)[number]['id']
export type Appearance = { color: Color; abbreviation?: string }
// Matière créée par l’enseignant, sans référence nationale.
export type CustomSubject = Appearance & { id: string; name: string; archived: boolean }
export type Settings = { custom: CustomSubject[]; official: Record<string, Partial<Appearance>> }

export const officials = [...new Map(references.flatMap((r) => r.subjects).map((s) => [s.id, s])).values()]
  .map(({ id, name }) => ({ id, name }))
const defaults: Record<string, Color> = {
  francais: 'bleu', mathematiques: 'rouge', langues: 'violet', eps: 'vert', arts: 'rose',
  sciences: 'turquoise', 'histoire-geographie-emc': 'brun', 'monde-emc': 'orange',
}
export const abbreviationLimit = 8

export function appearance(settings: Settings, id: string): Appearance {
  const own = settings.custom.find((s) => s.id === id) ?? settings.official[id]
  return {
    color: own?.color ?? defaults[id] ?? 'ardoise',
    ...(own?.abbreviation && { abbreviation: own.abbreviation }),
  }
}

// La couleur la moins employée, dans l’ordre de la palette.
function nextColor(settings: Settings): Color {
  const used = [...officials, ...settings.custom].map((s) => appearance(settings, s.id).color)
  const count = (color: Color) => used.filter((c) => c === color).length
  return palette.map((c) => c.id).reduce((best, color) => (count(color) < count(best) ? color : best))
}
export const newSubject = (settings: Settings): CustomSubject => ({
  id: 'perso-' + crypto.randomUUID(),
  name: '',
  color: nextColor(settings),
  archived: false,
})

const sameName = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('fr')
const tooLong = (abbreviation = '') => [...abbreviation.trim()].length > abbreviationLimit
export function abbreviationError(abbreviation?: string) {
  if (tooLong(abbreviation)) return 'Écris ' + abbreviationLimit + ' caractères au plus.'
}
export function subjectError(settings: Settings, { id, name, abbreviation }: CustomSubject) {
  const errors: { name?: string; abbreviation?: string } = {}
  const taken = [...officials, ...settings.custom.filter((s) => !s.archived && s.id !== id)]
  if (!name.trim()) errors.name = 'Indique un nom de matière.'
  else if (taken.some((s) => sameName(s.name) === sameName(name)))
    errors.name = 'Ce nom est déjà pris. Choisis un autre nom.'
  const long = abbreviationError(abbreviation)
  if (long) errors.abbreviation = long
  return errors
}

// Une abréviation vide n’est pas enregistrée.
function tidy<T extends Partial<Appearance>>({ abbreviation, ...rest }: T) {
  return { ...rest, ...(abbreviation?.trim() && { abbreviation: abbreviation.trim() }) }
}
// Ajoute une matière, ou remplace celle de même identifiant.
export function putSubject(settings: Settings, draft: CustomSubject): Settings {
  const saved = tidy({ ...draft, name: draft.name.trim() }) as CustomSubject
  const known = settings.custom.some((s) => s.id === saved.id)
  return {
    ...settings,
    custom: known ? settings.custom.map((s) => (s.id === saved.id ? saved : s)) : [...settings.custom, saved],
  }
}
export const putOfficial = (settings: Settings, id: string, change: Appearance): Settings => ({
  ...settings,
  official: { ...settings.official, [id]: tidy(change) },
})

// Matières personnelles proposées aux nouveaux choix.
export const choices = (settings: Settings) => settings.custom.filter((s) => !s.archived)

// Vrai si un créneau, de n’importe quelle classe ou année, archivée comprise, porte cette matière.
export const used = (years: Year[], id: string) =>
  years.some((y) =>
    y.classes.some((c) => c.grid.some((slot) => (slot as { subject?: unknown } | null)?.subject === id)),
  )
const archive = (settings: Settings, id: string, archived: boolean): Settings => ({
  ...settings,
  custom: settings.custom.map((s) => (s.id === id ? { ...s, archived } : s)),
})
export const retire = (settings: Settings, id: string, inUse: boolean): Settings =>
  inUse ? archive(settings, id, true) : { ...settings, custom: settings.custom.filter((s) => s.id !== id) }
export const restore = (settings: Settings, id: string) => archive(settings, id, false)

const validAppearance = ({ color, abbreviation }: Partial<Appearance>) =>
  (color === undefined || palette.some((c) => c.id === color)) &&
  (abbreviation === undefined || (typeof abbreviation === 'string' && !tooLong(abbreviation)))
const isObject = (value: unknown) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
// Contrôle des matières relues. Une donnée invalide n’est ni affichée ni réécrite.
export function isSettings(value: unknown): value is Settings {
  const { custom, official } = (value ?? {}) as Settings
  return (
    Array.isArray(custom) &&
    isObject(official) &&
    new Set(custom.map((s) => s?.id)).size === custom.length &&
    custom.every(
      (s) =>
        isObject(s) && typeof s.id === 'string' && s.id.startsWith('perso-') &&
        typeof s.name === 'string' && s.name.trim() && typeof s.archived === 'boolean' &&
        s.color !== undefined && validAppearance(s),
    ) &&
    Object.values(official).every((a) => isObject(a) && validAppearance(a))
  )
}
