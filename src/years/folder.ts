import { read, type Year } from './model'

type Permission = {
  queryPermission?: (options: { mode: string }) => Promise<string>
  requestPermission?: (options: { mode: string }) => Promise<string>
}
type Reopened = { years: Year[]; problem?: undefined } | { years?: undefined; problem: string }

// Un dossier déplacé, une clé retirée ou un accès révoqué interdisent d’en lire la liste.
export async function reachable(folder: FileSystemDirectoryHandle) {
  try {
    await folder.keys().next()
    return true
  } catch {
    return false
  }
}

// Le navigateur n’accepte de demander l’accès qu’après une action récente de l’enseignant.
export async function reopen(folder: FileSystemDirectoryHandle, owner: string, clicked = true): Promise<Reopened> {
  try {
    const access = folder as Permission
    let answer = await access.queryPermission?.({ mode: 'readwrite' })
    if (answer !== 'granted') {
      if (!clicked && !navigator.userActivation?.isActive)
        return { problem: 'Le navigateur demande ton accord. Clique sur « Rouvrir ' + folder.name + ' ».' }
      answer = await access.requestPermission?.({ mode: 'readwrite' })
    }
    if (answer !== 'granted')
      return { problem: 'Accès refusé par le navigateur. Réessaie et autorise l’accès au dossier.' }
    // Sans ce contrôle, un dossier absent ressemblerait à un cahier vide.
    await folder.keys().next()
    return { years: await read(folder, owner) }
  } catch (error) {
    return {
      problem:
        error instanceof DOMException && error.name === 'NotFoundError'
          ? 'Dossier introuvable. Si tu utilises une clé USB, vérifie qu’elle est branchée, puis réessaie.'
          : 'Dossier non ouvert. Le fichier est illisible, protégé ou lié à un autre compte.',
    }
  }
}

// IndexedDB conserve l’accès au dossier, ce que localStorage ne permet pas. Une entrée par compte.
const store = 'dossiers'
async function access<T>(mode: IDBTransactionMode, action: (folders: IDBObjectStore) => IDBRequest<T>) {
  const base = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('la-marge', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(store)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = base.transaction(store, mode)
      const request = action(transaction.objectStore(store))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    base.close()
  }
}
export const recall = (owner: string) =>
  access<FileSystemDirectoryHandle | undefined>('readonly', (folders) => folders.get(owner))
export const remember = (owner: string, folder: FileSystemDirectoryHandle) =>
  access('readwrite', (folders) => folders.put(folder, owner))
export const forget = (owner: string) => access('readwrite', (folders) => folders.delete(owner))
