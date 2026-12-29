import { analyser } from './axe'
import { expect, test } from '@playwright/test'
import { accueil, fermer, ouvrir } from './parcours'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 800 } })

    test('Accueil réel', async ({ page }) => {
      await test.step('Titre de la page', () => accueil(page))
      await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', colorScheme)
      await analyser(page, 'Accueil')
    })

    test('Écrans de compte sans service distant', async ({ page }) => {
      await accueil(page)
      await page.keyboard.press('Tab')
      await expect(page.getByRole('textbox', { name: 'Adresse e-mail' })).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByLabel(/^Mot de passe/)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Créer un compte' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: 'Créer un compte' })).toBeFocused()
      await expect(page.getByLabel(/^Mot de passe/)).toHaveAttribute('autocomplete', 'new-password')
      await analyser(page, 'Inscription')
      await page.getByRole('button', { name: 'Revenir à la connexion' }).click()
      await page.getByRole('button', { name: 'Mot de passe oublié' }).click()
      await expect(page.getByRole('heading', { name: 'Demander un lien de réinitialisation' })).toBeFocused()
      await analyser(page, 'Récupération')
      await page.setViewportSize({ width: 320, height: 800 })
      expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    })

    test('Dialogue fictif', async ({ page }) => {
      await page.goto('http://127.0.0.1:4174/')
      await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', colorScheme)
      await test.step('Ouverture', () => ouvrir(page))
      await analyser(page, 'Dialogue ouvert · destination vide')
      await test.step('Tab et Maj+Tab', async () => {
        const champ = page.getByRole('textbox', { name: 'Destination' })
        await expect(champ).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(page.getByRole('button', { name: 'Vérifier le report' })).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(champ).toBeFocused()
      })
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toBeVisible()
      await analyser(page, 'Erreur de destination')
      await test.step('Échap et retour du focus', () => fermer(page))
      await analyser(page, 'Dialogue fermé')
      await page.keyboard.press('Enter')
      const destination = page.getByRole('textbox', { name: 'Destination' })
      await expect(destination).toBeFocused()
      await destination.fill('Vendredi')
      await fermer(page)
      await page.keyboard.press('Enter')
      await expect(destination).toBeFocused()
      await expect(destination).toHaveValue('Vendredi')
      for (const cible of [destination, page.getByRole('button', { name: 'Vérifier le report' })]) {
        expect((await cible.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      }
      await page.keyboard.press('Enter')
      await expect(page.getByRole('status')).toContainText('Vendredi')
      await analyser(page, 'Aperçu du report')
      await page.setViewportSize({ width: 320, height: 800 })
      const dialogue = page.getByRole('dialog')
      expect(await dialogue.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await expect(dialogue.getByRole('button', { name: 'Fermer' })).toBeInViewport()
    })
  })
}
