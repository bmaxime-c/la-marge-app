import { expect, test, type Locator, type Page } from '@playwright/test'
import { analyser } from './axe'
import { app, bouton, couper, creer, nom, rouvrir, semer, titre } from './base'

// Un écran de 1280 × 720 zoomé à 200 % offre 640 × 360 pixels CSS, deux fois plus denses.
// Simulation de la mise en page : elle ne remplace pas un essai avec le zoom du navigateur.
async function tient(page: Page, ...actions: Locator[]) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const coupes = await page.locator('button, input, select, a[href]').evaluateAll(elements => elements
    .filter(element => element.checkVisibility({ visibilityProperty: true }))
    .map(element => ({ nom: element.textContent || element.id, cadre: element.getBoundingClientRect() }))
    .filter(({ cadre }) => cadre.width > 1 && cadre.right > 0 && cadre.right > innerWidth + 1)
    .map(({ nom }) => nom))
  expect(coupes).toEqual([])
  // `trial` échoue si une action reste hors d’atteinte ou recouverte après défilement.
  for (const action of actions) await action.click({ trial: true })
}

const annee = (change = {}) => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false,
  periods: [], classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }], activeClass: 1, ...change,
})

test.beforeEach(({ page }) => page.route('https://data.education.gouv.fr/**', route => route.abort()))

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Zoom 200 % · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 })

    test('créer une année, puis échouer et réessayer', async ({ page }) => {
      await rouvrir(page)
      await tient(page, bouton(page, 'Créer une année'))
      await couper(page, 'refus')
      await creer(page, 'CP A')
      await tient(page, bouton(page, 'Créer l’année'))
      await bouton(page, 'Créer l’année').click()
      await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
      await tient(page, bouton(page, 'Réessayer l’enregistrement'))
      // Le pointeur est resté sur le bouton : son survol fait partie de l’état analysé.
      await bouton(page, 'Réessayer l’enregistrement').hover()
      await analyser(page, 'Échec à 200 %, bouton survolé')
      await couper(page, 'refus', false)
      await bouton(page, 'Réessayer l’enregistrement').click()
      await expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
      await tient(page, bouton(page, 'Créer une classe'), bouton(page, 'Renommer CP A'))
    })

    test('résoudre un conflit', async ({ page, context }) => {
      await semer(page, [annee()])
      await rouvrir(page)
      const autre = await context.newPage()
      await rouvrir(autre)
      for (const [onglet, classe] of [[page, 'CP Premier'], [autre, 'CP Second']] as const) {
        await bouton(onglet, 'Renommer CP A').click()
        await nom(onglet).fill(classe)
        await onglet.keyboard.press('Enter')
      }
      await expect(autre.getByText(/a changé ailleurs/)).toBeVisible()
      await tient(autre, bouton(autre, 'Abandonner mes modifications et recharger'))
    })

    test('réessayer un chargement échoué', async ({ page }) => {
      await page.addInitScript(() => sessionStorage.setItem('panne', '1'))
      await rouvrir(page)
      await expect(page.getByRole('alert')).toContainText('Chargement impossible')
      await tient(page, bouton(page, 'Réessayer'))
    })

    test('lire une donnée illisible', async ({ page }) => {
      await semer(page, [annee({ start: 'hier' })])
      await rouvrir(page)
      await expect(page.getByRole('alert')).toContainText('illisible')
      await tient(page)
    })

    test('créer et personnaliser une matière', async ({ page }) => {
      await page.goto(app)
      await page.getByRole('button', { name: 'Menu' }).click()
      await page.getByRole('link', { name: 'Matières' }).click()
      await page.getByRole('combobox', { name: 'Niveau' }).selectOption('CP')
      const crayon = bouton(page, 'Personnaliser Éducation physique et sportive')
      await tient(page, crayon, bouton(page, 'Créer une matière'))
      await bouton(page, 'Créer une matière').click()
      await tient(page, bouton(page, 'Créer la matière'), bouton(page, 'Annuler'))
      await couper(page, 'refus')
      await page.getByRole('textbox', { name: 'Nom de la matière' }).fill('Jardin')
      await bouton(page, 'Créer la matière').click()
      await tient(page, bouton(page, 'Réessayer l’enregistrement'))
      await analyser(page, 'Matières à 200 %, échec')
    })

    test('lever un blocage au démarrage', async ({ page }) => {
      await page.goto(app)
      await expect(titre(page, 'Mon compte')).toBeVisible()
      await page.evaluate(() => sessionStorage.setItem('schema', 'outdated'))
      await page.reload()
      await expect(page.getByRole('alert')).toContainText('Mise à jour en cours')
      await tient(page, bouton(page, 'Réessayer'))
    })
  })
}
