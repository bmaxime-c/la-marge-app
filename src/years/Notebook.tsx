import { Button } from '@mantine/core'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { YearStore } from './store'
import type { Year } from './model'
import { Years, type YearStatus } from './Years'

type Problem = 'unreachable' | 'invalid'

export function LoadProblem({ problem, retry }: { problem: Problem; retry: () => void }) {
  return (
    <>
      <p role="alert">
        {problem === 'invalid'
          ? 'Une de tes années est illisible. Rien n’a été modifié. Réessaie ou signale le problème.'
          : 'Chargement impossible. Vérifie ta connexion Internet, puis réessaie.'}
      </p>
      <Button onClick={retry}>Réessayer</Button>
    </>
  )
}

// Les années ne s’affichent qu’une fois lues : un échec ne ressemble jamais à un compte vide.
export function Notebook({ store, status }: { store: YearStore; status: RefObject<YearStatus | null> }) {
  const [loaded, set] = useState<{ years?: Year[]; problem?: Problem }>({})
  const retried = useRef(false)
  const load = useCallback(async () => {
    set({})
    try {
      set({ years: await store.load() })
    } catch (error) {
      set({ problem: (error as Error).name === 'InvalidData' ? 'invalid' : 'unreachable' })
    }
  }, [store])
  useEffect(() => {
    void load()
  }, [load])
  // Le bouton activé disparaît. Ramener le focus au titre de l’écran.
  useEffect(() => {
    if (!retried.current || !(loaded.years || loaded.problem)) return
    retried.current = false
    document.getElementById(window.location.hash === '#semaine-type' ? 'grid-heading' : 'settings-heading')?.focus()
  }, [loaded])

  if (loaded.years) return <Years ref={status} store={store} initial={loaded.years} />
  if (loaded.problem)
    return (
      <LoadProblem
        problem={loaded.problem}
        retry={() => {
          retried.current = true
          void load()
        }}
      />
    )
  return <p role="status">Chargement de tes années…</p>
}
