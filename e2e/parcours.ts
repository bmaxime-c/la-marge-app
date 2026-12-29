import { expect, type Page } from '@playwright/test'

export async function accueil(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('main').getByRole('heading', { name: 'La Marge', level: 1 })).toBeVisible()
}

export async function ouvrir(page: Page) {
  const bouton = page.getByRole('button', { name: 'Reporter la séance' })
  await page.keyboard.press('Tab')
  await expect(bouton).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Reporter la séance A' })).toBeVisible()
}

export async function fermer(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Reporter la séance' })).toBeFocused()
}
