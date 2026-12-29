import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'

const app = 'http://127.0.0.1:4175/e2e/auth/?code=confirmation'
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const memoire = (page: Page) => page.getByRole('checkbox', { name: 'Se souvenir de ce dossier sur cet ordinateur' })
const annee = {
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false,
  classes: [{ id: 1, name: 'CP A', archived: false, grid: [] }], periods: [], activeClass: 1,
}

// Le stockage privé du navigateur fournit de vrais accès à des dossiers, sans fenêtre de choix.
async function preparer(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(sessionStorage.getItem('choix') ?? 'Cahier') })
    Object.defineProperty(FileSystemHandle.prototype, 'requestPermission', { configurable: true, value: async () =>
      sessionStorage.getItem('refus') ? 'denied' : 'granted' })
  })
  await page.goto(app)
  await page.evaluate(async annee => {
    const racine = await navigator.storage.getDirectory()
    for (const [dossier, owner] of [['Cahier', 'enseignant-fictif'], ['Autre', 'enseignant-fictif'], ['Etranger', 'compte-b']]) {
      const cible = await racine.getDirectoryHandle(dossier!, { create: true })
      const flux = await (await cible.getFileHandle('la-marge-annees.json', { create: true })).createWritable()
      await flux.write(JSON.stringify({ version: 1, owner, years: [annee] }))
      await flux.close()
    }
  }, annee)
  await reglages(page)
}
async function reglages(page: Page) {
  if (page.viewportSize()!.width <= 768) {
    await expect(bouton(page, 'Menu')).toHaveAttribute('aria-expanded', 'false')
    await bouton(page, 'Menu').click()
  }
  await page.getByRole('link', { name: 'Année et classes' }).click()
}
async function recharger(page: Page) {
  await page.goto(app)
  await reglages(page)
}
const contenu = (page: Page, dossier: string) => page.evaluate(async nom => {
  const cible = await (await navigator.storage.getDirectory()).getDirectoryHandle(nom)
  return (await (await cible.getFileHandle('la-marge-annees.json')).getFile()).text()
}, dossier)
async function memoriser(page: Page) {
  await memoire(page).check()
  await bouton(page, 'Choisir mon dossier').click()
  await expect(page.getByText('mémorisé sur cet ordinateur')).toBeVisible()
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Dossier · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('retrouver au clavier le dossier mémorisé, l’année et la classe', async ({ page }) => {
      await preparer(page)
      await expect(memoire(page)).not.toBeChecked()
      await analyser(page, 'Choix du dossier')
      await memoire(page).focus()
      await page.keyboard.press('Space')
      await page.keyboard.press('Tab')
      await expect(bouton(page, 'Choisir mon dossier')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByText('mémorisé sur cet ordinateur')).toBeVisible()
      await recharger(page)
      await expect(bouton(page, 'Rouvrir Cahier')).toBeVisible()
      await expect(memoire(page)).toBeChecked()
      await analyser(page, 'Dossier mémorisé')
      for (const name of ['Rouvrir Cahier', 'Choisir un autre dossier', 'Oublier ce dossier'])
        expect((await bouton(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await bouton(page, 'Rouvrir Cahier').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText(/^Année active · /)).toContainText('CP A')
    })
  })
}

test('ne rien mémoriser sans cocher la case', async ({ page }) => {
  await preparer(page)
  await bouton(page, 'Choisir mon dossier').click()
  await expect(page.getByText(/^Année active · /)).toContainText('CP A')
  await recharger(page)
  await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Rouvrir/ })).toHaveCount(0)
})

test('séparer deux comptes et retrouver le dossier après reconnexion', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.goto(app + '&compte=compte-b')
  await reglages(page)
  await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
  await expect(page.getByText('Rouvrir Cahier')).toHaveCount(0)
  await bouton(page, 'Choisir mon dossier').click()
  await expect(page.getByText(/Dossier non ouvert/)).toBeVisible()
  await recharger(page)
  await expect(bouton(page, 'Rouvrir Cahier')).toBeVisible()
  await page.getByRole('link', { name: 'Mon compte' }).click()
  await bouton(page, 'Se déconnecter').click()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  await recharger(page)
  await expect(bouton(page, 'Rouvrir Cahier')).toBeVisible()
})

test('oublier le dossier avant ou après ouverture sans modifier les fichiers', async ({ page }) => {
  await preparer(page)
  const avant = await contenu(page, 'Cahier')
  for (const ouvert of [true, false]) {
    await memoriser(page)
    if (!ouvert) await recharger(page)
    await bouton(page, 'Oublier ce dossier').click()
    await expect(page.getByText('Dossier oublié sur cet ordinateur.')).toBeVisible()
    await recharger(page)
    await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
    await expect(memoire(page)).not.toBeChecked()
  }
  expect(await contenu(page, 'Cahier')).toBe(avant)
})

test('rendre le focus au titre après chaque action sur le dossier', async ({ page }) => {
  await preparer(page)
  const titre = page.getByRole('heading', { name: 'Années scolaires' })
  const activer = async (name: string) => {
    await bouton(page, name).focus()
    await page.keyboard.press('Enter')
    await expect(titre).toBeFocused()
  }
  await memoire(page).check()
  await activer('Choisir mon dossier')
  await recharger(page)
  await page.evaluate(() => sessionStorage.setItem('refus', '1'))
  await activer('Rouvrir Cahier')
  await page.evaluate(() => sessionStorage.removeItem('refus'))
  await activer('Rouvrir Cahier')
  await activer('Oublier ce dossier')
})

test('expliquer un refus puis réessayer', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.evaluate(() => sessionStorage.setItem('refus', '1'))
  await recharger(page)
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/Accès refusé/)).toBeVisible()
  await page.evaluate(() => sessionStorage.removeItem('refus'))
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/^Année active · /)).toContainText('CP A')
})

test('signaler un dossier absent sans le recréer, puis choisir et mémoriser un autre dossier', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.evaluate(async () =>
    (await navigator.storage.getDirectory()).removeEntry('Cahier', { recursive: true }))
  await recharger(page)
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/Dossier introuvable.*clé USB/)).toBeVisible()
  expect(await page.evaluate(async () => {
    const noms = []
    for await (const nom of (await navigator.storage.getDirectory()).keys()) noms.push(nom)
    return noms.sort()
  })).toEqual(['Autre', 'Etranger'])
  await page.evaluate(() => sessionStorage.setItem('choix', 'Autre'))
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(page.getByText(/^Année active · /)).toContainText('CP A')
  await recharger(page)
  await expect(bouton(page, 'Rouvrir Autre')).toBeVisible()
})

test('refuser à la réouverture un cahier passé à un autre compte', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.evaluate(async () => {
    const cible = await (await navigator.storage.getDirectory()).getDirectoryHandle('Cahier')
    const flux = await (await cible.getFileHandle('la-marge-annees.json')).createWritable()
    await flux.write(JSON.stringify({ version: 1, owner: 'compte-b', years: [] }))
    await flux.close()
  })
  await recharger(page)
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/lié à un autre compte/)).toBeVisible()
  await expect(page.getByText(/^Année active · /)).toHaveCount(0)
})
