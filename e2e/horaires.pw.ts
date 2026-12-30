import { expect, test, type Page } from '@playwright/test'
import { analyser } from './axe'

const app = 'http://127.0.0.1:4175/e2e/auth/?code=confirmation'
const complet = {
  start: '08:30', end: '16:30',
  recesses: [{ start: '10:00', end: '10:15' }, { start: '15:00', end: '15:15' }],
  lunch: { start: '11:30', end: '13:30' },
}
const matin = { start: '08:30', end: '11:45', recesses: [{ start: '10:00', end: '10:15' }] }
const quatre = ['monday', 'tuesday', 'thursday', 'friday']
const cinq = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
const semaine = { days: quatre, week: complet }
const cpB = { id: 2, name: 'CP B', archived: false, grid: ['calcul'] }
const cpA = (change = {}) => ({ id: 1, name: 'CP A', archived: false, grid: ['lecture'], ...change })
const annee = (classe: object = cpA(), change = {}) => ({
  id: 1, name: '2026-2027', academy: 'Lyon', start: '2026-09-01', end: '2027-07-02', archived: false,
  periods: [{ start: '2026-09-01', end: '2026-10-16' }], classes: [classe, cpB], activeClass: 1, ...change,
})

// Dossier fictif conservé au rechargement. Le stockage de session remplace le disque.
async function ouvrir(page: Page, year: object) {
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
  }, JSON.stringify({ version: 1, owner: 'enseignant-fictif', years: [year] }))
  await rouvrir(page)
}
async function rouvrir(page: Page) {
  await page.goto(app)
  await bouton(page, 'Choisir mon dossier').click()
  if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name: 'Année et classes' }).click()
}
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
// Les horaires s’ouvrent depuis la carte de la classe.
const regler = (page: Page, classe = 'CP A') => bouton(page, 'Régler les horaires de ' + classe).click()
const titre = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const champ = (page: Page, name: string) => page.getByLabel(name)
const disque = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('disque')!).years[0])
const etroit = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 400, height: 900 })
}
const case_ = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
const enregistre = (page: Page) => expect(page.getByText('Enregistré', { exact: true })).toBeVisible()

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('Horaires · ' + colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 400, height: 900 } })
    test('de la semaine commune à 25 h avec un mercredi qui finit à midi', async ({ page }) => {
      await ouvrir(page, annee())
      await expect(page.getByText('Horaires à renseigner')).toHaveCount(2)
      await analyser(page, 'Classes avec horaires')
      await bouton(page, 'Régler les horaires de CP A').press('Enter')
      await expect(titre(page, 'Horaires · CP A')).toBeFocused()
      for (const name of ['Lundi', 'Mardi', 'Jeudi', 'Vendredi']) await expect(case_(page, name)).toBeChecked()
      for (const name of ['Mercredi', 'Samedi']) await expect(case_(page, name)).not.toBeChecked()
      await analyser(page, 'Semaine vide')
      await bouton(page, 'Renseigner les horaires de la semaine').press('Enter')
      await expect(champ(page, 'Début de la journée')).toBeFocused()
      await analyser(page, 'Saisie vide')
      await champ(page, 'Début de la journée').fill('08:30')
      await champ(page, 'Fin de la journée').fill('16:30')
      await bouton(page, 'Ajouter une récréation').press('Enter')
      await expect(champ(page, 'Début de la récréation 1')).toBeFocused()
      // La seconde récréation est saisie en premier. Elle est rangée à l’enregistrement.
      await champ(page, 'Début de la récréation 1').fill('15:00')
      await champ(page, 'Fin de la récréation 1').fill('15:15')
      await bouton(page, 'Ajouter une récréation').click()
      await champ(page, 'Début de la récréation 2').fill('10:00')
      await champ(page, 'Fin de la récréation 2').fill('10:15')
      await page.getByRole('checkbox', { name: 'Pause méridienne' }).press('Space')
      await champ(page, 'Début de la pause méridienne').fill('11:30')
      await champ(page, 'Fin de la pause méridienne').fill('13:30')
      await expect(page.getByText('5 h 30 disponibles hors pauses')).toBeVisible()
      await analyser(page, 'Saisie complète')
      await etroit(page)
      await bouton(page, 'Enregistrer les horaires de la semaine').press('Enter')
      await enregistre(page)
      await expect(bouton(page, 'Modifier les horaires de la semaine')).toBeFocused()
      await expect(page.getByText('22 h par semaine')).toBeVisible()

      await case_(page, 'Mercredi').press('Space')
      await expect(page.getByText('27 h 30 par semaine')).toBeVisible()
      await expect(case_(page, 'Mercredi')).toBeFocused()
      await bouton(page, 'Personnaliser les horaires du mercredi').press('Enter')
      await expect(champ(page, 'Fin de la journée')).toHaveValue('16:30')
      await champ(page, 'Fin de la journée').fill('11:45')
      await page.getByRole('checkbox', { name: 'Pause méridienne' }).uncheck()
      await bouton(page, 'Retirer la récréation 2').click()
      await expect(page.getByText('3 h disponibles hors pauses')).toBeVisible()
      await bouton(page, 'Enregistrer les horaires du mercredi').click()
      await expect(page.getByText('25 h par semaine')).toBeVisible()
      await expect(bouton(page, 'Modifier les horaires du mercredi')).toBeFocused()
      await expect(page.getByText(/ dans l’année/)).toBeVisible()
      await analyser(page, 'Semaine personnalisée')
      await etroit(page)
      for (const name of ['Modifier les horaires de la semaine', 'Personnaliser les horaires du lundi', 'Reprendre les horaires de la semaine le mercredi', 'Retour aux classes'])
        expect((await bouton(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
      expect(await disque(page)).toEqual(annee(cpA({ hours: { days: cinq, week: complet, custom: { wednesday: matin } } })))

      await bouton(page, 'Retour aux classes').press('Enter')
      await expect(titre(page, 'Classes · 2026-2027')).toBeFocused()
      await rouvrir(page)
      await expect(page.getByText('25 h par semaine')).toBeVisible()
      await regler(page, 'CP B')
      await expect(titre(page, 'Horaires · CP B')).toBeVisible()
      await expect(bouton(page, 'Renseigner les horaires de la semaine')).toBeVisible()
      await expect(page.getByText(/Classe active · CP A/)).toBeVisible()
    })

    test('refuser un chevauchement puis admettre deux pauses consécutives', async ({ page }) => {
      await ouvrir(page, annee(cpA({ hours: semaine })))
      await regler(page)
      await bouton(page, 'Modifier les horaires de la semaine').click()
      await champ(page, 'Fin de la récréation 1').fill('11:35')
      await bouton(page, 'Enregistrer les horaires de la semaine').click()
      await expect(page.getByRole('alert')).toHaveText(
        'Semaine · la récréation de 10 h à 11 h 35 chevauche la pause méridienne de 11 h 30 à 13 h 30.',
      )
      await expect(champ(page, 'Début de la récréation 1')).toBeFocused()
      await expect(champ(page, 'Début de la récréation 1')).toHaveAttribute('aria-invalid', 'true')
      await analyser(page, 'Chevauchement refusé')
      expect(await disque(page)).toEqual(annee(cpA({ hours: semaine })))
      await champ(page, 'Fin de la récréation 1').fill('11:30')
      await bouton(page, 'Retirer la récréation 2').click()
      await expect(bouton(page, 'Ajouter une récréation')).toBeFocused()
      await bouton(page, 'Enregistrer les horaires de la semaine').click()
      await enregistre(page)
      const modifiee = { ...complet, recesses: [{ start: '10:00', end: '11:30' }] }
      expect(await disque(page)).toEqual(annee(cpA({ hours: { ...semaine, week: modifiee } })))
    })
  })
}

