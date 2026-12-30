import '@mantine/core/styles/VisuallyHidden.css'
import { VisuallyHidden } from '@mantine/core'
import type { ReactNode } from 'react'

// Les actions d’une ligne de tableau ont leur propre colonne, la dernière. Elles ne passent ainsi jamais à la ligne.
export const ActionsHeader = () => (
  <th scope="col" className="row-actions"><VisuallyHidden>Actions</VisuallyHidden></th>
)
// Sans enfant, garde la colonne sur une ligne sans action, comme un total.
export const ActionsCell = ({ children }: { children?: ReactNode }) => <td className="row-actions">{children}</td>
