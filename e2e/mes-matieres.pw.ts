import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'
import { app, bouton, couper, semer } from './base'

async function menu(page: Page, name: string) {
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name }).click()
}
async function ouvrir(page: Page) {
  await page.route('https://data.education.gouv.fr/**', route => route.abort())
  await page.goto(app)
  await menu(page, 'Matières')
}
const nom = (page: Page) => page.getByRole('textbox', { name: 'Nom de la matière' })
const abreviation = (page: Page) => page.getByRole('textbox', { name: 'Abréviation (facultative)' })
const creerMatiere = (page: Page) => bouton(page, 'Créer une matière')
const enregistre = (page: Page) => page.getByText('Enregistré', { exact: true })
const carte = (page: Page, name: string) => page.locator('.card').filter({ has: page.getByText(name, { exact: true }) })
const base = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('matieres') ?? '{}'))
async function creer(page: Page, name: string) {
  await creerMatiere(page).click()
  await nom(page).fill(name)
  await page.keyboard.press('Enter')
  await expect(enregistre(page)).toBeVisible()
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Mes matières · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('créer, refuser, personnaliser et retrouver au clavier', async ({ page }) => {
      await ouvrir(page)
      await expect(creerMatiere(page)).toBeVisible()
      await analyser(page, 'Aucune matière personnelle')
      await creerMatiere(page).focus()
      await page.keyboard.press('Enter')
      await expect(nom(page)).toBeFocused()
      await analyser(page, 'Nouvelle matière')
      for (const refuse of ['   ', 'français']) {
        await nom(page).fill(refuse)
        await page.keyboard.press('Enter')
        await expect(page.getByRole('alert')).toBeVisible()
        await expect(nom(page)).toBeFocused()
        await expect(nom(page)).toHaveValue(refuse)
      }
      await analyser(page, 'Nom refusé')
      await nom(page).fill('Jardin')
      await page.keyboard.press('Enter')
      await expect(enregistre(page)).toBeVisible()
      await expect(creerMatiere(page)).toBeFocused()
      await expect(carte(page, 'Jardin')).toContainText('Sans volume national')

      // Matière officielle : couleur et abréviation au clavier.
      await page.getByRole('combobox', { name: 'Niveau' }).selectOption('CP')
      const crayon = page.getByRole('button', { name: 'Personnaliser Éducation physique et sportive' })
      await crayon.focus()
      await page.keyboard.press('Enter')
      await expect(abreviation(page)).toBeFocused()
      await expect(nom(page)).toHaveCount(0)
      await abreviation(page).fill('EPS')
      await page.keyboard.press('Tab')
      await page.keyboard.press('ArrowRight')
      const couleur = await page.getByRole('radio', { checked: true }).getAttribute('value')
      await analyser(page, 'Personnaliser')
      await abreviation(page).press('Enter')
      await expect(crayon).toBeFocused()
      await expect(page.locator('.badge', { hasText: 'EPS' })).toHaveAttribute('data-color', couleur!)

      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      // L’aide du crayon, ouverte au focus, se ferme avec Échap.
      await crayon.focus()
      await expect(crayon.locator('.bubble')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('.bubble')).toHaveCount(0)
      await analyser(page, 'Matières personnalisées à 320 px')
      for (const cible of [creerMatiere(page), crayon, bouton(page, 'Modifier Jardin'), bouton(page, 'Supprimer Jardin')])
        expect((await cible.boundingBox())?.height).toBeGreaterThanOrEqual(44)

      // Réouverture, à un autre niveau.
      await ouvrir(page)
      await expect(carte(page, 'Jardin')).toBeVisible()
      await page.getByRole('combobox', { name: 'Niveau' }).selectOption('CM2')
      await expect(page.locator('.badge', { hasText: 'EPS' })).toBeVisible()
      await expect(page.getByRole('rowheader', { name: 'Éducation physique et sportive', exact: true })).toBeVisible()
    })
  })
}

test('garder l’aide du crayon tant que le survol ou le focus la demande', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('combobox', { name: 'Niveau' }).selectOption('CP')
  const crayon = page.getByRole('button', { name: 'Personnaliser Français' })
  const aide = crayon.locator('.bubble')
  // Le focus reste quand le pointeur part, et inversement.
  await crayon.focus()
  await crayon.hover()
  await page.mouse.move(0, 0)
  await expect(aide).toHaveText('Couleur et abréviation')
  await crayon.hover()
  await aide.hover()
  await crayon.blur()
  await expect(aide).toBeVisible()
  await crayon.focus()
  await page.keyboard.press('Escape')
  await expect(aide).toHaveCount(0)
  await expect(crayon).toBeFocused()
})

