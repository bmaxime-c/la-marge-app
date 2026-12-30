import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'
import { bouton, couper, disque, rouvrir, semer, titre } from './base'

const day = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const classe = (id: number, name: string, change = {}) => ({
  id, name, archived: false, grid: [],
  hours: { days: ['monday', 'tuesday', 'thursday', 'friday'], week: day }, ...change,
})
const annee = (classes: object[] = [classe(1, 'CP A'), classe(2, 'CP B')]) => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
  activeClass: 1, periods: [], classes, holidays: [
    { name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' },
    { name: 'Noël', start: '2026-12-19', end: '2027-01-03' },
    { name: 'Hiver', start: '2027-02-13', end: '2027-02-28' },
    { name: 'Printemps', start: '2027-04-10', end: '2027-04-25' },
  ],
})

async function menu(page: Page, name: string) {
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name }).click()
}
async function ouvrir(page: Page, year: object = annee()) {
  await page.clock.setFixedTime(new Date('2026-09-10T10:00:00+02:00'))
  await semer(page, [year])
  await rouvrir(page)
  await menu(page, 'Semaine type')
}
const champ = (page: Page, name: string) => page.getByLabel(name)
const enregistre = (page: Page) => expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
const periodes = (page: Page) => titre(page, 'Périodes · CP A')
const etroit = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 400, height: 900 })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Périodes · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('créer, ajuster et retrouver deux périodes au clavier', async ({ page }) => {
      await ouvrir(page)
      await expect(titre(page, 'Semaine type')).toBeFocused()
      await analyser(page, 'Sans période')
      await bouton(page, 'Créer la première période').press('Enter')
      await expect(champ(page, 'Nom de la période')).toBeFocused()
      await expect(champ(page, 'Nom de la période')).toHaveValue('Période 1')
      await expect(champ(page, 'Premier jour')).toHaveValue('2026-09-01')
      await expect(champ(page, 'Dernier jour')).toHaveValue('2026-10-16')
      await analyser(page, 'Nouvelle période')
      await etroit(page)
      await page.keyboard.press('Enter')
      await enregistre(page)
      await expect(periodes(page)).toBeFocused()
      await expect(page.getByText('Brouillon · 27 jours · 148 h 30')).toBeVisible()
      await bouton(page, 'Créer une période').press('Enter')
      await expect(champ(page, 'Premier jour')).toHaveValue('2026-11-02')
      await expect(champ(page, 'Dernier jour')).toHaveValue('2026-12-18')
      await champ(page, 'Premier jour').fill('2026-10-16')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toContainText('chevauchent Période 1')
      await expect(champ(page, 'Premier jour')).toBeFocused()
      await expect(champ(page, 'Dernier jour')).toHaveValue('2026-12-18')
      await analyser(page, 'Chevauchement refusé')
      await champ(page, 'Premier jour').fill('2026-11-02')
      await page.keyboard.press('Enter')
      await expect(page.getByText('Brouillon · 28 jours · 154 h')).toBeVisible()
      await bouton(page, 'Modifier Période 2').press('Enter')
      await champ(page, 'Nom de la période').fill('Avant Noël')
      await champ(page, 'Dernier jour').fill('2026-12-11')
      await page.keyboard.press('Enter')
      await expect(page.getByText('Brouillon · 24 jours · 132 h')).toBeVisible()
      await expect(page.getByText(/14 décembre 2026 au 18 décembre 2026 · 4 jours/)).toBeVisible()
      await bouton(page, 'Choisir Période 1').press('Enter')
      await expect(periodes(page)).toBeFocused()
      await expect(page.getByRole('status').filter({ hasText: 'Période 1 affichée.' })).toHaveCount(1)
      // Une aide restée sous le pointeur masquerait le texte analysé.
      await page.mouse.move(0, 0)
      await analyser(page, 'Deux périodes')
      for (const name of ['Modifier Avant Noël', 'Supprimer Avant Noël', 'Choisir Avant Noël', 'Créer une période'])
        expect((await bouton(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await etroit(page)
      await rouvrir(page)
      await menu(page, 'Semaine type')
      await expect(bouton(page, 'Modifier Avant Noël')).toBeVisible()
      for (const text of ['Du 1er septembre 2026 au 16 octobre 2026', 'Du 2 novembre 2026 au 11 décembre 2026'])
        await expect(page.getByText(text)).toBeVisible()
    })
  })
}

