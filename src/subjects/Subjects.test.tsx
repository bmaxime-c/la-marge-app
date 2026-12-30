import { renderToStaticMarkup } from 'react-dom/server'
import { assert, expect, test } from 'vitest'
import { Theme } from '../Theme'
import type { Saved } from './store'
// Le rejeu TDD charge aussi cette suite sur main, avant ces changements.
const screens = import.meta.glob<typeof import('./Subjects')>('./Subjects.tsx', { eager: true })
const forms = import.meta.glob<typeof import('./SubjectForm')>('./SubjectForm.tsx', { eager: true })

const mine: Saved = {
  version: 1,
  data: {
    custom: [
      { id: 'perso-1', name: 'Jardin', color: 'vert', archived: false },
      { id: 'perso-2', name: 'Chorale', color: 'rose', archived: true },
    ],
    official: { eps: { color: 'brun', abbreviation: 'EPS' } },
  },
}
const store = { load: () => new Promise<never>(() => {}), save: () => new Promise<never>(() => {}) }
function screen(props: { level?: 'CP'; store?: typeof store; initial?: Saved }) {
  const Subjects = screens['./Subjects.tsx']?.Subjects
  assert.isDefined(Subjects)
  return renderToStaticMarkup(<Theme><Subjects year={2026} {...props} /></Theme>)
}

test('C1 et C2 · lister ses matières sans choisir de niveau, sans volume national', () => {
  const html = screen({ store, initial: mine })
  expect(html).toContain('Mes matières')
  expect(html).toMatch(/<div class="card">.*data-color="vert".*Jardin.*Sans volume national/s)
  expect(html).toContain('Couleur : Vert')
  expect(html).not.toContain('Chorale')
  expect(html).toContain('Créer une matière')
  expect(html).toContain('Matières archivées')
  expect(html).toContain('nom de personne')
})

test('C4 · montrer l’abréviation et la couleur d’une matière officielle sous son nom complet', () => {
  const html = screen({ level: 'CP', store, initial: mine })
  expect(html).toContain('Éducation physique et sportive')
  expect(html).toContain('<span class="badge" data-color="brun">EPS</span>')
  expect(html).toContain('Personnaliser Éducation physique et sportive')
  expect(html).toContain('108\u00a0h')
  expect(html).toContain('aria-labelledby="matiere-eps"')
})

test('garder le crayon dans une colonne dédiée, en fin de ligne', () => {
  const html = screen({ level: 'CP', store, initial: mine })
  expect(html.match(/<th scope="col"/g)).toHaveLength(4)
  const rows = html.match(/<tbody>.*<\/tbody>/s)?.[0].split('</tr>').slice(0, -1) ?? []
  expect(rows).toHaveLength(7)
  for (const row of rows) {
    expect(row).toMatch(/<td class="row-actions"><button[^>]*>.*Personnaliser .*<\/button><\/td>$/s)
    expect(row.split('</th>')[0]).not.toContain('<button')
  }
})

test('C11 · tant que les matières chargent, consulter sans créer ni personnaliser', () => {
  const html = screen({ level: 'CP', store })
  expect(html).toContain('Chargement de tes matières')
  expect(html).toContain('<table')
  expect(html).not.toContain('Créer une matière')
  expect(html).not.toContain('Personnaliser')
})

test('C1 et C10 · le formulaire exige seulement le nom et nomme chaque couleur', () => {
  const SubjectForm = forms['./SubjectForm.tsx']?.SubjectForm
  assert.isDefined(SubjectForm)
  const html = renderToStaticMarkup(
    <Theme>
      <SubjectForm settings={mine.data} draft={{ id: 'perso-3', name: '', color: 'bleu', archived: false }}
        busy={false} onSave={() => {}} onCancel={() => {}} />
    </Theme>,
  )
  expect(html.match(/required=""/g)).toHaveLength(1)
  expect(html).toContain('Abréviation (facultative)')
  expect(html.match(/type="radio"/g)).toHaveLength(9)
  for (const name of ['Bleu', 'Vert', 'Rouge', 'Orange', 'Violet', 'Rose', 'Turquoise', 'Brun', 'Ardoise'])
    expect(html).toContain(name)
})