test('renommer puis supprimer après une confirmation qui nomme la matière', async ({ page }) => {
  await ouvrir(page)
  await creer(page, 'Jardin')
  const id = (await base(page))['enseignant-fictif'].data.custom[0].id
  await bouton(page, 'Modifier Jardin').click()
  await nom(page).fill('Potager')
  await page.keyboard.press('Enter')
  await expect(carte(page, 'Potager')).toBeVisible()
  expect((await base(page))['enseignant-fictif'].data.custom[0]).toMatchObject({ id, name: 'Potager' })
  page.once('dialog', dialog => {
    expect(dialog.message()).toContain('Potager')
    void dialog.dismiss()
  })
  await bouton(page, 'Supprimer Potager').click()
  await expect(carte(page, 'Potager')).toBeVisible()
  page.once('dialog', dialog => void dialog.accept())
  await bouton(page, 'Supprimer Potager').click()
  await expect(carte(page, 'Potager')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Mes matières' })).toBeFocused()
})

test('archiver une matière placée dans un créneau, puis la restaurer', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('matieres', localStorage.getItem('matieres') ?? JSON.stringify({
    'enseignant-fictif': { version: 1, format: 1, data: {
      custom: [{ id: 'perso-1', name: 'Jardin', color: 'vert', archived: false }], official: {},
    } },
  })))
  await semer(page, [{ id: 1, name: '2025-2026', academy: 'Lyon', start: '2025-09-01', end: '2026-07-02', archived: true,
    classes: [{ id: 1, name: 'CP A', archived: true, grid: [{ subject: 'perso-1' }] }], periods: [] }])
  await ouvrir(page)
  await expect(bouton(page, 'Supprimer Jardin')).toHaveCount(0)
  await bouton(page, 'Archiver Jardin').click()
  await expect(carte(page, 'Jardin')).toHaveCount(0)
  await bouton(page, 'Matières archivées').click()
  await analyser(page, 'Matières archivées')
  await bouton(page, 'Restaurer Jardin').click()
  await expect(page.getByText('Aucune matière archivée.')).toBeVisible()
  await bouton(page, 'Retour aux matières').click()
  await expect(carte(page, 'Jardin')).toBeVisible()
})

test('garder la saisie après un refus d’écriture et après un changement fait ailleurs', async ({ page, context }) => {
  await ouvrir(page)
  await creerMatiere(page).click()
  await nom(page).fill('Jardin')
  await couper(page, 'refus')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Échec de l’enregistrement')).toBeVisible()
  await expect(nom(page)).toHaveValue('Jardin')
  await analyser(page, 'Échec d’enregistrement')
  await couper(page, 'refus', false)
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(carte(page, 'Jardin')).toHaveCount(1)

  const autre = await context.newPage()
  await ouvrir(autre)
  await creer(autre, 'Verger')
  await creerMatiere(page).click()
  await nom(page).fill('Chorale')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Rien n’a été écrasé')).toBeVisible()
  await expect(nom(page)).toHaveValue('Chorale')
  await analyser(page, 'Conflit')
  page.once('dialog', dialog => void dialog.dismiss())
  await bouton(page, 'Abandonner mes modifications et recharger').click()
  await expect(nom(page)).toHaveValue('Chorale')
  page.once('dialog', dialog => void dialog.accept())
  await bouton(page, 'Abandonner mes modifications et recharger').click()
  await expect(carte(page, 'Verger')).toBeVisible()
  await expect(carte(page, 'Chorale')).toHaveCount(0)
})

test('suspendre la personnalisation tant que le chargement échoue', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('reprise')) sessionStorage.setItem('panne', '1')
  })
  await ouvrir(page)
  await expect(page.getByRole('alert')).toContainText('Chargement de tes matières impossible')
  await page.getByRole('combobox', { name: 'Niveau' }).selectOption('CP')
  await expect(page.getByRole('rowheader', { name: 'Français' })).toBeVisible()
  await expect(creerMatiere(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Personnaliser/ })).toHaveCount(0)
  await analyser(page, 'Chargement échoué')
  await page.evaluate(() => sessionStorage.setItem('reprise', '1'))
  await couper(page, 'panne', false)
  await bouton(page, 'Réessayer').click()
  await expect(creerMatiere(page)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Matières', level: 2 })).toBeFocused()
})

test('confirmer la déconnexion quand une matière est en cours de saisie', async ({ page }) => {
  await ouvrir(page)
  await creerMatiere(page).click()
  await nom(page).fill('Jardin')
  await menu(page, 'Mon compte')
  let question = ''
  page.once('dialog', dialog => {
    question = dialog.message()
    void dialog.dismiss()
  })
  await bouton(page, 'Se déconnecter').click()
  expect(question).toContain('matières')
  await menu(page, 'Matières')
  await expect(nom(page)).toHaveValue('Jardin')
})
