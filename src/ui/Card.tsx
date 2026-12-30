import type { ComponentProps, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

// Couleur de la vignette. Le symbole porte toujours le sens.
export type Tone = 'holiday' | 'public'

// `color` est une teinte de la palette des matières. Elle accompagne toujours un texte.
export const Tile = ({ icon, tone, color }: { icon: IconName; tone?: Tone; color?: string }) => (
  <span className="tile" data-tone={tone} aria-hidden="true" data-color={color}>
    <Icon name={icon} />
  </span>
)
// Texte court sur la teinte de son élément, comme une abréviation.
export const Badge = ({ color, children }: { color: string; children: ReactNode }) => (
  <span className="badge" data-color={color}>{children}</span>
)

// Un élément d’une liste : vignette, titre, détails, puis ses actions en enfants.
export function Card({ icon, tone, color, title, details = [], active, children, ...props }: Omit<ComponentProps<'div'>, 'title'> & {
  icon: IconName
  tone?: Tone
  color?: string
  title: ReactNode
  details?: ReactNode[]
  active?: boolean
}) {
  return (
    <div {...props} className="card" data-active={active || undefined}>
      <Tile icon={icon} tone={tone} color={color} />
      <div className="card-text">
        <strong>{title}</strong>
        {details.map((detail, i) => detail && <span key={i}>{detail}</span>)}
      </div>
      {children}
    </div>
  )
}
