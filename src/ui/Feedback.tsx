import { Button } from '@mantine/core'

export function LoadProblem({ message, retry }: { message: string; retry: () => void }) {
  return (
    <>
      <p role="alert">{message}</p>
      <Button onClick={retry}>Réessayer</Button>
    </>
  )
}

export function ConflictActions({ busy, reload }: { busy: boolean; reload: () => void }) {
  return (
    <div className="auth-form">
      <p>Recharge pour voir la version enregistrée, puis refais ta modification.</p>
      <Button disabled={busy} onClick={reload}>
        Abandonner mes modifications et recharger
      </Button>
    </div>
  )
}

// Sous une saisie : l’état de l’enregistrement, puis la reprise après un échec ou un conflit.
export function SaveFeedback({ status, pending, failed, conflict, retry, reload }: {
  status: string
  pending: boolean
  failed?: boolean
  conflict?: boolean
  retry: () => void
  reload: () => void
}) {
  return (
    <>
      <p role="status">{status}</p>
      {conflict ? <ConflictActions busy={pending} reload={reload} /> : failed && (
        <Button disabled={pending} onClick={retry}>
          Réessayer l’enregistrement
        </Button>
      )}
    </>
  )
}
