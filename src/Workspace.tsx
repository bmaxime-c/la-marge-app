import { useMantineColorScheme } from '@mantine/core'
import { useMediaQuery, useWindowEvent } from '@mantine/hooks'
import { updateHelp } from './ui/help'
import { Icon } from './ui/Icon'
import { useEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

const groups = [
  ['Cahier journal', [['day', 'Journée'], ['week', 'Semaine'], ['progress', 'Progressions'], ['guide', 'Guide et supports']]],
  ['Paramétrage', [['settings', 'Année et classes'], ['subject', 'Matières'], ['grid', 'Semaine type']]],
] as const

export { updateHelp } from './ui/help'

// Les destinations absentes de cette liste sont annoncées « À venir ».
const screens = { settings: '#annee-et-classes', subject: '#matieres', grid: '#semaine-type' } as const
type Screen = keyof typeof screens
function onHashChange(update: () => void) {
  window.addEventListener('hashchange', update)
  return () => window.removeEventListener('hashchange', update)
}
// L’adresse porte l’écran affiché. Les boutons Précédent et Suivant du navigateur fonctionnent.
export const useScreen = () =>
  useSyncExternalStore(
    onHashChange,
    () => (Object.keys(screens) as Screen[]).find((name) => screens[name] === window.location.hash),
    () => undefined,
  )

function Navigation({ screen }: { screen?: Screen }) {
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
        {entries.map(([icon, label]) => icon in screens ? <a key={icon} href={screens[icon as Screen]}
          aria-current={screen === icon ? 'page' : undefined} onClick={() => {
            if (mobile) setExpanded(false)
          }}><Icon name={icon} />{label}</a> : <button key={icon} type="button" aria-disabled="true"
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
      <a className="own" href="#auth-heading" aria-current={screen ? undefined : 'page'} onClick={() => {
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

export function Workspace({ children, settings, subjects }: {
  children: ReactNode
  settings: ReactNode
  subjects: ReactNode
}) {
  const screen = useScreen()
  const shown = useRef(false)
  useEffect(() => {
    if (screen) document.getElementById(screen + '-heading')?.focus()
    else if (shown.current) document.getElementById('auth-heading')?.focus()
    shown.current = true
  }, [screen])
  // Après déconnexion, la prochaine connexion s’ouvre sur Mon compte.
  useEffect(() => () => window.history.replaceState(null, '', window.location.pathname + window.location.search), [])
  // « Année et classes » et « Semaine type » partagent les années chargées, donc le même panneau.
  const notebook = screen === 'grid' ? 'grid' : 'settings'

  // Les écrans restent montés pour conserver la saisie en cours.
  return <div className="workspace">
    <Navigation screen={screen} />
    <div className="account" hidden={Boolean(screen)}>
      {children}
      <Appearance />
    </div>
    {([
      ['notebook', notebook, notebook === 'grid' ? 'Semaine type' : 'Année et classes', settings],
      ['subject', 'subject', 'Matières', subjects],
    ] as const).map(
      ([key, name, title, content]) => <div key={key} className="account" hidden={screen !== name}>
        <section className="auth-panel" aria-labelledby={name + '-heading'}>
          <h2 id={name + '-heading'} tabIndex={-1}>{title}</h2>
          {content}
        </section>
      </div>)}
  </div>
}
