import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

// Conseil court à côté de l’action concernée. `role="status"` annonce un résultat, `good` le montre réussi.
export function Note({ icon = 'bulb', good, role, children }: {
  icon?: IconName
  good?: boolean
  role?: 'status'
  children: ReactNode
}) {
  return (
    <div className={good ? 'note good' : 'note'} role={role}>
      <Icon name={icon} />
      <span>{children}</span>
    </div>
  )
}
