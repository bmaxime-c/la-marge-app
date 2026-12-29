import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'

const app = 'http://127.0.0.1:4175/e2e/auth/?code=confirmation'
const toussaint = { name: 'Vacances de la Toussaint', start: '2026-10-17', end: '2026-11-01' }
const annee = (change = {}) => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
  classes: [
    { id: 1, name: 'CP A', archived: false, grid: ['lecture'] },
    { id: 2, name: 'CP B', archived: false, grid: ['calcul'] },
  ],
  activeClass: 1, holidays: [toussaint], ...change,
})
const ligne = (description: string, start_date: string, end_date: string, population = '-') =>
  ({ description, population, start_date, end_date })
// Réponse fictive au format du ministère.
const ministere = [
  ligne('Vacances d\'Été', '2026-07-04T00:00:00+02:00', '2026-09-01T00:00:00+02:00', 'Élèves'),
  ligne('Vacances de la Toussaint', '2026-10-17T00:00:00+02:00', '2026-11-02T00:00:00+01:00'),
  ligne('Vacances de Noël', '2026-12-19T00:00:00+01:00', '2027-01-04T00:00:00+01:00'),
  ligne('Vacances d\'Été', '2027-07-03T00:00:00+02:00', '2027-09-01T00:00:00+02:00', 'Élèves'),
]

// Dossier fictif conservé au rechargement. Le stockage de session remplace le disque.
async function ouvrir(page: Page, years: object[]) {
  await page.clock.setFixedTime(new Date('2026-10-05T10:00:00+02:00'))
  await page.addInitScript(initial => {
    if (sessionStorage.getItem('disque') === null) sessionStorage.setItem('disque', initial)
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () => ({
      name: 'Essai',
      keys: async function* () {},
      getFileHandle: async () => ({
        getFile: async () => new Blob([sessionStorage.getItem('disque')!]),
        createWritable: async () => {
          if (sessionStorage.getItem('refus')) throw new DOMException('Refus', 'NotAllowedError')
          let content = ''
          return {
            write: async (value: string) => { content = value },
            close: async () => { sessionStorage.setItem('disque', content) },
          }
        },
      }),
    }) })
  }, JSON.stringify({ version: 1, owner: 'enseignant-fictif', years }))
  await rouvrir(page)
}
async function rouvrir(page: Page) {
  await page.goto(app)
  await bouton(page, 'Choisir mon dossier').click()
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name: 'Année et classes' }).click()
}
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const mercredi = (page: Page) => page.getByRole('checkbox', { name: 'Travailler le mercredi matin' })
const jour = (page: Page, day: string) => page.locator('[data-day="' + day + '"]')
const choisir = (page: Page, day: string) => page.getByLabel('Fermer ou ouvrir un jour').fill(day)
const disque = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('disque')!).years[0])
const enregistre = (page: Page) => expect(page.getByText('Enregistré', { exact: true })).toBeVisible()

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Calendrier · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('recette de la Toussaint au clavier pour une seule classe', async ({ page }) => {
      await ouvrir(page, [annee()])
      await expect(page.getByText('reprise le lundi 2 novembre 2026')).toBeVisible()
      await mercredi(page).focus()
      await page.keyboard.press('Space')
      await enregistre(page)
      await expect(mercredi(page)).toBeChecked()
      await expect(mercredi(page)).toBeFocused()
      await choisir(page, '2026-11-03')
      await expect(page.getByText('mardi 3 novembre 2026 · Jour de classe')).toBeVisible()
      await analyser(page, 'Jour à fermer')
      await bouton(page, 'Fermer le mardi 3 novembre 2026').focus()
      await page.keyboard.press('Enter')
      await expect(jour(page, '2026-11-03')).toContainText('Sans cours')
      await expect(page.getByRole('heading', { name: 'Calendrier · CP A' })).toBeFocused()
      await choisir(page, '2026-11-07')
      await bouton(page, 'Ouvrir le samedi 7 novembre 2026').click()
      await expect(jour(page, '2026-11-07')).toContainText('Classe')
      await expect(jour(page, '2026-11-02')).toContainText('Classe')
      await expect(jour(page, '2026-11-04')).toContainText('Matin seulement')
      await expect(jour(page, '2026-11-11')).toContainText('Sans cours')
      await expect(page.getByText('mercredi 11 novembre 2026 · Armistice de 1918')).toBeVisible()
      await analyser(page, 'Calendrier avec exceptions')
      // Le texte réservé au lecteur d’écran ne doit pas s’afficher dans la case.
      expect((await jour(page, '2026-11-04').getByText('Matin seulement').boundingBox())?.width).toBeLessThanOrEqual(1)
      expect((await bouton(page, 'Rétablir le mardi 3 novembre 2026').boundingBox())?.height).toBeGreaterThanOrEqual(44)
      expect((await page.getByLabel('Fermer ou ouvrir un jour').boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      expect(await disque(page)).toEqual(annee({ classes: [
        {
          id: 1, name: 'CP A', archived: false, grid: ['lecture'], wednesday: true,
          exceptions: [{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }],
        },
        { id: 2, name: 'CP B', archived: false, grid: ['calcul'] },
      ] }))
      await bouton(page, 'Choisir CP B').click()
      await expect(page.getByRole('heading', { name: 'Calendrier · CP B' })).toBeVisible()
      await expect(mercredi(page)).not.toBeChecked()
      await page.getByLabel('Mois affiché').selectOption('2026-11')
      await expect(jour(page, '2026-11-03')).toContainText('Classe')
      await expect(jour(page, '2026-11-04')).toContainText('Sans cours')
      await expect(jour(page, '2026-11-07')).toContainText('Sans cours')
    })

    test('proposer les vacances, corriger une date et refuser une date hors de l’année', async ({ page }) => {
      await page.route('https://data.education.gouv.fr/**', route => route.fulfill({ json: { results: ministere } }))
      await ouvrir(page, [annee({ holidays: undefined })])
      await expect(page.getByText('Aucunes vacances enregistrées.')).toBeVisible()
      await bouton(page, 'Modifier l’année').click()
      await bouton(page, 'Proposer les dates et vacances du ministère').click()
      await expect(page.getByText('Dates et vacances proposées.')).toBeVisible()
      const premier = page.getByRole('group', { name: 'Vacances de la Toussaint' })
      const noel = page.getByRole('group', { name: 'Vacances de Noël' })
      await expect(premier.getByLabel('Premier jour sans classe')).toHaveValue('2026-10-17')
      await expect(premier.getByLabel('Dernier jour sans classe')).toHaveValue('2026-11-01')
      await expect(noel.getByLabel('Dernier jour sans classe')).toHaveValue('2027-01-03')
      await analyser(page, 'Vacances proposées')
      await noel.getByLabel('Dernier jour sans classe').fill('2028-01-04')
      await bouton(page, 'Enregistrer les modifications').click()
      await expect(noel.getByRole('alert')).toContainText('Choisis des dates entre')
      await expect(noel.getByLabel('Nom des vacances')).toBeFocused()
      await analyser(page, 'Vacances refusées')
      await noel.getByLabel('Dernier jour sans classe').fill('2027-01-04')
      await bouton(page, 'Enregistrer les modifications').click()
      await enregistre(page)
      await expect(page.getByText('reprise le mardi 5 janvier 2027')).toBeVisible()
      expect(await disque(page)).toEqual(annee({
        holidays: [toussaint, { name: 'Vacances de Noël', start: '2026-12-19', end: '2027-01-04' }],
      }))
    })
  })
}

