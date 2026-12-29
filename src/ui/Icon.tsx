import '@mantine/core/styles/VisuallyHidden.css'
import { VisuallyHidden } from '@mantine/core'
import { useWindowEvent } from '@mantine/hooks'
import { useReducer, type ComponentProps } from 'react'
import { updateHelp } from './help'

// Tracés sur une grille de 24, à la couleur du texte.
const icons = {
  day: 'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H11',
  clock: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M12 7V12L15.5 14',
  copy: 'M8 8H21V21H8ZM16 8V3H3V16H8',
  week: 'M3 4H21V20H3ZM3 9H21M9 9V20M15 9V20',
  progress: 'M3 20H21M5 16V13M12 16V8M19 16V3',
  guide: 'M3 4Q8 2 12 5Q17 2 21 4V20Q16 18 12 21Q8 18 3 20ZM12 5V21',
  settings: 'M3 6H8M12 6H21M3 17H13M17 17H21M8 3H12V9H8ZM13 14H17V20H13Z',
  subject: 'M4 3H19V21H4ZM8 3V21M11 8H16',
  grid: 'M3 3H21V21H3ZM3 9H21M3 15H21M10 3V21',
  account: 'M3 21V19Q3 13 12 13T21 19V21M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7',
  menu: 'M3 6H21M3 12H21M3 18H21',
  pin: 'M12 21C7 15 5 12 5 9A7 7 0 0 1 19 9C19 12 17 15 12 21ZM12 7A2.5 2.5 0 1 0 12 12A2.5 2.5 0 1 0 12 7',
  people: 'M9 4A3.5 3.5 0 1 0 9 11A3.5 3.5 0 1 0 9 4M2 20V18Q2 14 9 14T16 18V20M16 4.5A3.5 3.5 0 0 1 16 10.5M18 14.3Q22 15 22 18V20',
  flag: 'M5 21V4H18L15 8.5L18 13H5',
  bulb: 'M8.5 15C6 13 5.5 11 5.5 9A6.5 6.5 0 0 1 18.5 9C18.5 11 18 13 15.5 15V18H8.5ZM10 21H14',
  pencil: 'M4 20L5 15L16 4L20 8L9 19ZM13.5 6.5L17.5 10.5',
  trash: 'M4 7H20M9 7V4H15V7M6 7L7 21H17L18 7M10 11V17M14 11V17',
  archive: 'M3 4H21V9H3ZM5 9V20H19V9M10 13H14',
  plus: 'M12 5V19M5 12H19',
  check: 'M4 12L10 18L20 6',
  close: 'M6 6L18 18M18 6L6 18',
  undo: 'M4 9H14A5 5 0 0 1 14 19H9M8 5L4 9L8 13',
  refresh: 'M20 5V10H15M4 19V14H9M19 10A8 8 0 0 0 5 8M5 14A8 8 0 0 0 19 16',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  leaf: 'M5 19C5 9 11 4 20 4C20 13 15 19 5 19ZM3 21L13 11',
  tree: 'M12 3L18 11H15L20 18H4L9 11H6ZM12 18V22',
  snow: 'M12 2V22M3.3 7L20.7 17M20.7 7L3.3 17M9 3L12 6L15 3M9 21L12 18L15 21',
  tulip: 'M12 13C7 13 6 9 6 4L9 7L12 3L15 7L18 4C18 9 17 13 12 13ZM12 13V21M12 20C9 20 7 19 6 16M12 20C15 20 17 19 18 16',
  sun: 'M12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.4 6.4M17.6 17.6L19 19M19 5L17.6 6.4M6.4 17.6L5 19',
  star: 'M12 3L14.8 9L21 9.7L16.4 14L17.7 20.5L12 17.2L6.3 20.5L7.6 14L3 9.7L9.2 9Z',
  calculator: 'M5 3H19V21H5ZM8 6H16V9H8ZM8 13H8.5M12 13H12.5M15.5 13H16M8 17H8.5M12 17H12.5M15.5 17H16',
  speech: 'M3 4H21V16H12L7 21V16H3ZM8 10H16',
  ball: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M3 12H21M12 3V21M5.6 5.6Q11 12 5.6 18.4M18.4 5.6Q13 12 18.4 18.4',
  palette: 'M12 3A9 9 0 1 0 12 21C14.5 21 13 18.5 13.5 17C14 15.5 21 17.5 21 12C21 7 17 3 12 3M7.5 12H8M10 7.5H10.5M15 8H15.5',
  flask: 'M9 3H15M10 3V9L4 21H20L14 9V3M7 15H17',
  globe: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M3 12H21M12 3Q5 12 12 21M12 3Q19 12 12 21',
}
export type IconName = keyof typeof icons

export function Icon({ name, size = 21 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  )
}

// Un geste familier porté par une icône seule. Une aide courte s’affiche au survol et au focus, Échap la ferme.
// `label` nomme aussi l’objet concerné, `hint` évite de le répéter à l’écran.
export function IconButton({ icon, label, hint = label, onClick, ...props }: Omit<ComponentProps<'button'>, 'children'> & {
  icon: IconName
  label: string
  hint?: string
}) {
  const [help, dispatch] = useReducer(updateHelp, {})
  useWindowEvent('keydown', (event) => {
    if (event.key === 'Escape') dispatch('dismiss')
  })
  return (
    <button
      type="button"
      {...props}
      className="icon-button"
      onMouseEnter={() => dispatch({ hover: label })}
      onMouseLeave={() => dispatch({ hover: undefined })}
      onFocus={() => dispatch({ focus: label })}
      onBlur={() => dispatch({ focus: undefined })}
      onClick={(event) => {
        dispatch('dismiss')
        onClick?.(event)
      }}
    >
      <Icon name={icon} />
      <VisuallyHidden>{label}</VisuallyHidden>
      {help.visible && (
        <span className="bubble" role="tooltip" aria-hidden="true">
          {hint}
        </span>
      )}
    </button>
  )
}
