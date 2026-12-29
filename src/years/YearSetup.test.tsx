import { renderToStaticMarkup as render } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import type { Year } from './model'
import { Years } from './Years'
// Le rejeu TDD charge également cette suite sur main, avant la création des modules.
const setups = import.meta.glob<typeof import('./YearSetup')>('./YearSetup.tsx', { eager: true })
const calendars = import.meta.glob<typeof import('./calendar')>('./calendar.ts', { eager: true })
const year: Year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false, periods: [],
  classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }],
  activeClass: 1, wednesday: true,
  exceptions: [{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }],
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
    <Years owner="A" folder={{} as FileSystemDirectoryHandle} initial={years} tab={tab}
      onMove={async () => ''} onFailure={nothing} />
  </Theme>,
)

test('créer une année en trois étapes toujours visibles, sans régler les vacances à la première', () => {
  const html = setup(1)
  expect(html).toMatch(/aria-current="step"[\s\S]*Année[\s\S]*Jours d’école[\s\S]*Classes/)
  for (const text of ['Corse', 'Académie', 'Rentrée des élèves', 'Dernier jour de classe', 'Continuer vers les jours d’école'])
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

test('régler vacances, mercredi et jours particuliers sur la seule étape Jours d’école', () => {
  const html = setup(2, { classes: [], activeClass: undefined })
  for (const text of [
    'communs à toutes les classes', 'Il y a école le mercredi matin', 'Modifier Vacances de la Toussaint',
    'Reprise le lundi 2 novembre 2026', 'Ajouter des vacances', 'septembre 2026', 'Mois suivant',
    'Rétablir le mardi 3 novembre 2026', 'Rétablir le samedi 7 novembre 2026', 'Continuer vers les classes',
  ]) expect(html).toContain(text)
  expect(html).toMatch(/type="checkbox"[^>]*checked/)
  expect(html).toMatch(/<button[^>]*><span[^>]*>Fermer le mardi 1 septembre 2026, Jour de classe</)
  expect(html).not.toContain('Créer une classe')
})

test('conseiller deux classes pour un double niveau et annoncer que l’année sera figée', () => {
  const html = setup(3)
  expect(html).toContain('Pour un double niveau, crée deux classes')
  expect(html).toContain('maths')
  expect(html).toContain('ne se modifient plus')
  expect(html).toContain('Créer l’année')
  expect(html).not.toContain('une seule classe')
})

test('après création, consulter l’année et ses jours d’école sans pouvoir les modifier', () => {
  const other = { ...year, id: 2, name: '2027-2028', start: '2099-09-01', end: '2100-07-02' }
  for (const tab of [1, 2, 3]) {
    const html = page([year, other], tab)
    expect(html.match(/aria-current="true"/g) ?? []).toHaveLength(1)
    expect(html).toContain('Jours d’école')
    for (const text of ['Modifier l’année', 'Modifier Vacances', 'Ajouter des vacances', 'type="checkbox"', 'type="date"', 'Rétablir'])
      expect(html).not.toContain(text)
    expect(html.split('Autres années').at(-1)).toContain('Activer le n° 2')
  }
  const days = page([year], 2)
  for (const text of ['mercredi matin', 'Reprise le lundi 2 novembre 2026', 'mardi 3 novembre 2026', 'fermé', 'samedi 7 novembre 2026', 'ouvert'])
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
  const html = page([{ ...year, holidays: [{ name: 'Pont', start: '2027-05-07', end: '2027-05-07' }] }], 2)
  expect(html).toMatch(/Le 7 mai 2027[\s\S]*Reprise le lundi 10 mai 2027/)
  expect(html).not.toContain('au 7 mai')
})

test('fermer ou ouvrir un jour d’un seul geste, puis le rétablir', () => {
  const calendar = calendars['./calendar.ts']
  assert.isDefined(calendar)
  const { toggleDay } = calendar
  assert.isFunction(toggleDay)
  const start = { ...year, wednesday: true, exceptions: [] }
  const closed = toggleDay(start, '2026-11-03')
  expect(closed.exceptions).toEqual([{ date: '2026-11-03', open: false }])
  expect(toggleDay(closed, '2026-11-03').exceptions).toEqual([])
  expect(toggleDay(start, '2026-11-04').exceptions).toEqual([{ date: '2026-11-04', open: false }])
  expect(toggleDay(start, '2026-11-07').exceptions).toEqual([{ date: '2026-11-07', open: true }])
  expect(toggleDay(start, '2026-11-11').exceptions).toEqual([{ date: '2026-11-11', open: true }])
})

test('distinguer école, matin, vacances, férié, repos et jour changé', () => {
  const calendar = calendars['./calendar.ts']
  assert.isDefined(calendar)
  const { lookOf } = calendar
  assert.isFunction(lookOf)
  const days = ['2026-11-02', '2026-11-04', '2026-10-20', '2026-11-11', '2026-11-08', '2026-11-03', '2026-11-07', '1999-01-01']
  expect(days.map((day) => lookOf(year, day))).toEqual([
    'school', 'morning', 'holiday', 'public', 'rest', 'closed', 'open', 'outside',
  ])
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
  const plain = { ...year, exceptions: [], custom: false }
  expect(page([plain])).toContain('Aucune date personnalisée')
  expect(page([{ ...plain, custom: true }])).toContain('Dates personnalisées')
  // Une année enregistrée avant ce repère garde ses jours changés comme indice.
  expect(page([year])).toContain('Dates personnalisées')
  expect(page([year])).not.toMatch(/vacances : \d|4 jours/)
})
