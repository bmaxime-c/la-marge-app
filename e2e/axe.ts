import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { diagnostics, tags } from './diagnostic'

export async function analyser(page: Page, etat: string) {
  await test.step('axe · ' + etat, async () => {
    await page.evaluate(async () => { await document.fonts.ready })
    const resultat = await new AxeBuilder({ page })
      .options({ rules: { 'target-size': { enabled: true } } })
      .withTags(tags)
      .analyze()
    const ecarts = diagnostics(resultat)
    for (const ecart of ecarts) {
      await test.step('Diagnostic · ' + etat + ' · ' + ecart, async () => {})
    }
    expect(ecarts).toEqual([])
  })
}
