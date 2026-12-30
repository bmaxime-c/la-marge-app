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
  ligne('Pont de l\'Ascension', '2027-05-07T00:00:00+02:00', '2027-05-07T00:00:00+02:00'),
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
const etape = (page: Page, name: string) => page.getByRole('navigation', { name: 'Étapes de création' }).getByRole('button', { name })
const rubrique = (page: Page, name: string) => page.getByRole('navigation', { name: 'Rubriques de l’année' }).getByRole('button', { name })
const jour = (page: Page, day: string) => page.locator('[data-day="' + day + '"]')
const ferie = (date: string, name: string) => ({ date, name })
const nationaux = [
  ferie('2026-11-01', 'Toussaint'), ferie('2026-11-11', 'Armistice de 1918'), ferie('2026-12-25', 'Noël'),
  ferie('2027-01-01', 'Jour de l’an'), ferie('2027-03-29', 'Lundi de Pâques'), ferie('2027-05-01', 'Fête du Travail'),
  ferie('2027-05-06', 'Ascension'), ferie('2027-05-08', 'Victoire de 1945'), ferie('2027-05-17', 'Lundi de Pentecôte'),
]
async function glisser(page: Page, du: string, au: string) {
  await jour(page, du).scrollIntoViewIfNeeded()
  await jour(page, du).hover()
  await page.mouse.down()
  await jour(page, au).hover()
  await page.mouse.up()
}
const formulaire = (page: Page) => page.locator('.card-form')
const disque = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('disque')!).years)
const titre = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const enregistre = (page: Page) => expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
const repondre = (page: Page) =>
  page.route('https://data.education.gouv.fr/**', route => route.fulfill({ json: { results: ministere } }))
