import type { Page } from '@playwright/test'

export const app = 'http://127.0.0.1:4175/e2e/auth/?code=confirmation'

// Années déjà enregistrées, posées une seule fois dans la base fictive.
export async function semer(page: Page, years: object[], owner = 'enseignant-fictif') {
  await page.addInitScript(initial => {
    if (localStorage.getItem('base') === null) localStorage.setItem('base', initial)
  }, JSON.stringify(years.map((data, i) => (
    { id: 'cle-' + (i + 1), owner, number: (data as { id: number }).id, version: 1, format: 1, data }
  ))))
}
export const disque = (page: Page) => page.evaluate(
  () => JSON.parse(localStorage.getItem('base') ?? '[]').map((row: { data: unknown }) => row.data))
export const couper = (page: Page, nom: 'refus' | 'panne', coupe = true) => page.evaluate(
  ([cle, valeur]) => valeur ? sessionStorage.setItem(cle, '1') : sessionStorage.removeItem(cle),
  [nom, coupe ? '1' : ''] as const)

export async function rubriques(page: Page) {
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name: 'Année et classes' }).click()
}
export async function rouvrir(page: Page) {
  await page.goto(app)
  await rubriques(page)
}

export const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const titre = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
export const nom = (page: Page) => page.getByRole('textbox', { name: 'Nom de la classe' })
export async function creer(page: Page, classe: string) {
  await bouton(page, 'Créer une année').click()
  await page.getByLabel('Académie').selectOption({ label: 'Lyon' })
  await page.getByLabel(/^Rentrée des élèves/).fill('2026-09-01')
  await page.getByLabel(/^Dernier jour de classe/).fill('2027-07-02')
  await bouton(page, 'Continuer vers les jours non travaillés').click()
  await bouton(page, 'Continuer vers les classes').click()
  await nom(page).fill(classe)
  await page.keyboard.press('Enter')
}
