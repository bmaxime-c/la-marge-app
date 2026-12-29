import { read, type Year } from './model'

type Permission = { requestPermission?: (options: { mode: string }) => Promise<string> }
type Reopened = { years: Year[]; problem?: undefined } | { years?: undefined; problem: string }

// À appeler depuis un clic, condition posée par le navigateur pour demander l’accès.
export async function reopen(folder: FileSystemDirectoryHandle, owner: string): Promise<Reopened> {
  try {
    const answer = await (folder as Permission).requestPermission?.({ mode: 'readwrite' })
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
