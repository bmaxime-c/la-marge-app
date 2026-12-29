import { useMantineColorScheme } from '@mantine/core'
import { useMediaQuery, useWindowEvent } from '@mantine/hooks'
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'

const icons = {
  day: 'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H11',
  week: 'M3 4H21V20H3ZM3 9H21M9 9V20M15 9V20',
  progress: 'M3 20H21M5 16V13M12 16V8M19 16V3',
  guide: 'M3 4Q8 2 12 5Q17 2 21 4V20Q16 18 12 21Q8 18 3 20ZM12 5V21',
  settings: 'M3 6H8M12 6H21M3 17H13M17 17H21M8 3H12V9H8ZM13 14H17V20H13Z',
  subject: 'M4 3H19V21H4ZM8 3V21M11 8H16',
  grid: 'M3 3H21V21H3ZM3 9H21M3 15H21M10 3V21',
  account: 'M3 21V19Q3 13 12 13T21 19V21M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7',
  menu: 'M3 6H21M3 12H21M3 18H21',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={icons[name]} />
  </svg>
}

const groups = [
  ['Cahier journal', [['day', 'Journée'], ['week', 'Semaine'], ['progress', 'Progressions'], ['guide', 'Guide et supports']]],
  ['Paramétrage', [['settings', 'Année et classes'], ['subject', 'Matières'], ['grid', 'Semaine type']]],
] as const

type Help = { hover?: string; focus?: string; visible?: string }
type HelpEvent = { hover: string | undefined } | { focus: string | undefined } | 'dismiss'

export function updateHelp(state: Help, event: HelpEvent): Help {
  if (event === 'dismiss') return {}
  // Le dernier déclencheur prend la priorité. Quand il cesse, l’autre reste actif.
  const next = { ...state, ...event }
  const active = 'hover' in event ? event.hover : event.focus
  return { ...next, visible: active ?? next.focus ?? next.hover }
}

function Navigation() {
  const mobile = useMediaQuery('(max-width: 48em)')
  const [expanded, setExpanded] = useState<boolean>()
  const open = expanded ?? !mobile
  const [help, dispatch] = useReducer(updateHelp, {})
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    setExpanded(undefined)
    dispatch('dismiss')
  }, [mobile])

  useWindowEvent('keydown', event => {
    if (event.key !== 'Escape') return
    if (help.visible) dispatch('dismiss')
    else if (open && toggle.current?.closest('nav')?.contains(document.activeElement)) {
      setExpanded(false)
      toggle.current?.focus()
    }
  })

  return <nav aria-label="Navigation principale">
    <button className="toggle" ref={toggle} aria-controls="navigation" aria-expanded={open}
      onClick={() => { setExpanded(!open); dispatch('dismiss') }}>
      <Icon name="menu" /> Menu
    </button>
    <div id="navigation" hidden={!open}>
      <span hidden id="future">À venir</span>
      {groups.map(([title, entries]) => <div key={title}>
        <h2>{title}</h2>
        {entries.map(([icon, label]) => <button key={icon} type="button" aria-disabled="true"
          aria-describedby="future"
          onMouseEnter={() => dispatch({ hover: icon })}
          onMouseLeave={() => dispatch({ hover: undefined })}
          onFocus={() => dispatch({ focus: icon })}
          onBlur={() => dispatch({ focus: undefined })}
          onClick={event => {
            event.currentTarget.focus()
            dispatch({ focus: icon })
          }}>
          <Icon name={icon} />{label}
          {help.visible === icon && <span className="bubble" role="tooltip" aria-hidden="true">À venir</span>}
        </button>)}
      </div>)}
      <a href="#auth-heading" aria-current="page" onClick={() => {
        if (mobile) setExpanded(false)
      }}><Icon name="account" />Mon compte</a>
    </div>
  </nav>
}

function Appearance() {
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  return <fieldset>
    <legend>Apparence</legend>
    <div className="choices">
      {([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([value, label]) =>
        <label key={value}>
          <input type="radio" name="appearance" value={value} checked={value === colorScheme}
            onChange={() => setColorScheme(value)} />
          {label}
        </label>)}
    </div>
  </fieldset>
}

export function Workspace({ children }: { children: ReactNode }) {
  return <div className="workspace">
    <Navigation />
    <div className="account">
      {children}
      <Appearance />
    </div>
  </div>
}