test('saisir les vacances à la main quand le ministère ne répond pas', async ({ page }) => {
  await page.route('https://data.education.gouv.fr/**', route => route.abort())
  await ouvrir(page, [annee({ holidays: [] })])
  await bouton(page, 'Modifier l’année').click()
  await bouton(page, 'Proposer les dates et vacances du ministère').click()
  await expect(page.getByText('Calendrier indisponible.')).toBeVisible()
  await expect(page.getByLabel('Rentrée des élèves')).toHaveValue('2026-09-01')
  await bouton(page, 'Ajouter des vacances').click()
  await expect(page.getByLabel('Nom des vacances')).toBeFocused()
  await page.keyboard.type('Vacances de la Toussaint')
  await page.getByLabel('Premier jour sans classe').fill('2026-10-17')
  await page.getByLabel('Dernier jour sans classe').fill('2026-11-01')
  await bouton(page, 'Ajouter des vacances').click()
  await bouton(page, 'Retirer ces vacances').click()
  await expect(bouton(page, 'Ajouter des vacances')).toBeFocused()
  await bouton(page, 'Enregistrer les modifications').click()
  await enregistre(page)
  expect(await disque(page)).toEqual(annee())
})

test('confirmer avant de remplacer des vacances corrigées', async ({ page }) => {
  await page.route('https://data.education.gouv.fr/**', route => route.fulfill({ json: { results: ministere } }))
  await ouvrir(page, [annee({ holidays: [{ ...toussaint, end: '2026-11-02' }] })])
  await bouton(page, 'Modifier l’année').click()
  page.once('dialog', dialog => dialog.dismiss())
  await bouton(page, 'Proposer les dates et vacances du ministère').click()
  await expect(page.getByLabel('Dernier jour sans classe')).toHaveValue('2026-11-02')
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Proposer les dates et vacances du ministère').click()
  await expect(page.getByLabel('Dernier jour sans classe').first()).toHaveValue('2026-11-01')
})

test('réessayer après un refus d’écriture puis rétablir le calendrier habituel', async ({ page }) => {
  await ouvrir(page, [annee()])
  await page.evaluate(() => sessionStorage.setItem('refus', '1'))
  await choisir(page, '2026-11-03')
  await bouton(page, 'Fermer le mardi 3 novembre 2026').click()
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(jour(page, '2026-11-03')).toContainText('Classe')
  await expect(mercredi(page)).toBeDisabled()
  await page.evaluate(() => sessionStorage.removeItem('refus'))
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(jour(page, '2026-11-03')).toContainText('Sans cours')
  await rouvrir(page)
  await page.getByLabel('Mois affiché').selectOption('2026-11')
  await expect(jour(page, '2026-11-03')).toContainText('Sans cours')
  await bouton(page, 'Rétablir le mardi 3 novembre 2026').click()
  await expect(jour(page, '2026-11-03')).toContainText('Classe')
  await expect(page.getByRole('heading', { name: 'Calendrier · CP A' })).toBeFocused()
  await choisir(page, '2027-08-02')
  await expect(page.getByText(/Choisis une date entre le 01\/09\/2026/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Ouvrir|Fermer) le/ })).toHaveCount(0)
})
