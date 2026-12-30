import { Button } from '@mantine/core'
import { Icon } from './Icon'

// Fin d’un formulaire : la validation domine l’annulation.
export function FormActions({ submit, onCancel }: { submit: string; onCancel: () => void }) {
  return (
    <div className="actions">
      <Button type="submit" leftSection={<Icon name="check" />}>
        {submit}
      </Button>
      <Button type="button" variant="subtle" onClick={onCancel}>
        Annuler
      </Button>
    </div>
  )
}
