import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'
import { couper, disque, rouvrir, semer } from './base'

const year = (id: number, name: string, change = {}) => ({
  id, name, academy: 'Lyon', start: '2000-09-01', end: '2099-07-02',
  archived: false, classes: [] as object[], periods: [], ...change,
})
const grille = (id: number, name: string, cours: string) => ({ id, name, archived: false, grid: [cours] })
const deuxClasses = (id: number, name: string, activeClass = 1) => year(id, name, {
  classes: [grille(1, 'CP A', 'lecture'), grille(2, 'CP B', 'calcul')], activeClass,
})

async function ouvrir(page: Page, years: object[]) {
  await semer(page, years)
  await rouvrir(page)
}
async function menu(page: Page, name: string) {
  const bascule = page.getByRole('button', { name: 'Menu' })
  if (page.viewportSize()!.width <= 768) {
    await expect(bascule).toHaveAttribute('aria-expanded', 'false')
    await bascule.click()
  }
  await page.getByRole('link', { name }).click()
}
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const active = (page: Page) => page.getByText(/^Année active · /)
const nom = (page: Page) => page.getByRole('textbox', { name: 'Nom de la classe' })
const refuser = (page: Page, refus: boolean) => couper(page, 'refus', refus)
async function nommer(page: Page, name: string) {
  await nom(page).fill(name)
  await page.keyboard.press('Enter')
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Classes · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('créer deux classes au clavier, choisir et retrouver la sélection', async ({ page }) => {
      await ouvrir(page, [year(1, '2026-2027')])
      await expect(page.getByText('Aucune classe. Crée ta première classe')).toBeVisible()
      await analyser(page, 'Aucune classe')
      await bouton(page, 'Créer une classe').focus()
      await page.keyboard.press('Enter')
      await expect(nom(page)).toBeFocused()
      await analyser(page, 'Nouvelle classe')
      await nommer(page, '   ')
      await expect(page.getByRole('alert')).toHaveText('Indique un nom de classe.')
      await expect(nom(page)).toBeFocused()
      await analyser(page, 'Nom refusé')
      await nommer(page, 'CP A')
      await expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Classes · 2026-2027' })).toBeFocused()
      await bouton(page, 'Créer une classe').click()
      await nommer(page, '  cp a ')
      await expect(page.getByRole('alert')).toContainText('existe déjà')
      await nommer(page, 'CP B')
      await expect(active(page)).toContainText('CP B')
      await bouton(page, 'Choisir CP A').click()
      await expect(active(page)).toContainText('2026-2027')
      await expect(active(page)).toContainText('CP A')
      await analyser(page, 'Deux classes')
      for (const name of ['Renommer CP A', 'Supprimer CP A', 'Choisir CP B', 'Créer une classe'])
        expect((await bouton(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
      await rouvrir(page)
      await expect(active(page)).toContainText('CP A')
    })
  })
}

test('renommer sans perdre la grille ni la sélection, et sans toucher à l’autre classe', async ({ page }) => {
  await ouvrir(page, [deuxClasses(1, '2026-2027')])
  await bouton(page, 'Renommer CP A').click()
  await nommer(page, ' cp b ')
  await expect(page.getByRole('alert')).toContainText('existe déjà')
  await nommer(page, 'CP Soleil')
  await expect(active(page)).toContainText('CP Soleil')
  expect(await disque(page)).toEqual([year(1, '2026-2027', {
    classes: [grille(1, 'CP Soleil', 'lecture'), grille(2, 'CP B', 'calcul')], activeClass: 1,
  })])
})

test('supprimer une classe vide seulement après confirmation, puis demander un choix', async ({ page }) => {
  await ouvrir(page, [year(1, '2026-2027', {
    classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }, { id: 2, name: 'CP B', archived: false, grid: [] }],
    activeClass: 1,
  })])
  page.once('dialog', dialog => dialog.dismiss())
  await bouton(page, 'Supprimer CP A').click()
  await expect(active(page)).toContainText('CP A')
  page.on('dialog', dialog => dialog.accept())
  await bouton(page, 'Supprimer CP A').click()
  await expect(page.getByText('Choisis la classe à utiliser.')).toBeVisible()
  await expect(active(page)).toContainText('aucune')
  await rouvrir(page)
  await expect(active(page)).toContainText('aucune')
  await bouton(page, 'Choisir CP B').click()
  await bouton(page, 'Supprimer CP B').click()
  await expect(page.getByText('Aucune classe. Crée ta première classe')).toBeVisible()
  await expect(bouton(page, 'Créer une classe')).toBeVisible()
})

