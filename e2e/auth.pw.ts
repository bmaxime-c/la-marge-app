import { analyser } from './axe'
import { randomBytes } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

const app = 'http://127.0.0.1:4175/e2e/auth/'

// Le stockage privé du navigateur remplace la fenêtre de choix du dossier.
test.beforeEach(({ page }) => page.addInitScript(() => {
  Object.defineProperty(window, 'showDirectoryPicker', { configurable: true, value: () => navigator.storage.getDirectory() })
}))
const choisir = (page: Page) => page.getByRole('button', { name: 'Choisir mon dossier' }).click()

test('Connexion refusée, nouvel essai et déconnexion', async ({ page }) => {
  await page.goto(app)
  const email = page.getByLabel(/^Adresse e-mail/)
  await email.fill('enseignant@example.test')
  await page.getByLabel(/^Mot de passe/).fill(randomBytes(24).toString('base64url'))
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('alert')).toContainText('Connexion impossible')
  await expect(email).toHaveValue('enseignant@example.test')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await choisir(page)
  await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeVisible()
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
})

test('Inscription et ouverture du lien de confirmation', async ({ page }) => {
  await page.goto(app)
  await page.getByRole('button', { name: 'Créer un compte' }).click()
  await page.getByLabel(/^Adresse e-mail/).fill('enseignant@example.test')
  await page.getByLabel(/^Mot de passe/).fill(randomBytes(24).toString('base64url'))
  await page.getByRole('button', { name: 'Créer un compte' }).click()
  await expect(page.getByRole('status', { name: 'État du compte' })).toContainText('un lien sera envoyé')
  await page.goto(app + '?auth=confirmation&code=confirmation')
  await choisir(page)
  await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeVisible()
})

test('Lien expiré, nouvelle demande et changement du mot de passe', async ({ page }) => {
  await page.goto(app + '?auth=recovery&code=expired')
  await expect(page.getByRole('alert')).toContainText('demande un nouveau lien')
  await page.getByRole('button', { name: 'Mot de passe oublié' }).click()
  await page.getByLabel(/^Adresse e-mail/).fill('enseignant@example.test')
  await page.getByRole('button', { name: 'Demander un lien de réinitialisation' }).click()
  await expect(page.getByRole('status', { name: 'État du compte' })).toContainText('tu recevras un lien')
  await page.goto(app + '?auth=recovery&code=recovery')
  const password = page.getByLabel(/^Nouveau mot de passe/)
  await expect(password).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('auth-test-sign-in')))
  await password.fill(randomBytes(24).toString('base64url'))
  await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click()
  await expect(page.getByText('Mot de passe modifié')).toBeVisible()
  await choisir(page)
  await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeVisible()

})

test('Une connexion après restauration synchronise l’onglet initial', async ({ page }) => {
  await page.goto(app)
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('auth-test-sign-in')))
  await choisir(page)
  await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible()
})

