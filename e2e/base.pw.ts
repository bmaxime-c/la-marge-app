import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'
import { app, couper, disque, rouvrir, rubriques, semer } from './base'

const annee = (id = 1, change = {}) => ({
  id, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false, periods: [],
  classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }], activeClass: 1, ...change,
})
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const titre = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const nom = (page: Page) => page.getByRole('textbox', { name: 'Nom de la classe' })
async function creer(page: Page, classe: string) {
  await bouton(page, 'Créer une année').click()
  await page.getByLabel('Académie').selectOption({ label: 'Lyon' })
  await page.getByLabel(/^Rentrée des élèves/).fill('2026-09-01')
  await page.getByLabel(/^Dernier jour de classe/).fill('2027-07-02')
  await bouton(page, 'Continuer vers les jours non travaillés').click()
  await bouton(page, 'Continuer vers les classes').click()
  await nom(page).fill(classe)
  await page.keyboard.press('Enter')
}
async function renommer(page: Page, avant: string, apres: string) {
  await bouton(page, 'Renommer ' + avant).click()
  await nom(page).fill(apres)
  await page.keyboard.press('Enter')
}
const enregistre = (page: Page) => expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
async function etroit(page: Page) {
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
}

test.beforeEach(({ page }) => page.route('https://data.education.gouv.fr/**', route => route.abort()))

test('l’espace de travail s’ouvre après la connexion, sans rien écrire', async ({ page }) => {
  await page.goto(app)
  await expect(titre(page, 'Mon compte')).toBeVisible()
  await rubriques(page)
  await expect(bouton(page, 'Créer une année')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/dossier|clé USB|fichier/i)
  expect(await disque(page)).toEqual([])
})

test('réessayer après une coupure sans doublon, puis retrouver à la reconnexion', async ({ page }) => {
  await rouvrir(page)
  await expect(bouton(page, 'Créer une année')).toBeVisible()
  await couper(page, 'refus')
  await creer(page, 'CP A')
  await bouton(page, 'Créer l’année').click()
  await expect(page.getByText(/Échec de l’enregistrement.*connexion Internet/)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'CP A' })).toBeVisible()
  await expect(page.getByText('Enregistré', { exact: true })).toHaveCount(0)
  expect(await disque(page)).toEqual([])
  await couper(page, 'refus', false)
  await bouton(page, 'Réessayer l’enregistrement').click()
  await enregistre(page)
  await rouvrir(page)
  await expect(page.getByText(/^Année active · /)).toContainText('CP A')
  expect(await disque(page)).toHaveLength(1)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Base · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })

    test('un chargement échoué n’est jamais un compte vide', async ({ page }) => {
      await page.addInitScript(() => {
        if (!localStorage.getItem('retabli')) sessionStorage.setItem('panne', '1')
      })
      await semer(page, [annee()])
      await rouvrir(page)
      await expect(page.getByRole('alert')).toContainText('Chargement impossible')
      await expect(bouton(page, 'Créer une année')).toHaveCount(0)
      await expect(page.getByText('Aucune année')).toHaveCount(0)
      await analyser(page, 'Chargement échoué')
      await etroit(page)
      await page.evaluate(() => { localStorage.setItem('retabli', '1'); sessionStorage.removeItem('panne') })
      await bouton(page, 'Réessayer').focus()
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Année et classes')).toBeFocused()
      await expect(titre(page, 'Année 2026-2027')).toBeVisible()
    })

    test('une donnée illisible est signalée et reste intacte', async ({ page }) => {
      await semer(page, [annee(1, { start: 'hier' })])
      await rouvrir(page)
      await expect(page.getByRole('alert')).toContainText('illisible')
      await expect(bouton(page, 'Créer une année')).toHaveCount(0)
      await analyser(page, 'Donnée illisible')
      expect(await disque(page)).toEqual([annee(1, { start: 'hier' })])
    })

    test('un enregistrement périmé est refusé, puis rechargé sur confirmation', async ({ page, context }) => {
      await semer(page, [annee()])
      await rouvrir(page)
      const autre = await context.newPage()
      await rouvrir(autre)
      await renommer(page, 'CP A', 'CP Premier')
      await enregistre(page)
      await renommer(autre, 'CP A', 'CP Second')
      await expect(autre.getByText(/a changé ailleurs/)).toBeVisible()
      await expect(nom(autre)).toHaveValue('CP Second')
      expect((await disque(page))[0]).toMatchObject({ classes: [{ name: 'CP Premier' }] })
      await analyser(autre, 'Conflit')
      await etroit(autre)
      autre.once('dialog', dialog => dialog.dismiss())
      await bouton(autre, 'Abandonner mes modifications et recharger').click()
      await expect(nom(autre)).toHaveValue('CP Second')
      autre.once('dialog', dialog => dialog.accept())
      await bouton(autre, 'Abandonner mes modifications et recharger').focus()
      await autre.keyboard.press('Enter')
      await expect(autre.getByText('Version enregistrée affichée.')).toBeVisible()
      await expect(titre(autre, 'Année 2026-2027')).toBeFocused()
      await expect(bouton(autre, 'Renommer CP Premier')).toBeVisible()
    })

    test('chaque blocage au démarrage masque la connexion et se lève avec Réessayer', async ({ page }) => {
      for (const [schema, message] of [['outdated', 'Mise à jour en cours'], ['offline', 'connexion Internet']] as const) {
        await page.goto(app)
        // Attendre que le retour de connexion soit traité avant de recharger.
        await expect(titre(page, 'Mon compte')).toBeVisible()
        await page.evaluate(valeur => sessionStorage.setItem('schema', valeur), schema)
        await page.reload()
        await expect(page.getByRole('alert')).toContainText(message)
        await expect(page.getByRole('navigation')).toHaveCount(0)
        await expect(page.getByLabel(/^Adresse e-mail/)).toHaveCount(0)
        await analyser(page, 'Démarrage bloqué ' + schema)
        await etroit(page)
        await page.evaluate(() => sessionStorage.removeItem('schema'))
        await bouton(page, 'Réessayer').focus()
        await page.keyboard.press('Enter')
        await expect(page.getByLabel(/^Adresse e-mail/)).toBeVisible()
        await page.setViewportSize({ width: 400, height: 900 })
      }
    })
  })
}

test('garder les années créées dans deux onglets', async ({ page, context }) => {
  await rouvrir(page)
  const autre = await context.newPage()
  await rouvrir(autre)
  for (const [onglet, classe] of [[page, 'CP A'], [autre, 'CE1']] as const) {
    await creer(onglet, classe)
    await bouton(onglet, 'Créer l’année').click()
    await enregistre(onglet)
  }
  expect((await disque(page)).map((year: { id: number }) => year.id)).toEqual([1, 2])
  await rouvrir(page)
  await expect(bouton(page, 'Activer le n° 2')).toBeVisible()
})

test('le compte suivant du même navigateur ne voit rien du précédent', async ({ page }) => {
  await semer(page, [annee()])
  await rouvrir(page)
  await expect(titre(page, 'Année 2026-2027')).toBeVisible()
  await page.goto(app + '&compte=autre-fictif')
  await rubriques(page)
  await expect(bouton(page, 'Créer une année')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('CP A')
})
