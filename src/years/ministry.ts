import type { EventRow } from './model'

export const schoolYear = (year: number) => year + '-' + (year + 1)

// Seules l’académie et les années scolaires partent dans la requête.
export async function ministry(academy: string, year: number): Promise<EventRow[]> {
  const query = new URLSearchParams({
    where:
      "location='" + academy + "' AND annee_scolaire in ('" + schoolYear(year - 1) + "','" + schoolYear(year) + "')",
    timezone: 'Europe/Paris',
    limit: '100',
  })
  const response = await fetch(
    'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?' + query,
    { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) },
  )
  if (!response.ok) throw Error('Calendrier indisponible')
  return (await response.json()).results
}
