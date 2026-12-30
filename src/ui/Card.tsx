import type { ComponentProps, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

// Couleur de la vignette. Le symbole porte toujours le sens.
export type Tone = 'holiday' | 'public'

export const Tile = ({ icon, tone }: { icon: IconName; tone?: Tone }) => (
  <span className="tile" data-tone={tone} aria-hidden="true">
    <Icon name={icon} />
  </span>
)

// Un élément d’une liste : vignette, titre, détails, puis ses actions en enfants.
export function Card({ icon, tone, title, details = [], active, children, ...props }: Omit<ComponentProps<'div'>, 'title'> & {
  icon: IconName
  tone?: Tone
  title: ReactNode
  details?: ReactNode[]
  active?: boolean
}) {
  return (
    <div {...props} className="card" data-active={active || undefined}>
      <Tile icon={icon} tone={tone} />
      <div className="card-text">
        <strong>{title}</strong>
        {details.map((detail, i) => detail && <span key={i}>{detail}</span>)}
      </div>
      {children}
    </div>
  )
}