test('rouvrir un dossier dont les horaires étaient saisis jour par jour', async ({ page }) => {
  const hours = { monday: complet, tuesday: complet, wednesday: matin, thursday: complet, friday: complet }
  await ouvrir(page, annee(cpA({ hours }), { wednesday: true }))
  await expect(page.getByText('25 h par semaine')).toBeVisible()
  await regler(page)
  await expect(case_(page, 'Mercredi')).toBeChecked()
  await expect(page.getByText('Personnalisé', { exact: true })).toHaveCount(1)
  // Ouvrir ne réécrit rien. Le premier enregistrement écrit le format actuel, sans conflit.
  expect(await disque(page)).toEqual(annee(cpA({ hours }), { wednesday: true }))
  await case_(page, 'Samedi').click()
  await enregistre(page)
  expect(await disque(page)).toEqual(annee(cpA({
    hours: { days: [...cinq, 'saturday'], week: complet, custom: { wednesday: matin } },
  })))
})

test('garder un jour personnalisé quand la semaine change, puis reprendre la semaine', async ({ page }) => {
  const custom = { wednesday: matin }
  const avant = annee(cpA({ hours: { days: cinq, week: complet, custom } }))
  await ouvrir(page, avant)
  await regler(page)
  await bouton(page, 'Modifier les horaires de la semaine').click()
  await expect(page.getByText('Le mercredi garde ses horaires personnalisés.')).toBeVisible()
  await champ(page, 'Fin de la journée').fill('16:00')
  await bouton(page, 'Enregistrer les horaires de la semaine').click()
  const week = { ...complet, end: '16:00' }
  await expect(page.getByText('23 h par semaine')).toBeVisible()
  // Décocher puis recocher conserve les horaires du mercredi.
  await case_(page, 'Mercredi').click()
  await expect(page.getByText('20 h par semaine')).toBeVisible()
  await case_(page, 'Mercredi').click()
  await expect(page.getByText('23 h par semaine')).toBeVisible()
  let question = ''
  page.once('dialog', dialog => { question = dialog.message(); return dialog.dismiss() })
  await bouton(page, 'Reprendre les horaires de la semaine le mercredi').click()
  expect(question.replaceAll('\u00a0', ' ')).toBe(
    'Remplacer les horaires du mercredi, de 8 h 30 à 11 h 45, par ceux de la semaine, de 8 h 30 à 16 h ?',
  )
  expect(await disque(page)).toEqual(annee(cpA({ hours: { days: cinq, week, custom } })))
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Reprendre les horaires de la semaine le mercredi').click()
  await expect(page.getByText('25 h par semaine')).toBeVisible()
  await expect(bouton(page, 'Personnaliser les horaires du mercredi')).toBeFocused()
  expect(await disque(page)).toEqual(annee(cpA({ hours: { days: cinq, week } })))
})