test('les volumes suivent les horaires de la classe, chaque classe a ses périodes', async ({ page }) => {
  const periods = [{ id: 1, name: 'Période 1', start: '2026-09-01', end: '2026-10-16' }]
  await ouvrir(page, annee([classe(1, 'CP A', { periods }), classe(2, 'CP B')]))
  await menu(page, 'Année et classes')
  await bouton(page, 'Régler les horaires de CP A').click()
  await bouton(page, 'Modifier les horaires de la semaine').click()
  await champ(page, 'Fin de la journée').fill('16:15')
  await bouton(page, 'Enregistrer les horaires de la semaine').click()
  await enregistre(page)
  await menu(page, 'Semaine type')
  await expect(page.getByText('Brouillon · 27 jours · 141 h 45')).toBeVisible()
  await menu(page, 'Année et classes')
  await bouton(page, 'Retour aux classes').click()
  await bouton(page, 'Choisir CP B').click()
  await menu(page, 'Semaine type')
  await expect(bouton(page, 'Créer la première période')).toBeVisible()
  expect((await disque(page))[0].classes[0].periods).toEqual(periods)
})

test('supprimer après confirmation, et archiver la classe qui a une période', async ({ page }) => {
  const periods = [{ id: 1, name: 'Période 1', start: '2026-09-01', end: '2026-10-16' }]
  await ouvrir(page, annee([classe(1, 'CP A', { periods })]))
  await menu(page, 'Année et classes')
  await expect(bouton(page, 'Archiver CP A')).toBeVisible()
  await expect(bouton(page, 'Supprimer CP A')).toHaveCount(0)
  await menu(page, 'Semaine type')
  let message = ''
  page.once('dialog', dialog => { message = dialog.message(); void dialog.dismiss() })
  await bouton(page, 'Supprimer Période 1').click()
  expect(message).toContain('« Période 1 » de CP A')
  await expect(page.getByText('Brouillon · 27 jours · 148 h 30')).toBeVisible()
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Supprimer Période 1').click()
  await expect(bouton(page, 'Créer la première période')).toBeVisible()
  await expect(periodes(page)).toBeFocused()
})

test('sans horaires, ouvrir l’éditeur de la classe', async ({ page }) => {
  await ouvrir(page, annee([classe(1, 'CP A', { hours: undefined })]))
  await expect(bouton(page, 'Créer la première période')).toBeDisabled()
  await analyser(page, 'Classe sans horaires')
  await bouton(page, 'Régler les horaires').press('Enter')
  await expect(titre(page, 'Horaires · CP A')).toBeFocused()
})

test('conserver la saisie entre les écrans et après un refus d’écriture', async ({ page }) => {
  await ouvrir(page)
  await bouton(page, 'Créer la première période').click()
  await champ(page, 'Nom de la période').fill('Rentrée')
  await menu(page, 'Année et classes')
  await menu(page, 'Semaine type')
  await expect(champ(page, 'Nom de la période')).toHaveValue('Rentrée')
  await couper(page, 'refus')
  await bouton(page, 'Créer la période').click()
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(champ(page, 'Nom de la période')).toHaveValue('Rentrée')
  await expect(page.getByText('Enregistré', { exact: true })).toHaveCount(0)
  await couper(page, 'refus', false)
  await bouton(page, 'Réessayer l’enregistrement').click()
  await enregistre(page)
  await expect(champ(page, 'Nom de la période')).toHaveCount(0)
  await expect(bouton(page, 'Modifier Rentrée')).toBeVisible()
})
