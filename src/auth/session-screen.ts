export function afterSignIn(previous: string): 'reset' | 'account' {
  return previous === 'reset' ? 'reset' : 'account'
}

export function allowLogout(unsaved: boolean, ask: (message: string) => boolean) {
  return !unsaved || ask(
    'Abandonner les modifications non enregistrées de tes années ou de tes matières et te déconnecter ? ' +
    'Annule pour conserver ta saisie et terminer l’enregistrement.',
  )
}