const etroit = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 400, height: 900 })
}
const noel = { name: 'Vacances de Noël', start: '2026-12-19', end: '2027-01-03' }
const pont = { name: 'Pont de l\'Ascension', start: '2027-05-07', end: '2027-05-07' }
async function commencer(page: Page) {
  await bouton(page, 'Créer une année').click()
  await page.getByLabel('Académie').selectOption({ label: 'Lyon' })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Création d’une année · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('créer l’année en trois étapes au clavier puis la consulter sans pouvoir la modifier', async ({ page }) => {
      let demande = ''
      await page.route('https://data.education.gouv.fr/**', route => {
        demande = decodeURIComponent(route.request().url())
        return route.fulfill({ json: { results: ministere } })
      })
      await ouvrir(page, [])
      await bouton(page, 'Créer une année').focus()
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Quelle année, et où ?')).toBeFocused()
      await analyser(page, 'Étape Année vide')
      await bouton(page, 'Continuer vers les jours non travaillés').click()
      await expect(page.getByRole('alert')).toHaveText('Choisis ton académie.')
      await expect(page.getByLabel('Académie')).toBeFocused()
      await analyser(page, 'Académie manquante')
      await page.getByLabel('Académie').selectOption({ label: 'Lyon' })
      await expect(page.getByLabel('Rentrée des élèves')).toHaveValue('2026-09-01')
      await expect(page.getByLabel('Dernier jour de classe')).toHaveValue('2027-07-02')
      await expect(page.getByText('Vacances trouvées : 3')).toBeVisible()
      await analyser(page, 'Étape Année remplie')
      await etroit(page)
      expect(demande).toContain('Lyon')
      expect(demande).not.toContain('enseignant-fictif')
      await bouton(page, 'Continuer vers les jours non travaillés').focus()
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Quels jours ne sont pas travaillés ?')).toBeFocused()
      await expect(page.getByText('reprise le lundi 2 novembre 2026')).toBeVisible()
      await expect(etape(page, 'Jours')).toContainText('Aucune date personnalisée')
      await expect(page.getByRole('checkbox')).toHaveCount(0)
      await bouton(page, 'Mois suivant').click()
      await bouton(page, 'Mois suivant').click()
      // Un mercredi et un samedi sont des jours comme les autres.
      for (const day of ['2026-11-04', '2026-11-07']) await expect(jour(page, day)).toHaveAttribute('data-look', 'work')
      for (const [day, look] of [['2026-11-08', 'sunday'], ['2026-11-11', 'public']] as const) {
        await expect(jour(page, day)).toHaveAttribute('data-look', look)
        await expect(jour(page, day).getByRole('button')).toHaveCount(0)
      }
      await jour(page, '2026-11-03').getByRole('button').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByLabel('Nom du jour férié')).toBeFocused()
      await expect(page.getByLabel('Date')).toHaveValue('2026-11-03')
      await analyser(page, 'Nouveau jour férié')
      await etroit(page)
      await bouton(page, 'Annuler').press('Enter')
      await expect(jour(page, '2026-11-03').getByRole('button')).toBeFocused()
      await page.keyboard.press('Space')
      await page.keyboard.type('Fête locale')
      await page.keyboard.press('Enter')
      await expect(bouton(page, 'Modifier Fête locale')).toBeFocused()
      await expect(jour(page, '2026-11-03')).toHaveAttribute('data-look', 'public')
      await expect(etape(page, 'Jours')).toContainText('Dates personnalisées')
      await analyser(page, 'Étape Jours non travaillés')
      for (const name of ['Modifier Fête locale', 'Modifier Vacances de Noël', 'Mois suivant', 'Ajouter un jour férié'])
        expect((await bouton(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
      expect((await jour(page, '2026-11-05').getByRole('button').boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await etroit(page)
      // Revenir en arrière conserve la saisie et n’écrit rien.
      await etape(page, 'Année').click()
      await expect(page.getByLabel('Rentrée des élèves')).toHaveValue('2026-09-01')
      expect(await disque(page)).toEqual([])
      await etape(page, 'Classes').click()
      await expect(titre(page, 'Quelles sont tes classes ?')).toBeFocused()
      await expect(page.getByText('Pour un double niveau, crée deux classes')).toBeVisible()
      await analyser(page, 'Étape Classes vide')
      await page.getByLabel('Nom de la classe').fill('CE1')
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Classes · 2026-2027')).toBeFocused()
      await bouton(page, 'Créer une classe').click()
      await page.getByLabel('Nom de la classe').fill('CE2')
      await page.keyboard.press('Enter')
      await expect(page.getByText('ne se modifient plus')).toBeVisible()
      await analyser(page, 'Étape Classes remplie')
      await etroit(page)
      expect(await disque(page)).toEqual([])
      await bouton(page, 'Créer l’année').focus()
      await page.keyboard.press('Enter')
      await enregistre(page)
      await expect(titre(page, 'Année 2026-2027')).toBeFocused()
      const attendue = {
        id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false, periods: [],
        classes: [
          { id: 1, name: 'CE1', archived: false, grid: [] },
          { id: 2, name: 'CE2', archived: false, grid: [] },
        ],
        activeClass: 2, holidays: [toussaint, noel, pont],
        publicHolidays: [nationaux[0], ferie('2026-11-03', 'Fête locale'), ...nationaux.slice(1)],
        custom: true,
      }
      expect(await disque(page)).toEqual([attendue])
      // Changer de classe ne touche pas au calendrier.
      await bouton(page, 'Choisir CE1').click()
      await enregistre(page)
      expect(await disque(page)).toEqual([{ ...attendue, activeClass: 1 }])
      await analyser(page, 'Classes de l’année')
      await rubrique(page, 'Jours non travaillés').click()
      await expect(page.getByRole('listitem').filter({ hasText: 'Fête locale' }).getByText('mardi 3 novembre 2026')).toBeVisible()
      await bouton(page, 'Mois suivant').click()
      await expect(jour(page, '2026-11-03')).toContainText('Fête locale')
      expect((await jour(page, '2026-11-04').getByText('Jour travaillé').boundingBox())?.width).toBeLessThanOrEqual(1)
      await expect(page.locator('.month button, .years input')).toHaveCount(0)
      await analyser(page, 'Jours non travaillés consultés')
      await etroit(page)
      await rubrique(page, 'Année').click()
      await expect(page.getByText('Supprime d’abord ses classes')).toBeVisible()
      await analyser(page, 'Année consultée')
    })

    test('corriger, ajouter et retirer des vacances sur la seule étape Jours non travaillés', async ({ page }) => {
      await repondre(page)
      await ouvrir(page, [])
      await commencer(page)
      await etape(page, 'Jours non travaillés').click()
      const crayon = bouton(page, 'Modifier Vacances de Noël')
      await crayon.focus()
      await expect(crayon.locator('.bubble')).toBeVisible()
      await analyser(page, 'Aide du crayon au focus')
      await crayon.hover()
      await page.mouse.move(0, 0)
      await expect(crayon.locator('.bubble')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(crayon.locator('.bubble')).toHaveCount(0)
      await expect(crayon).toBeFocused()
      await crayon.hover()
      await crayon.locator('.bubble').hover()
      await expect(crayon.locator('.bubble')).toBeVisible()
      await bouton(page, 'Modifier Vacances de Noël').click()
      await expect(page.getByLabel('Nom des vacances')).toBeFocused()
      await expect(page.getByLabel('Reprise le')).toHaveValue('2027-01-04')
      await expect(page.locator('.month-bar')).toContainText('décembre 2026')
      await page.getByLabel('Reprise le').fill('2026-12-01')
      await bouton(page, 'Valider ces vacances').click()
      await expect(page.getByRole('alert')).toHaveText('La reprise doit être après le premier jour.')
      await analyser(page, 'Vacances refusées')
      await etape(page, 'Classes').click()
      await expect(page.getByText('Valide ou annule d’abord la saisie ouverte.')).toBeFocused()
      await page.getByLabel('Reprise le').fill('2027-01-05')
      await bouton(page, 'Valider ces vacances').click()
      await expect(page.getByText('reprise le mardi 5 janvier 2027')).toBeVisible()
      await expect(bouton(page, 'Modifier Vacances de Noël')).toBeFocused()
      await bouton(page, 'Modifier Pont de l\'Ascension').click()
      await expect(page.getByLabel('Reprise le')).toHaveValue('2027-05-10')
      await bouton(page, 'Retirer ces vacances').click()
      await expect(bouton(page, 'Ajouter des vacances')).toBeFocused()
      // Changer d’année ou d’académie demande un accord avant de remplacer les corrections.
      await etape(page, 'Année').click()
      page.once('dialog', dialog => dialog.dismiss())
      await page.getByLabel('Académie').selectOption({ label: 'Dijon' })
      await expect(page.getByLabel('Académie')).toHaveValue('Lyon')
      await etape(page, 'Jours non travaillés').click()
      await expect(page.getByText('reprise le mardi 5 janvier 2027')).toBeVisible()
      await bouton(page, 'Modifier Armistice de 1918').click()
      await bouton(page, 'Retirer ce jour férié').click()
      await expect(bouton(page, 'Ajouter un jour férié')).toBeFocused()
      await expect(bouton(page, 'Modifier Armistice de 1918')).toHaveCount(0)
      page.once('dialog', dialog => dialog.dismiss())
      await bouton(page, 'Rétablir les dates officielles').click()
      await expect(page.getByText('reprise le mardi 5 janvier 2027')).toBeVisible()
      page.once('dialog', dialog => dialog.accept())
      await bouton(page, 'Rétablir les dates officielles').click()
      await expect(bouton(page, 'Modifier Armistice de 1918')).toBeVisible()
      await expect(page.getByText('reprise le lundi 4 janvier 2027')).toBeVisible()
      await expect(bouton(page, 'Rétablir les dates officielles')).toHaveCount(0)
    })
  })
}

test('glisser sur plusieurs jours pour préparer des vacances, sans toucher à celles qui existent', async ({ page }) => {
  await repondre(page)
  await ouvrir(page, [])
  await commencer(page)
  await etape(page, 'Jours non travaillés').click()
  await bouton(page, 'Mois suivant').click()
  await bouton(page, 'Mois suivant').click()
  // Le 11 novembre férié n’empêche pas la sélection. Le sens du glissement ne compte pas.
  await glisser(page, '2026-11-13', '2026-11-09')
  await expect(page.getByLabel('Nom des vacances')).toBeFocused()
  await expect(page.getByLabel('Premier jour sans classe')).toHaveValue('2026-11-09')
  await expect(page.getByLabel('Reprise le')).toHaveValue('2026-11-14')
  // Pendant la saisie, le calendrier se consulte seulement.
  await expect(page.locator('.month button')).toHaveCount(0)
  await page.keyboard.type('Semaine locale')
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Modifier Semaine locale')).toBeFocused()
  await expect(jour(page, '2026-11-10')).toHaveAttribute('data-look', 'holiday')
  await glisser(page, '2026-11-05', '2026-11-10')
  await expect(formulaire(page)).toHaveCount(0)
  for (const day of ['2026-11-08', '2026-11-10', '2026-11-11']) await jour(page, day).click()
  await expect(formulaire(page)).toHaveCount(0)
  await jour(page, '2026-11-16').hover()
  await page.mouse.down()
  await jour(page, '2026-11-19').hover()
  await expect(page.locator('[data-selected]')).toHaveText([/16/, /17/, /18/, /19/])
  await jour(page, '2026-11-16').hover()
  await page.mouse.up()
  await expect(page.getByLabel('Date')).toHaveValue('2026-11-16')
  await bouton(page, 'Annuler').click()
  // Relâcher hors du calendrier abandonne le geste.
  await jour(page, '2026-11-17').hover()
  await page.mouse.down()
  await jour(page, '2026-11-18').hover()
  await expect(page.locator('[data-selected]')).toHaveCount(2)
  await page.mouse.move(2, 2)
  await page.mouse.up()
  await expect(page.locator('[data-selected]')).toHaveCount(0)
  await expect(formulaire(page)).toHaveCount(0)
  await bouton(page, 'Ajouter des vacances').click()
  await page.keyboard.type('Pont')
  await page.getByLabel('Premier jour sans classe').fill('2026-11-05')
  await page.getByLabel('Reprise le').fill('2026-11-10')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Ces dates chevauchent Semaine locale.')
})

test('corriger un jour férié et expliquer une date déjà non travaillée', async ({ page }) => {
  await repondre(page)
  await ouvrir(page, [])
  await commencer(page)
  await etape(page, 'Jours non travaillés').click()
  await bouton(page, 'Ajouter un jour férié').click()
  await page.keyboard.type('Vendredi saint')
  for (const [date, message] of [
    ['2026-11-08', 'Un dimanche n’est jamais travaillé. Choisis un autre jour.'],
    ['2026-11-11', 'Ce jour est déjà non travaillé : Armistice de 1918.'],
    ['2026-10-20', 'Ce jour est déjà non travaillé : Vacances de la Toussaint.'],
  ] as const) {
    await page.getByLabel('Date').fill(date)
    await bouton(page, 'Valider ce jour férié').click()
    await expect(page.getByRole('alert')).toHaveText(message)
    await expect(page.getByLabel('Nom du jour férié')).toBeFocused()
  }
  await analyser(page, 'Jour férié refusé')
  await page.getByLabel('Date').fill('2027-03-25')
  await bouton(page, 'Valider ce jour férié').click()
  await bouton(page, 'Modifier Vendredi saint').click()
  await expect(page.locator('.month-bar')).toContainText('mars 2027')
  await page.getByLabel('Date').fill('2027-03-26')
  await bouton(page, 'Valider ce jour férié').click()
  await expect(jour(page, '2027-03-26')).toHaveAttribute('data-look', 'public')
  await expect(jour(page, '2027-03-25')).toHaveAttribute('data-look', 'work')
})

test.describe('Au toucher', () => {
  test.use({ hasTouch: true, viewport: { width: 400, height: 900 } })
  test('toucher un jour ouvre un jour férié', async ({ page }) => {
    await repondre(page)
    await ouvrir(page, [])
    await commencer(page)
    await etape(page, 'Jours non travaillés').tap()
    await jour(page, '2026-09-09').tap()
    await expect(page.getByLabel('Date')).toHaveValue('2026-09-09')
  })
})

test('ouvrir un ancien cahier : jour fermé devenu férié, mercredi matin et ouvertures sans effet', async ({ page }) => {
  await ouvrir(page, [annee({
    wednesday: true, exceptions: [{ date: '2026-11-03', open: false }, { date: '2026-11-07', open: true }],
  })])
  await rubrique(page, 'Jours non travaillés').click()
  await bouton(page, 'Mois suivant').click()
  await expect(jour(page, '2026-11-03')).toContainText('Jour fermé')
  await expect(jour(page, '2026-11-04')).toHaveAttribute('data-look', 'work')
  await rubrique(page, 'Classes').click()
  await bouton(page, 'Choisir CP B').click()
  await enregistre(page)
  const [lue] = await disque(page)
  expect(lue).toEqual(annee({
    activeClass: 2, custom: true, publicHolidays: [nationaux[0], ferie('2026-11-03', 'Jour fermé'), ...nationaux.slice(1)],
  }))
})

test('saisir l’année et ses vacances à la main quand le ministère ne répond pas', async ({ page }) => {
  await page.route('https://data.education.gouv.fr/**', route => route.abort())
  await ouvrir(page, [])
  await commencer(page)
  await expect(page.getByText('Calendrier indisponible.')).toBeVisible()
  await expect(bouton(page, 'Chercher à nouveau les dates officielles')).toBeVisible()
  await page.getByLabel('Rentrée des élèves').fill('2026-09-01')
  await page.getByLabel('Dernier jour de classe').fill('2026-07-02')
  await bouton(page, 'Continuer vers les jours non travaillés').click()
  await expect(page.getByRole('alert')).toHaveText('Le dernier jour doit être après la rentrée.')
  await page.getByLabel('Dernier jour de classe').fill('2027-07-02')
  await bouton(page, 'Continuer vers les jours non travaillés').click()
  await bouton(page, 'Ajouter des vacances').click()
  await page.keyboard.type('Vacances de la Toussaint')
  await page.getByLabel('Premier jour sans classe').fill('2026-10-17')
  await page.getByLabel('Reprise le').fill('2026-11-02')
  await page.keyboard.press('Enter')
  await bouton(page, 'Continuer vers les classes').click()
  // Les classes peuvent attendre.
  await bouton(page, 'Annuler').click()
  await bouton(page, 'Créer l’année').click()
  await enregistre(page)
  expect((await disque(page))[0]).toMatchObject({ holidays: [toussaint], classes: [] })
  await expect(page.getByText('Aucune classe. Crée ta première classe')).toBeVisible()
})

test('ignorer une réponse tardive après un changement d’académie', async ({ page }) => {
  let liberer = () => {}
  const attente = new Promise<void>(resolve => { liberer = resolve })
  await page.route('https://data.education.gouv.fr/**', async route => {
    const lyon = decodeURIComponent(route.request().url()).includes('Lyon')
    if (lyon) await attente
    await route.fulfill({ json: { results: lyon ? ministere : ministere.slice(0, 2).concat(ministere.slice(-1)) } })
  })
  await ouvrir(page, [])
  await commencer(page)
  await expect(page.getByText('Recherche des dates officielles…')).toBeVisible()
  await page.getByLabel('Académie').selectOption({ label: 'Dijon' })
  await expect(page.getByText('Vacances trouvées : 1')).toBeVisible()
  const tardive = page.waitForResponse(/Lyon/)
  liberer()
  await tardive
  await expect(page.getByText('académie de Dijon')).toBeVisible()
  await expect(page.getByText('Vacances trouvées : 1')).toBeVisible()
})

test('abandonner la création seulement après accord, sans rien écrire', async ({ page }) => {
  await repondre(page)
  await ouvrir(page, [annee()])
  await commencer(page)
  page.once('dialog', dialog => dialog.dismiss())
  await bouton(page, 'Annuler la création').click()
  await expect(titre(page, 'Quelle année, et où ?')).toBeVisible()
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Annuler la création').click()
  await expect(titre(page, 'Année 2026-2027')).toBeFocused()
  expect(await disque(page)).toEqual([annee()])
})

test('nommer le calendrier perdu avant de supprimer une année sans classe', async ({ page }) => {
  await ouvrir(page, [annee({ classes: [], activeClass: undefined })])
  await rubrique(page, 'Année').click()
  let message = ''
  page.once('dialog', async dialog => {
    message = dialog.message()
    await dialog.dismiss()
  })
  await bouton(page, 'Supprimer cette année vide').click()
  expect(message).toContain('et son calendrier')
  await expect(titre(page, 'Année 2026-2027')).toBeVisible()
})

test('garder toute la saisie après un refus d’écriture puis réessayer', async ({ page }) => {
  await repondre(page)
  await ouvrir(page, [])
  await commencer(page)
  await etape(page, 'Classes').click()
  await page.getByLabel('Nom de la classe').fill('CE1')
  await page.keyboard.press('Enter')
  await page.evaluate(() => sessionStorage.setItem('refus', '1'))
  await bouton(page, 'Créer l’année').click()
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'CE1' }).getByText('Classe active')).toBeVisible()
  await expect(bouton(page, 'Créer l’année')).toBeDisabled()
  await page.evaluate(() => sessionStorage.removeItem('refus'))
  await bouton(page, 'Réessayer l’enregistrement').click()
  await enregistre(page)
  await rouvrir(page)
  await rubrique(page, 'Jours non travaillés').click()
  await expect(page.getByText('reprise le lundi 2 novembre 2026')).toBeVisible()
  expect(await disque(page)).toHaveLength(1)
})
