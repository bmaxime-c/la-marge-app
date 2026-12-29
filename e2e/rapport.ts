import { manquants } from './diagnostic'
import { appendFileSync } from 'node:fs'
import type { Reporter, TestCase, TestResult, TestStep } from '@playwright/test/reporter'

// Les titres des scénarios et des étapes sont fixes, sans contenu de page.
export default class Rapport implements Reporter {
  private scans = new Set<string>()
  private echecs = new Set<TestCase>()

  private noter(message: string) {
    console.log(message)
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- ' + message + '\n')
    }
  }

  onStepEnd(test: TestCase, _: TestResult, step: TestStep) {
    if (step.category !== 'test.step') return
    if (step.title.startsWith('Diagnostic · ')) this.noter(step.title + ' · ' + test.titlePath().filter(Boolean).join(' / '))
    if (step.title.startsWith('axe · ') && !step.error) {
      const theme = test.titlePath().find(t => t === 'light' || t === 'dark')
      const scan = [test.parent.project()?.name, theme, step.title.slice('axe · '.length)].join('/')
      this.scans.add(scan)
      this.noter('axe · ' + scan + ' — réussi')
    }
    if (step.error) {
      this.noter('Échec à l’étape « ' + step.title + ' »')
    }
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.noter(test.titlePath().filter(Boolean).join(' / ') + ' — ' + result.status)
    if (result.status !== 'passed') this.echecs.add(test)
  }

  onError() {
    this.noter('Erreur du lanceur. Vérifier les navigateurs et le serveur de test.')
  }

  async onEnd() {
    const absents = manquants(this.scans)
    for (const scan of absents) this.noter('Analyse absente ou non réussie · ' + scan)
    if (this.echecs.size || absents.length) return { status: 'failed' as const }
  }
}
