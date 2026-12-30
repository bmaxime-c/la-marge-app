import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import type { Year } from './model'
import { Years } from './Years'
import { ClassEditor } from './Classes'
// Le rejeu TDD charge également cette suite sur main, avant la création des modules.
const setups = import.meta.glob<typeof import('./YearSetup')>('./YearSetup.tsx', { eager: true })
const calendars = import.meta.glob<typeof import('./calendar')>('./calendar.ts', { eager: true })
const year: Year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false, periods: [],
  classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }],
  activeClass: 1, custom: true,
  publicHolidays: [{ date: '2026-11-11', name: 'Armistice de 1918' }, { date: '2027-03-26', name: 'Vendredi saint' }],
  holidays: [{ name: 'Vacances de la Toussaint', start: '2026-10-17', end: '2026-11-01' }],
}
const nothing = () => {}
function setup(step: number, change: Partial<Year> = {}) {
  const found = setups['./YearSetup.tsx']
  assert.isDefined(found)
  const { YearSetup } = found
  return render(
    <Theme>
      <YearSetup year={{ ...year, start: '2026-09-01', end: '2027-07-02', ...change }} step={step} busy={false}
        onCreate={nothing} onCancel={nothing} />
    </Theme>,
  )
}
const page = (years: Year[], tab?: number) => render(
  <Theme>
    <Years store={{} as never} initial={years} tab={tab} />
  </Theme>,
)

test('créer une année en trois étapes toujours visibles, sans régler les vacances à la première', () => {
  const html = setup(1)
  expect(html).toMatch(/aria-current="step"[\s\S]*Année[\s\S]*Jours non travaillés[\s\S]*Classes/)
  for (const text of ['Corse', 'Académie', 'Rentrée des élèves', 'Dernier jour de classe', 'Continuer vers les jours non travaillés'])
    expect(html).toContain(text)
  expect(html).not.toContain('Guadeloupe')
  expect(html).not.toContain('Vacances de la Toussaint')
  expect(html).not.toContain('Intitulé')
})

test('attendre l’académie avant de demander des dates', () => {
  const html = setup(1, { academy: '', start: '', end: '' })
  expect(html).toContain('Choisis ton académie')
  expect(html).not.toContain('Rentrée des élèves')
})

test('applique le contour de focus partagé aux champs de saisie', () => {
  expect(setup(1).match(/<input\b[^>]*\bmantine-focus-always\b/g) ?? []).toHaveLength(2)
})

test('employer la liste déroulante partagée pour l’année et l’académie', () => {
  expect(setup(1).match(/<label class="select">/g)).toHaveLength(2)
})

test('régler vacances et jours fériés sur la seule étape Jours non travaillés, sans mercredi ni matinée', () => {
  const html = setup(2, { classes: [], activeClass: undefined })
  for (const text of [
    'toutes les classes', 'Modifier Vacances de la Toussaint', 'Reprise le lundi 2 novembre 2026', 'Ajouter des vacances',
    'Modifier Armistice de 1918', 'mercredi 11 novembre 2026', 'Modifier Vendredi saint', 'Ajouter un jour férié',
    'Rétablir les dates officielles', 'septembre 2026', 'Mois suivant', 'Continuer vers les classes',
  ]) expect(html).toContain(text)
  expect(html).not.toContain('type="checkbox"')
  expect(html).not.toMatch(/matin|Fermer le|Ouvrir le/)
  expect(html).not.toContain('Créer une classe')
  const legend = html.split('aria-label="Légende"')[1]!.split('</ul>')[0]!
  expect(Array.from(legend.matchAll(/<\/span>([^<]+)<\/li>/g), (part) => part[1])).toEqual(['Vacances', 'Jour férié', 'Dimanche'])
})

test('proposer les jours fériés nationaux au départ, sans rien à rétablir', () => {
  const html = setup(2, { publicHolidays: undefined, holidays: [] })
  for (const name of ['Armistice de 1918', 'Lundi de Pâques', 'Ascension']) expect(html).toContain('Modifier ' + name)
  expect(html).not.toContain('Rétablir les dates officielles')
})

test('n’agir que sur les jours travaillés du calendrier', () => {
  const html = setup(2, { publicHolidays: [{ date: '2026-09-16', name: 'Pont' }], holidays: [{ name: 'Repos', start: '2026-09-21', end: '2026-09-22' }] })
  const cell = (day: string) => html.split('data-day="' + day + '"')[1]!.split('</td>')[0]!
  for (const day of ['2026-09-02', '2026-09-05'])
    expect(cell(day)).toMatch(/<button[\s\S]*Ajouter un jour férié le /)
  for (const [day, reason] of [['2026-09-13', 'Dimanche'], ['2026-09-16', 'Pont'], ['2026-09-21', 'Repos']] as const) {
    expect(cell(day)).not.toContain('<button')
    expect(cell(day)).toContain(reason)
  }
})

