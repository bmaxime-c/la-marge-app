import { randomBytes } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'

const accueil = 'http://127.0.0.1:4175/e2e/auth/'
const app = accueil + '?code=confirmation'
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const titre = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const memoire = (page: Page) => page.getByRole('checkbox', { name: 'Se souvenir de ce dossier sur cet ordinateur' })
const nom = (page: Page) => page.getByRole('textbox', { name: 'Nom de la classe' })
const active = (page: Page) => page.getByText(/^Année active · /)
const annee = (classe: string) => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2000-09-01', end: '2099-07-02', archived: false,
  classes: [{ id: 1, name: classe, archived: false, grid: [] }], periods: [], activeClass: 1,
})

const ecrire = (page: Page, dossier: string, owner: string, years: object[]) =>
  page.evaluate(async ([dossier, contenu]) => {
    const cible = await (await navigator.storage.getDirectory()).getDirectoryHandle(dossier!, { create: true })
    const flux = await (await cible.getFileHandle('la-marge-annees.json', { create: true })).createWritable()
    await flux.write(contenu!)
    await flux.close()
  }, [dossier, JSON.stringify({ version: 1, owner, years })])
const lire = (page: Page, dossier: string) => page.evaluate(async nom => {
  const cible = await (await navigator.storage.getDirectory()).getDirectoryHandle(nom)
  return (await (await cible.getFileHandle('la-marge-annees.json')).getFile()).text()
}, dossier)
const dossiers = (page: Page) => page.evaluate(async () => {
  const noms = []
  for await (const nom of (await navigator.storage.getDirectory()).keys()) noms.push(nom)
  return noms.sort()
})
const retirer = (page: Page, dossier: string) => page.evaluate(async nom =>
  (await navigator.storage.getDirectory()).removeEntry(nom, { recursive: true }), dossier)
const regler = (page: Page, cle: string, valeur: string) =>
  page.evaluate(([cle, valeur]) => sessionStorage.setItem(cle!, valeur!), [cle, valeur])

// Le stockage privé du navigateur fournit de vrais accès à des dossiers. Seules la fenêtre de choix
// et la réponse à la demande d’autorisation sont simulées.
async function preparer(page: Page, adresse = app) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () => {
      const choix = sessionStorage.getItem('choix') ?? 'Cahier'
      if (choix === 'annuler') throw new DOMException('Annulé', 'AbortError')
      return (await navigator.storage.getDirectory()).getDirectoryHandle(choix, { create: choix === 'Vide' })
    } })
    const permission = (nom: string, reponse: () => string) =>
      Object.defineProperty(FileSystemHandle.prototype, nom, { configurable: true, value: async () => reponse() })
    // L’automatisation simule sans cesse une action récente, absente après un vrai rechargement.
    if (sessionStorage.getItem('inactif')) Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } })
    permission('queryPermission', () => sessionStorage.getItem('demande') ? 'prompt' : 'granted')
    permission('requestPermission', () => sessionStorage.getItem('refus') === 'oui' ? 'denied' : 'granted')
  })
  await page.goto(accueil)
  await ecrire(page, 'Cahier', 'enseignant-fictif', [annee('CP A')])
  await ecrire(page, 'Autre', 'enseignant-fictif', [annee('CE2 Lune')])
  await ecrire(page, 'Etranger', 'compte-b', [annee('CM2 Secret')])
  await page.goto(adresse)
}
async function reglages(page: Page) {
  if (page.viewportSize()!.width <= 768) {
    await expect(bouton(page, 'Menu')).toHaveAttribute('aria-expanded', 'false')
    await bouton(page, 'Menu').click()
  }
  await page.getByRole('link', { name: 'Année et classes' }).click()
}
async function memoriser(page: Page) {
  await memoire(page).check()
  await bouton(page, 'Choisir mon dossier').click()
  await expect(titre(page, 'Mon compte')).toBeFocused()
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Dossier · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('choisir au clavier, perdre puis retrouver le dossier', async ({ page }) => {
      await preparer(page)
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await expect(bouton(page, 'Se déconnecter')).toBeVisible()
      await expect(memoire(page)).not.toBeChecked()
      await analyser(page, 'Choix du dossier')
      await memoire(page).focus()
      await page.keyboard.press('Space')
      await page.keyboard.press('Tab')
      await expect(bouton(page, 'Choisir mon dossier')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Mon compte')).toBeFocused()
      await analyser(page, 'Dossier dans le compte')
      await retirer(page, 'Cahier')
      await expect(titre(page, 'Dossier inaccessible')).toBeFocused({ timeout: 8000 })
      await expect(page.getByRole('navigation')).toBeHidden()
      await expect(page.getByRole('alert').first()).toContainText('rebranche-la puis réessaie')
      await analyser(page, 'Dossier inaccessible')
      for (const name of ['Réessayer', 'Choisir un autre dossier', 'Se déconnecter'])
        expect((await bouton(page, name).first().boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await bouton(page, 'Réessayer').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText(/Dossier introuvable/)).toBeVisible()
      await expect(titre(page, 'Dossier inaccessible')).toBeFocused()
      await ecrire(page, 'Cahier', 'enseignant-fictif', [annee('CP A')])
      await bouton(page, 'Réessayer').focus()
      await page.keyboard.press('Enter')
      await expect(titre(page, 'Mon compte')).toBeFocused()
    })
  })
}

