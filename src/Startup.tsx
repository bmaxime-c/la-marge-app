import { Button } from '@mantine/core'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

export type Check = 'ready' | 'outdated' | 'offline'
export type Rpc = (name: 'schema_ready', args: { migration: string }) =>
  PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>

// L’application démarre si la base possède la dernière migration connue, même si elle en a d’autres.
export async function checkSchema(rpc: Rpc, migration: string): Promise<Check> {
  try {
    const { data, error } = await rpc('schema_ready', { migration })
    // PGRST202 : la base ne possède pas encore la fonction de contrôle.
    if (error) return error.code === 'PGRST202' ? 'outdated' : 'offline'
    return data === true ? 'ready' : 'outdated'
  } catch {
    return 'offline'
  }
}

export function Blocked({ check, preview, busy, retry }: {
  check: Exclude<Check, 'ready'>
  preview: boolean
  busy: boolean
  retry: () => void
}) {
  return (
    <section className="auth-panel" aria-labelledby="startup-heading" aria-busy={busy}>
      <h2 id="startup-heading">La Marge n’est pas encore disponible</h2>
      <p role="alert">
        {check === 'offline'
          ? 'Impossible de joindre La Marge. Vérifie ta connexion Internet, puis réessaie.'
          : preview
            ? 'La base de test n’est pas à jour pour cette version, peut-être à cause d’une autre PR. ' +
              'Attends son installation, puis réessaie.'
            : 'Mise à jour en cours. Réessaie dans quelques minutes.'}
      </p>
      <Button disabled={busy} onClick={retry}>Réessayer</Button>
    </section>
  )
}

// Ni connexion ni espace de travail tant que la base n’est pas prête.
export function Startup({ check, children }: { check?: () => Promise<Check>; children: ReactNode }) {
  const [state, set] = useState<Check | undefined>(check ? undefined : 'ready')
  const [busy, lock] = useState(false)
  const run = useCallback(async () => {
    if (!check) return
    lock(true)
    set(await check())
    lock(false)
  }, [check])
  useEffect(() => {
    void run()
  }, [run])
  if (state === 'ready') return children
  if (!state) return <p role="status">Ouverture de La Marge…</p>
  return <Blocked check={state} preview={import.meta.env.LM_PREVIEW === 'true'} busy={busy} retry={run} />
}