test('Navigation et apparence du compte', async ({ page }) => {
  await page.goto(app + '?auth=confirmation&code=confirmation')
  await choisir(page)
  const nav = page.getByRole('navigation')
  const day = nav.getByRole('button', { name: 'Journée' })
  await expect(day).toBeVisible()
  await analyser(page, 'Compte clair')
  await day.hover()
  await expect(nav.getByText('À venir', { exact: true }).last()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(nav.locator('.bubble')).toHaveCount(0)
  await page.mouse.move(0, 0)
  await day.focus()
  await expect(day).toHaveAccessibleDescription('À venir')
  await expect(nav.locator('.bubble')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(nav.locator('.bubble')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(day).toBeHidden()
  await expect(nav.getByRole('button', { name: 'Menu' })).toBeFocused()
  await page.getByLabel('Sombre').check()
  await page.goto(app + '?auth=confirmation&code=confirmation')
  await choisir(page)
  await expect(page.getByLabel('Sombre')).toBeChecked()
  await analyser(page, 'Compte sombre')
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark')
  await page.getByLabel('Automatique').check()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'light')
})

test.describe('Menu tactile', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 800 } })
  test('affiche l’aide sans quitter le compte', async ({ page }) => {
    await page.goto(app + '?auth=confirmation&code=confirmation')
    await choisir(page)
    const menu = page.getByRole('button', { name: 'Menu' })
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await menu.tap()
    const subject = await page.getByText('Semaine type').boundingBox()
    if (!subject) throw new Error('Semaine type inaccessible')
    await page.touchscreen.tap(subject.x + 12, subject.y + 20)
    await expect(page.locator('.bubble')).toHaveText('À venir')
    await page.getByRole('link', { name: 'Mon compte' }).tap()
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Infobulle · ' + colorScheme, () => {
    test.use({ colorScheme })
    test('le focus maintient l’aide après la sortie du pointeur', async ({ page }) => {
      await page.goto(app + '?auth=confirmation&code=confirmation')
      await choisir(page)
      const menu = page.getByRole('button', { name: 'Menu' })
      const day = page.getByRole('button', { name: 'Journée' })
      const help = day.locator('.bubble')
      await menu.focus()
      await page.keyboard.press('Tab')
      await expect(day).toBeFocused()
      await day.hover()
      await help.hover()
      await expect(help).toBeVisible()
      await page.mouse.move(0, 0)
      await expect(day).toBeFocused()
      await expect(help).toBeVisible()
      await page.keyboard.press('Shift+Tab')
      await expect(help).toBeHidden()
    })

    test('le survol maintient l’aide après la perte du focus et Échap la ferme', async ({ page }) => {
      await page.goto(app + '?auth=confirmation&code=confirmation')
      await choisir(page)
      const day = page.getByRole('button', { name: 'Journée' })
      const help = day.locator('.bubble')
      await day.hover()
      await day.focus()
      await page.keyboard.press('Shift+Tab')
      await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused()
      await expect(help).toBeVisible()
      await page.mouse.move(0, 0)
      await expect(help).toBeHidden()
      await day.hover()
      await day.focus()
      await page.keyboard.press('Escape')
      await expect(help).toBeHidden()
      await page.mouse.move(0, 0)
      await expect(day).toBeFocused()
      await expect(help).toBeHidden()
    })
  })
}

for (const discard of [false, true]) {
  test('Écriture refusée puis déconnexion ' + (discard ? 'confirmée' : 'annulée'), async ({ page }) => {
    await page.addInitScript(() => {
      let refused = false
      Object.defineProperty(window, 'showDirectoryPicker', { value: async () => ({
        name: 'Essai',
        keys: async function* () {},
        getFileHandle: async () => ({
          getFile: async () => new Blob([]),
          createWritable: async () => {
            if (!refused) {
              refused = true
              throw new DOMException('Refus', 'NotAllowedError')
            }
            return { write: async () => {}, close: async () => {} }
          },
        }),
      }) })
    })
    await page.route('https://data.education.gouv.fr/**', route => route.abort())
    await page.goto(app + '?code=confirmation')
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await click('Choisir mon dossier')
    await page.getByRole('link', { name: 'Année et classes' }).click()
    await click('Créer une année')
    await page.getByLabel('Académie').selectOption({ label: 'Lyon' })
    await page.getByLabel(/^Rentrée des élèves/).fill('2026-09-01')
    await page.getByLabel(/^Dernier jour de classe/).fill('2027-07-02')
    await click('Continuer vers les jours non travaillés')
    await click('Continuer vers les classes')
    await page.getByLabel(/^Nom de la classe/).fill('Essai local')
    await click('Créer la classe')
    await click('Créer l’année')
    await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
    let message = ''
    page.once('dialog', async dialog => {
      message = dialog.message()
      if (discard) await dialog.accept()
      else await dialog.dismiss()
    })
    await page.getByRole('link', { name: 'Mon compte' }).click()
    await click('Se déconnecter')
    expect(message).toContain('non enregistrées')
    if (!discard) {
      await page.getByRole('link', { name: 'Année et classes' }).click()
      await expect(page.getByRole('listitem').filter({ hasText: 'Essai local' }).getByText('Classe active')).toBeVisible()
      await click('Réessayer l’enregistrement')
      await expect(page.getByText('Enregistré', { exact: true })).toBeVisible()
      await page.getByRole('link', { name: 'Mon compte' }).click()
      await click('Se déconnecter')
    }
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  })
}
