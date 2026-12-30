import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import type { Classroom, ClassPeriod, Year } from './model'
// Le rejeu TDD charge également cette suite sur main, avant la création du composant.
const modules = import.meta.glob<typeof import('./Periods')>('./Periods.tsx', { eager: true })

const day = { start: '08:30', end: '16:30', recesses: [], lunch: { start: '11:30', end: '14:00' } }
const cpA = (periods?: ClassPeriod[], hours = true): Classroom => ({
  id: 1, name: 'CP A', archived: false, grid: [], periods,
  hours: hours ? { days: ['monday', 'tuesday', 'thursday', 'friday'], week: day } : undefined,
})
const year: Year = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
  classes: [], holidays: [
    { name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' },
    { name: 'Noël', start: '2026-12-19', end: '2027-01-03' },
  ],
}
const one = { id: 1, name: 'Période 1', start: '2026-09-01', end: '2026-10-16' }
const two = { id: 2, name: 'Période 2', start: '2026-11-02', end: '2026-12-11' }
// Texte lu par l’enseignant, sans balises ni espaces insécables.
const text = (html: string) =>
  Array.from(html.matchAll(/>([^<]+)/g), (part) => part[1]).join(' ').replace(/[\s\u00a0]+/g, ' ')

function render(props: { year?: Year; classroom?: Classroom; draft?: ClassPeriod }) {
  const Periods = modules['./Periods.tsx']?.Periods
  assert.isDefined(Periods)
  return renderToStaticMarkup(
    <Theme>
      <Periods {...props} today="2026-09-20" busy={false} onDraft={() => {}} onChange={() => {}} onHours={() => {}} />
    </Theme>,
  )
}

test('C8 · sans année ou sans classe active, dire quoi choisir et où', () => {
  for (const [props, what] of [[{}, 'une année'], [{ year }, 'une classe']] as const) {
    const html = render(props)
    expect(text(html)).toContain(what)
    expect(html).toMatch(/<a href="#annee-et-classes"/)
    expect(text(html)).not.toContain('Créer')
  }
})

test('C8 · sans horaires, expliquer et proposer de les régler', () => {
  const html = render({ year, classroom: cpA(undefined, false) })
  expect(text(html)).toContain('Règle d’abord les horaires de CP A')
  expect(text(html)).toContain('Régler les horaires')
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Créer la première période/)
})

test('C1 · sans période, proposer de créer la première', () => {
  const html = text(render({ year, classroom: cpA() }))
  expect(html).toContain('Périodes · CP A')
  expect(html).toContain('Créer la première période')
  expect(html).not.toContain('sans période')
})

test('C1 · préremplir le formulaire avec le nom et les dates proposés', () => {
  const html = render({ year, classroom: cpA(), draft: one })
  expect(text(html)).toContain('Nouvelle période')
  for (const value of ['value="Période 1"', 'value="2026-09-01"', 'value="2026-10-16"', 'type="date"'])
    expect(html).toContain(value)
})

test('C1 C4 · lister les périodes, leur état et leur volume, puis les jours sans période', () => {
  const html = text(render({ year, classroom: cpA([two, one]) }))
  for (const part of [
    'Période 1', 'Du 1er septembre 2026 au 16 octobre 2026', 'Brouillon · 27 jours · 148 h 30', 'Période affichée',
    'Choisir Période 2', 'Modifier Période 2', 'Supprimer Période 2',
    'du 14 décembre 2026 au 18 décembre 2026 · 4 jours',
  ]) expect(html).toContain(part)
  expect(html.indexOf('Période 1')).toBeLessThan(html.indexOf('Période 2'))
  expect(html).not.toContain('Choisir Période 1')
})

test('C6 · année couverte, garder la création visible et expliquer pourquoi elle est indisponible', () => {
  const html = render({ year, classroom: cpA([{ ...one, end: year.end }]) })
  expect(text(html)).toContain('Raccourcis une période')
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Créer une période/)
})