test('demander le dossier à chaque connexion sans la case, et rester bloqué si le choix est annulé', async ({ page }) => {
  await preparer(page)
  await regler(page, 'choix', 'annuler')
  await bouton(page, 'Choisir mon dossier').click()
  await expect(titre(page, 'Dossier du cahier')).toBeFocused()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await regler(page, 'choix', 'Cahier')
  await bouton(page, 'Choisir mon dossier').click()
  await reglages(page)
  await expect(active(page)).toContainText('CP A')
  await page.goto(app)
  await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Rouvrir/ })).toHaveCount(0)
  await bouton(page, 'Se déconnecter').click()
  await expect(titre(page, 'Connexion')).toBeVisible()
})

test('ouvrir directement le dossier mémorisé, année et classe comprises', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.goto(app)
  await expect(titre(page, 'Mon compte')).toBeVisible()
  await expect(page.getByText('Dossier ouvert : Cahier', { exact: true })).toBeVisible()
  await expect(memoire(page)).toBeChecked()
  await reglages(page)
  await expect(active(page)).toContainText('CP A')
})

test('demander l’accord du navigateur juste après la connexion, sans nouveau choix', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await regler(page, 'demande', 'oui')
  await page.goto(accueil)
  await page.getByLabel(/^Adresse e-mail/).fill('enseignant@example.test')
  await page.getByLabel(/^Mot de passe/).fill(randomBytes(24).toString('base64url'))
  await bouton(page, 'Se connecter').click()
  await expect(page.getByRole('alert')).toContainText('Connexion impossible')
  await bouton(page, 'Se connecter').click()
  await expect(titre(page, 'Mon compte')).toBeFocused()
})

test('après un rechargement, expliquer l’accord demandé, un refus, puis rouvrir', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await regler(page, 'demande', 'oui')
  await regler(page, 'refus', 'oui')
  await regler(page, 'inactif', 'oui')
  await page.goto(app)
  await expect(page.getByRole('alert')).toContainText('Le navigateur demande ton accord')
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/Accès refusé/)).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await regler(page, 'refus', 'non')
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(titre(page, 'Mon compte')).toBeFocused()
})

test('séparer deux comptes et retrouver le dossier après reconnexion', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await page.goto(app + '&compte=compte-b')
  await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
  await expect(page.getByText('Cahier', { exact: true })).toHaveCount(0)
  await bouton(page, 'Choisir mon dossier').click()
  await expect(page.getByText(/Dossier non ouvert/)).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.goto(app)
  await bouton(page, 'Se déconnecter').click()
  await expect(titre(page, 'Connexion')).toBeVisible()
  await page.goto(app)
  await expect(titre(page, 'Mon compte')).toBeVisible()
})

test('changer de dossier depuis Mon compte, ou garder l’actuel si le choix échoue', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  for (const [choix, message] of [['annuler', ''], ['Etranger', 'Dossier non ouvert'], ['Cahier', 'déjà ouvert']]) {
    await regler(page, 'choix', choix!)
    await bouton(page, 'Changer de dossier').click()
    if (message) await expect(page.getByText(new RegExp(message))).toBeVisible()
    await expect(page.getByText('Cahier', { exact: true })).toBeVisible()
  }
  await regler(page, 'choix', 'Autre')
  await bouton(page, 'Changer de dossier').click()
  await expect(page.getByText('Autre', { exact: true })).toBeVisible()
  await reglages(page)
  await expect(active(page)).toContainText('CE2 Lune')
  await page.goto(app)
  await expect(page.getByText('Autre', { exact: true })).toBeVisible()
})

