// L’ancienne version gardait dans le navigateur l’accès au dossier du cahier. Les fichiers restent intacts.
export function forgetFolder() {
  if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase('la-marge')
}