test('conseiller deux classes pour un double niveau et annoncer que l’année sera figée', () => {
  const html = setup(3)
  expect(html).toContain('Pour un double niveau, crée deux classes')
  expect(html).toContain('maths')
  expect(html).toContain('ne se modifient plus')
  expect(html).toContain('Créer l’année')
  expect(html).not.toContain('une seule classe')
})

test('après création, consulter l’année et ses jours non travaillés sans pouvoir les modifier', () => {
  const other = { ...year, id: 2, name: '2027-2028', start: '2099-09-01', end: '2100-07-02' }
  for (const tab of [1, 2, 3]) {
    const html = page([year, other], tab)
    expect(html.match(/aria-current="true"/g) ?? []).toHaveLength(1)
    expect(html).toContain('Jours non travaillés')
    for (const text of ['Modifier l’année', 'Modifier Vacances', 'Ajouter', 'type="checkbox"', 'type="date"', 'Rétablir'])
      expect(html).not.toContain(text)
    expect(html.split('Autres années').at(-1)).toContain('Activer le n° 2')
  }
  const days = page([year], 2)
  for (const text of ['Reprise le lundi 2 novembre 2026', 'Armistice de 1918', 'Vendredi saint', 'vendredi 26 mars 2027'])
    expect(days).toContain(text)
})

test('ouvrir une année sur ses classes et rappeler le conseil sur le double niveau', () => {
  const html = page([year])
  expect(html).toContain('Renommer CP A')
  expect(html).toContain('Pour un double niveau, crée deux classes')
})

test('expliquer comment corriger une année selon ce qu’elle contient', () => {
  expect(page([{ ...year, classes: [], activeClass: undefined }], 1)).toContain('supprime-la puis crée-la à nouveau')
  expect(page([year], 1)).toContain('Supprime d’abord ses classes')
  const used = page([{ ...year, classes: [{ id: 1, name: 'CP A', archived: false, grid: ['lecture'] }] }], 1)
  expect(used).toContain('Archiver cette année')
  expect(used).not.toContain('crée-la à nouveau')
})

test('refuser une reprise avant le premier jour et garder un pont d’un seul jour', () => {
  const calendar = calendars['./calendar.ts']
  assert.isDefined(calendar)
  assert.isFunction(calendar.breakError)
  const draft = { ...year, start: '2026-09-01', end: '2027-07-02' }
  expect(calendar.breakError(draft, { name: 'Noël', start: '2026-12-19', back: '2026-12-19' })).toContain('La reprise')
  expect(calendar.breakError(draft, { name: 'Noël', start: '2026-12-19', back: '2028-01-04' })).toContain('Choisis des dates')
  expect(calendar.breakError(draft, { name: ' ', start: '2026-12-19', back: '2027-01-04' })).toContain('nom')
  expect(calendar.breakError(draft, { name: 'Pont', start: '2027-05-07', back: '2027-05-08' })).toBeUndefined()
})

test('écrire un pont d’un seul jour avec une seule date', () => {
  const html = page([{ ...year, publicHolidays: undefined, holidays: [{ name: 'Pont', start: '2027-05-07', end: '2027-05-07' }] }], 2)
  expect(html).toMatch(/Le 7 mai 2027[\s\S]*Reprise le lundi 10 mai 2027/)
  expect(html).not.toContain('au 7 mai')
})

test('agir sur chaque classe depuis sa carte, sans la choisir d’abord', () => {
  const html = page([{ ...year, classes: [{ id: 1, name: 'CP A', archived: false, grid: ['lecture'] }, { id: 2, name: 'CP B', archived: false, grid: [] }] }])
  for (const text of ['Renommer CP A', 'Renommer CP B', 'Classe active'])
    expect(html).toContain(text)
  expect(html).toMatch(/Choisir<span[^>]*> CP B</)
  // Une action importante garde un mot visible à côté de son icône.
  expect(html).toMatch(/Archiver<span[^>]*> CP A</)
  expect(html).toMatch(/Supprimer<span[^>]*> CP B</)
})

test('indiquer seulement si des dates ont été personnalisées', () => {
  const plain = { ...year, custom: false }
  expect(page([plain])).toContain('Aucune date personnalisée')
  expect(page([{ ...plain, custom: true }])).toContain('Dates personnalisées')
  expect(page([year])).not.toMatch(/vacances : \d|4 jours/)
})

test('préparer chaque nouvelle année avec sa propre clé, avant tout enregistrement', () => {
  const blank = setups['./YearSetup.tsx']?.blank
  assert.isDefined(blank)
  const first = blank([])
  assert.isString(first.key)
  expect(first.key).toMatch(/^[0-9a-f-]{36}$/)
  expect(first.version).toBeUndefined()
  expect(blank([]).key).not.toBe(first.key)
})

test('conseiller de ne mettre aucun nom de personne dans un nom de classe', () => {
  const html = render(
    <Theme>
      <ClassEditor year={year} draft={{ id: 2, name: '', archived: false, grid: [] }} busy={false}
        onSave={nothing} onCancel={nothing} />
    </Theme>,
  )
  expect(html).toContain('N’indique aucun nom de personne.')
})
