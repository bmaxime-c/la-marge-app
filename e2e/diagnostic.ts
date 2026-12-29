import type { AxeResults } from 'axe-core'

export const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

// Seuls les sélecteurs fixes de la page fictive peuvent figurer dans le résumé public.
const publics = new Set(['#destination', '#erreur', '#confirmer', '#ouvrir', 'html', 'body', 'h1', 'dialog'])

export function diagnostics(resultat: Pick<AxeResults, 'violations' | 'incomplete'>): string[] {
  return (['violations', 'incomplete'] as const).flatMap(type =>
    resultat[type].flatMap(regle => {
      const statut = type === 'violations' ? 'Violation' : 'À vérifier'
      const criteres = regle.tags.filter(tag => /^wcag\d+$/.test(tag)).join(', ')
      return regle.nodes.map((noeud, index) => {
        const cible = noeud.target.join(' ')
        const repere = publics.has(cible) ? cible : 'élément ' + (index + 1)
        return [statut, regle.id, criteres, repere].join(' · ')
      })
    })
  )
}

export function manquants(scans: Set<string>): string[] {
  const etats = ['Accueil', 'Dialogue ouvert · destination vide', 'Erreur de destination', 'Dialogue fermé', 'Aperçu du report']
  return ['chrome', 'msedge'].flatMap(navigateur =>
    ['light', 'dark'].flatMap(theme =>
      etats.map(etat => [navigateur, theme, etat].join('/'))
    )
  ).filter(scan => !scans.has(scan))
}