test('refuser une semaine sans aucun jour', async ({ page }) => {
  const seul = annee(cpA({ hours: { days: ['monday'], week: complet } }))
  await ouvrir(page, seul)
  await regler(page)
  await case_(page, 'Lundi').click()
  await expect(page.getByRole('alert')).toHaveText('Garde au moins un jour travaillé.')
  await expect(case_(page, 'Lundi')).toBeChecked()
  await analyser(page, 'Dernier jour refusé')
  expect(await disque(page)).toEqual(seul)
})

test('déduire de l’année les vacances, les jours fériés et les jours décochés', async ({ page }) => {
  await ouvrir(page, annee(cpA({ hours: { days: cinq, week: complet, custom: { wednesday: matin } } }), {
    start: '2026-10-05', end: '2026-11-13', holidays: [{ name: 'Toussaint', start: '2026-10-17', end: '2026-11-01' }],
  }))
  await regler(page)
  await expect(page.getByText('97 h dans l’année')).toBeVisible()
  await expect(page.getByText('sur 19 jours')).toBeVisible()
})

test('supprimer après confirmation une classe qui n’a que des horaires', async ({ page }) => {
  const seule = { ...cpA({ hours: semaine }), grid: [] }
  await ouvrir(page, annee(seule))
  const messages: string[] = []
  page.once('dialog', dialog => { messages.push(dialog.message()); return dialog.dismiss() })
  await bouton(page, 'Supprimer CP A').click()
  expect(messages[0]).toBe('Supprimer définitivement la classe « CP A » de 2026-2027 et ses horaires ?')
  expect(await disque(page)).toEqual(annee(seule))
  page.once('dialog', dialog => dialog.accept())
  await bouton(page, 'Supprimer CP A').click()
  await enregistre(page)
  expect((await disque(page)).classes).toEqual([cpB])
  await expect(bouton(page, 'Archiver CP B')).toBeVisible()
})

test('avancer la récréation à 9 h 50 après un refus d’écriture sans changer le reste', async ({ page }) => {
  await ouvrir(page, annee(cpA({ hours: semaine })))
  await page.evaluate(() => sessionStorage.setItem('refus', '1'))
  await regler(page)
  await bouton(page, 'Modifier les horaires de la semaine').click()
  await champ(page, 'Début de la récréation 1').fill('09:50')
  await champ(page, 'Fin de la récréation 1').fill('10:05')
  await bouton(page, 'Enregistrer les horaires de la semaine').click()
  await expect(page.getByText(/Échec de l’enregistrement/)).toBeVisible()
  await expect(page.getByText('Enregistré', { exact: true })).toHaveCount(0)
  await expect(champ(page, 'Début de la récréation 1')).toHaveValue('09:50')
  expect(await disque(page)).toEqual(annee(cpA({ hours: semaine })))
  await page.evaluate(() => sessionStorage.removeItem('refus'))
  await bouton(page, 'Réessayer l’enregistrement').click()
  await enregistre(page)
  await expect(page.getByText('Récréations de 9 h 50 à 10 h 05 et de 15 h à 15 h 15')).toBeVisible()
  const modifiee = { ...complet, recesses: [{ start: '09:50', end: '10:05' }, complet.recesses[1]] }
  expect(await disque(page)).toEqual(annee(cpA({ hours: { ...semaine, week: modifiee } })))
})

test('garder la saisie en changeant d’écran et prévenir avant de l’abandonner', async ({ page }) => {
  await ouvrir(page, annee())
  await regler(page)
  await bouton(page, 'Renseigner les horaires de la semaine').click()
  await champ(page, 'Début de la journée').fill('08:30')
  await page.getByRole('link', { name: 'Mon compte' }).click()
  await page.getByRole('link', { name: 'Année et classes' }).click()
  await expect(champ(page, 'Début de la journée')).toHaveValue('08:30')
  await expect(page.getByRole('navigation', { name: 'Rubriques de l’année' }).getByRole('button', { name: 'Jours non travaillés' })).toBeDisabled()
  await page.getByRole('link', { name: 'Mon compte' }).click()
  let message = ''
  page.once('dialog', dialog => { message = dialog.message(); return dialog.dismiss() })
  await bouton(page, 'Se déconnecter').click()
  expect(message).toContain('non enregistrées')
})
