import { useCallback, useEffect, useState } from 'react'
import type { Year } from '../years/model'
import { SaveConflict } from '../years/store'
import type { Settings } from './model'
import type { Saved, SubjectStore } from './store'

// Lecture et enregistrement des matières. Une écriture refusée reste en attente jusqu’à sa reprise.
export function useSubjects(store?: SubjectStore, years?: () => Promise<Year[]>, initial?: Saved) {
  const [saved, keep] = useState(initial)
  // Années lues pour savoir si une matière est utilisée. Relues avant tout retrait.
  const [placed, place] = useState<Year[]>([])
  const [problem, report] = useState<'unreachable' | 'invalid'>()
  const [pending, lock] = useState(false)
  const [failed, hold] = useState<{ data: Settings; done: () => void }>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')

  const load = useCallback(async () => {
    if (!store) return
    report(undefined)
    try {
      const [loaded, list] = await Promise.all([store.load(), years?.().catch(() => []) ?? []])
      place(list)
      keep(loaded)
    } catch (error) {
      report((error as Error).name === 'InvalidData' ? 'invalid' : 'unreachable')
    }
  }, [store, years])
  useEffect(() => {
    if (!initial) void load()
  }, [load, initial])

  async function write(data: Settings, done: () => void) {
    if (!store || !saved || pending) return
    lock(true)
    tell('Enregistrement en cours…')
    try {
      keep(await store.save({ data, version: saved.version }))
      hold(undefined)
      tell('Enregistré')
      done()
    } catch (error) {
      hold({ data, done })
      if (error instanceof SaveConflict) {
        setConflict(true)
        tell('Tes matières ont changé ailleurs. Rien n’a été écrasé. Ta saisie reste affichée dans cet onglet.')
      } else {
        tell('Échec de l’enregistrement. Ta saisie est conservée dans cet onglet. Vérifie ta connexion Internet, puis réessaie.')
      }
    } finally {
      lock(false)
    }
  }
  // Vrai si la version enregistrée a remplacé la saisie.
  async function reload() {
    if (!store || pending) return false
    if (!confirm('Abandonner les modifications non enregistrées et recharger la version enregistrée ?')) return false
    lock(true)
    try {
      keep(await store.load())
      hold(undefined)
      setConflict(false)
      tell('Version enregistrée affichée.')
      return true
    } catch {
      tell('Rechargement impossible. Ta saisie reste dans cet onglet.')
      return false
    } finally {
      lock(false)
    }
  }
  return {
    saved, placed, place, problem, pending, lock, conflict, status, tell, load, write, reload,
    failed: Boolean(failed),
    retry: () => failed && write(failed.data, failed.done),
  }
}
export type SubjectBook = ReturnType<typeof useSubjects>