test('ne pas abandonner une saisie en changeant de dossier sans confirmation', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await reglages(page)
  await bouton(page, 'Créer une classe').click()
  await nom(page).fill('CE1')
  await page.getByRole('link', { name: 'Mon compte' }).click()
  await regler(page, 'choix', 'Autre')
  page.once('dialog', dialog => dialog.dismiss())
  await bouton(page, 'Changer de dossier').click()
  await expect(page.getByText('Cahier', { exact: true })).toBeVisible()
  await reglages(page)
  await expect(nom(page)).toHaveValue('CE1')
})

test('décocher la case oublie le dossier sans l’interrompre ni modifier les fichiers', async ({ page }) => {
  await preparer(page)
  const avant = await lire(page, 'Cahier')
  await memoriser(page)
  await memoire(page).uncheck()
  await expect(page.getByText('Dossier oublié sur cet ordinateur.')).toBeVisible()
  await reglages(page)
  await expect(active(page)).toContainText('CP A')
  await page.goto(app)
  await expect(bouton(page, 'Choisir mon dossier')).toBeVisible()
  await expect(memoire(page)).not.toBeChecked()
  expect(await lire(page, 'Cahier')).toBe(avant)
})

test('clé retirée pendant une sauvegarde, puis même cahier à un autre emplacement', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await reglages(page)
  await bouton(page, 'Créer une classe').click()
  await nom(page).fill('CE1')
  await retirer(page, 'Cahier')
  await page.keyboard.press('Enter')
  await expect(titre(page, 'Dossier inaccessible')).toBeFocused({ timeout: 3000 })
  await expect(page.getByRole('alert').first()).toContainText('conservées dans cet onglet')
  await expect(nom(page)).toBeHidden()
  expect(await dossiers(page)).toEqual(['Autre', 'Etranger'])
  await ecrire(page, 'Cahier-lettre-E', 'enseignant-fictif', [annee('CP A')])
  await regler(page, 'choix', 'Cahier-lettre-E')
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(titre(page, 'Année et classes')).toBeFocused()
  await expect(nom(page)).toHaveValue('CE1')
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(active(page)).toContainText('CE1')
  expect(await lire(page, 'Cahier-lettre-E')).toContain('CE1')
  await page.goto(app)
  await expect(page.getByText('Cahier-lettre-E', { exact: true })).toBeVisible()
})

test('dossier perdu, reprendre dans un dossier vide seulement après accord', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await reglages(page)
  await retirer(page, 'Cahier')
  await bouton(page, 'Créer une classe').click()
  await nom(page).fill('CE1')
  await page.keyboard.press('Enter')
  await expect(titre(page, 'Dossier inaccessible')).toBeVisible()
  await regler(page, 'choix', 'Vide')
  page.once('dialog', dialog => dialog.dismiss())
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(titre(page, 'Dossier inaccessible')).toBeFocused()
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(nom(page)).toHaveValue('CE1')
  await bouton(page, 'Réessayer l’enregistrement').click()
  await expect(active(page)).toContainText('CE1')
  const copie = await lire(page, 'Vide')
  for (const classe of ['CP A', 'CE1']) expect(copie).toContain(classe)
})

test('dossier perdu, ouvrir un autre cahier ou se déconnecter demande d’abandonner la saisie', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await reglages(page)
  await bouton(page, 'Créer une classe').click()
  await nom(page).fill('CE1')
  await retirer(page, 'Cahier')
  await page.keyboard.press('Enter')
  await expect(titre(page, 'Dossier inaccessible')).toBeVisible()
  const avant = await lire(page, 'Autre')
  const messages: string[] = []
  page.on('dialog', async dialog => {
    messages.push(dialog.message())
    if (messages.length < 3) await dialog.dismiss()
    else await dialog.accept()
  })
  await bouton(page, 'Se déconnecter').click()
  await regler(page, 'choix', 'Autre')
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(titre(page, 'Dossier inaccessible')).toBeFocused()
  await bouton(page, 'Choisir un autre dossier').click()
  await expect(active(page)).toContainText('CE2 Lune')
  expect(messages).toHaveLength(3)
  for (const message of messages) expect(message).toContain('non enregistrées')
  expect(await lire(page, 'Autre')).toBe(avant)
})

test('refuser à la réouverture un dossier absent ou passé à un autre compte', async ({ page }) => {
  await preparer(page)
  await memoriser(page)
  await ecrire(page, 'Cahier', 'compte-b', [])
  await page.goto(app)
  await expect(page.getByText(/lié à un autre compte/)).toBeVisible()
  await retirer(page, 'Cahier')
  await bouton(page, 'Rouvrir Cahier').click()
  await expect(page.getByText(/Dossier introuvable.*clé USB/)).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  expect(await dossiers(page)).toEqual(['Autre', 'Etranger'])
})
