import { expect, test } from 'vitest'
import { diagnostics, tags, manquants } from './diagnostic'

test('couvre les niveaux A et AA de WCAG 2.0 à 2.2', () => {
  expect(tags).toEqual(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
})

const champ = { id: 'label', tags: ['cat.forms', 'wcag412'], nodes: [{ target: ['#destination'] }] }

test('identifie le champ et le critère de la violation', () => {
  expect(diagnostics({ violations: [champ], incomplete: [] })).toEqual(['Violation · label · wcag412 · #destination'])
})

test('demande une vérification des incertitudes sans exposer de valeur privée', () => {
  const doute = { ...champ, id: 'color-contrast', tags: ['wcag143'], nodes: [{ target: ['#Test-A'] }] }
  expect(diagnostics({ violations: [], incomplete: [doute] })).toEqual(['À vérifier · color-contrast · wcag143 · élément 1'])
})

test('accepte les contrôles sans anomalie', () => {
  expect(diagnostics({ violations: [], incomplete: [] })).toEqual([])
})

test('un état répété ne compense pas une analyse manquante sur Edge sombre', () => {
  const etats = ['Accueil', 'Dialogue ouvert · destination vide', 'Erreur de destination', 'Dialogue fermé', 'Aperçu du report']
  const scans = ['chrome', 'msedge'].flatMap(n => ['light', 'dark'].flatMap(t => etats.map(e => n + '/' + t + '/' + e)))
  expect(manquants(new Set(scans))).toEqual([])
  scans.pop()
  expect(manquants(new Set([...scans, scans[0]]))).toEqual(['msedge/dark/Aperçu du report'])
})
