import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'

const app = 'http://127.0.0.1:4175/e2e/auth/?code=confirmation'

// Dossier fictif en mémoire. Toute écriture est comptée.
async function ouvrir(page: Page) {
  await page.route('https://data.education.gouv.fr/**', route => route.abort())
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'))
  await page.addInitScript(() => {
    Object.assign(window, { ecritures: 0 })
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () => ({
      name: 'Essai',
      keys: async function* () {},
      getFileHandle: async () => ({
        getFile: async () => new Blob([JSON.stringify({ version: 1, owner: 'enseignant-fictif', years: [] })]),
        createWritable: async () => { (window as unknown as { ecritures: number }).ecritures++ },
      }),
    }) })
  })
  await page.goto(app)
  await page.getByRole('button', { name: 'Choisir mon dossier' }).click()
}
async function menu(page: Page, name: string) {
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name }).focus()
  await page.keyboard.press('Enter')
}
const niveau = (page: Page) => page.getByRole('combobox', { name: 'Niveau' })
const annee = (page: Page) => page.getByRole('combobox', { name: 'Année scolaire' })
const ligne = (page: Page, name: string) => page.getByRole('row', { name: new RegExp('^' + name) })
// Un mot coupé occupe deux lignes.
const lignes = (page: Page, mot: string) => page.locator('.subject').filter({ hasText: mot }).evaluate((el, mot) => {
  const texte = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE)!
  const zone = document.createRange()
  zone.setStart(texte, 0)
  zone.setEnd(texte, mot.length)
  return zone.getClientRects().length
}, mot)
const titre = (page: Page, name: string) => page.getByRole('heading', { name, level: 2 })

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Matières · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('retrouver au clavier les matières du CP sans les saisir', async ({ page }) => {
      await ouvrir(page)
      await menu(page, 'Matières')
      await expect(titre(page, 'Matières')).toBeFocused()
      const etat = page.getByRole('status').filter({ visible: true })
      await expect(etat).toHaveText('Choisis un niveau pour afficher ses matières.')
      await expect(annee(page)).toHaveValue('2026')
      await analyser(page, 'Aucun niveau')
      await page.keyboard.press('Tab')
      await expect(niveau(page)).toBeFocused()
      await page.keyboard.type('CP')
      await expect(niveau(page)).toHaveValue('CP')
      await expect(etat).toHaveText('Horaires du CP affichés pour 2026-2027.')
      await expect(page.getByRole('columnheader')).toHaveText(['Matière', 'Par an', 'Par semaine, en moyenne'])
      await expect(page.getByRole('rowheader', { name: 'Français', exact: true })).toBeVisible()
      await expect(ligne(page, 'Français')).toContainText('360 h')
      await expect(ligne(page, 'Sciences et technologie')).toContainText('1 h 10')
      await expect(ligne(page, 'Total')).toContainText('864 h')
      await expect(page.getByText('cycle-2-2026')).toBeVisible()
      await analyser(page, 'Matières du CP')
      for (const mot of ['Mathématiques', 'Enseignements']) expect(await lignes(page, mot)).toBe(1)
      for (const champ of [niveau(page), annee(page), page.getByRole('link', { name: /Arrêté/ })])
        expect((await champ.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await page.keyboard.press('Tab')
      await expect(annee(page)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: /Arrêté.*nouvel onglet/ })).toBeFocused()
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      for (const mot of ['Mathématiques', 'Enseignements']) expect(await lignes(page, mot)).toBe(1)
      await analyser(page, 'Matières du CP à 320 px')
    })
  })
}

test('la transition de 2027 change le CE1 et le CE2, pas le CM1 ni le CM2', async ({ page }) => {
  await ouvrir(page)
  await menu(page, 'Matières')
  for (const level of ['CE1', 'CE2']) {
    await niveau(page).selectOption(level)
    await annee(page).selectOption('2026')
    await expect(ligne(page, 'Questionner le monde')).toContainText('90 h')
    await annee(page).selectOption('2027')
    await expect(ligne(page, 'Questionner le monde')).toHaveCount(0)
    await expect(ligne(page, 'Sciences et technologie')).toContainText('40 h')
  }
  for (const level of ['CM1', 'CM2']) {
    await niveau(page).selectOption(level)
    for (const year of ['2026', '2027']) {
      await annee(page).selectOption(year)
      await expect(ligne(page, 'Français')).toContainText('288 h')
      await expect(page.getByText('cycle-3-2015')).toBeVisible()
    }
  }
})

test('consulter les matières conserve la saisie en cours et n’écrit rien', async ({ page }) => {
  await ouvrir(page)
  await menu(page, 'Année et classes')
  await page.getByRole('button', { name: 'Créer une année' }).click()
  await page.getByLabel('Académie').selectOption('Lyon')
  await page.getByLabel(/^Rentrée des élèves/).fill('2026-09-01')
  await menu(page, 'Matières')
  await niveau(page).selectOption('CM1')
  await menu(page, 'Mon compte')
  await expect(titre(page, 'Mon compte')).toBeFocused()
  await page.goBack()
  await expect(titre(page, 'Matières')).toBeFocused()
  await expect(niveau(page)).toHaveValue('CM1')
  await page.goBack()
  await expect(titre(page, 'Année et classes')).toBeFocused()
  await expect(page.getByLabel('Académie')).toHaveValue('Lyon')
  await expect(page.getByLabel(/^Rentrée des élèves/)).toHaveValue('2026-09-01')
  expect(await page.evaluate(() => (window as unknown as { ecritures: number }).ecritures)).toBe(0)
})