test('archiver, réutiliser le nom puis restaurer sous un autre nom', async ({ page }) => {
  await ouvrir(page, [deuxClasses(1, '2026-2027')])
  await expect(bouton(page, 'Supprimer CP A')).toHaveCount(0)
  await bouton(page, 'Archiver CP A').click()
  await expect(page.getByText('Choisis la classe à utiliser.')).toBeVisible()
  await bouton(page, 'Créer une classe').click()
  await nommer(page, 'CP A')
  await expect(active(page)).toContainText('CP A')
  await rouvrir(page)
  await bouton(page, 'Classes archivées').click()
  await expect(page.getByRole('heading', { name: 'Classes archivées · 2026-2027' })).toBeFocused()
  await analyser(page, 'Classes archivées')
  const avant = await disque(page)
  await bouton(page, 'Restaurer CP A').click()
  await expect(page.getByText(/Une autre classe porte déjà ce nom/)).toBeVisible()
  await bouton(page, 'Annuler').click()
  expect(await disque(page)).toEqual(avant)
  await bouton(page, 'Restaurer CP A').click()
  await nommer(page, 'CP C')
  await expect(page.getByText('Aucune classe archivée.')).toBeVisible()
  expect((await disque(page))[0]).toMatchObject({
    classes: [grille(1, 'CP C', 'lecture'), grille(2, 'CP B', 'calcul'), { id: 3, name: 'CP A', grid: [] }],
    activeClass: 3,
  })
})

test('chaque année garde sa classe active', async ({ page }) => {
  await ouvrir(page, [deuxClasses(1, '2026-2027', 1), deuxClasses(2, '2027-2028', 2)])
  await bouton(page, 'Activer le n° 1').click()
  await expect(active(page)).toContainText('CP A')
  await bouton(page, 'Activer le n° 2').click()
  await expect(active(page)).toContainText('CP B')
  await bouton(page, 'Activer le n° 1').click()
  await expect(active(page)).toContainText('CP A')
})

test('conserver la saisie après un refus d’écriture et réessayer', async ({ page }) => {
  await ouvrir(page, [deuxClasses(1, '2026-2027')])
  await refuser(page, true)
  await bouton(page, 'Créer une classe').click()
  await nommer(page, 'CE1')
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(nom(page)).toHaveValue('CE1')
  await expect(bouton(page, 'Choisir CP B')).toHaveCount(0)
  let message = ''
  page.once('dialog', async dialog => {
    message = dialog.message()
    await dialog.dismiss()
  })
  await menu(page, 'Mon compte')
  await bouton(page, 'Se déconnecter').click()
  expect(message).toContain('non enregistrées')
  await menu(page, 'Année et classes')
  await expect(nom(page)).toHaveValue('CE1')
  await refuser(page, false)
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(active(page)).toContainText('CE1')
  await refuser(page, true)
  await bouton(page, 'Choisir CP B').click()
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(bouton(page, 'Choisir CP B')).toBeDisabled()
  await refuser(page, false)
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(active(page)).toContainText('CP B')
})

test('passer du paramétrage au compte sans perdre la saisie', async ({ page }) => {
  await ouvrir(page, [deuxClasses(1, '2026-2027')])
  const titre = (name: string) => page.getByRole('heading', { name, level: 2 })
  await expect(page.getByRole('link', { name: 'Année et classes' })).toHaveAttribute('aria-current', 'page')
  await expect(titre('Mon compte')).toBeHidden()
  await bouton(page, 'Créer une classe').click()
  await nom(page).fill('CE1')
  await menu(page, 'Mon compte')
  await expect(titre('Mon compte')).toBeFocused()
  await expect(titre('Année et classes')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Autres années', includeHidden: true })).toBeHidden()
  await page.goBack()
  await expect(titre('Année et classes')).toBeFocused()
  await expect(nom(page)).toHaveValue('CE1')
  await menu(page, 'Mon compte')
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Se déconnecter').click()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  expect(new URL(page.url()).hash).toBe('')
})
