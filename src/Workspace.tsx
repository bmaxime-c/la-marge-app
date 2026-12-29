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

const settingsHash = '#annee-et-classes'
function onHashChange(update: () => void) {
  window.addEventListener('hashchange', update)
  return () => window.removeEventListener('hashchange', update)
}
// L’adresse porte l’écran affiché. Les boutons Précédent et Suivant du navigateur fonctionnent.
const useSettings = () =>
  useSyncExternalStore(onHashChange, () => window.location.hash === settingsHash, () => false)

function Navigation({ settings }: { settings: boolean }) {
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
        {entries.map(([icon, label]) => icon === 'settings' ? <a key={icon} href={settingsHash}
          aria-current={settings ? 'page' : undefined} onClick={() => {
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
      <a className="own" href="#auth-heading" aria-current={settings ? undefined : 'page'} onClick={() => {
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

export function Workspace({ children, settings }: { children: ReactNode; settings: ReactNode }) {
  const open = useSettings()
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(false)
  useEffect(() => {
    if (open) heading.current?.focus()
    else if (shown.current) document.getElementById('auth-heading')?.focus()
    shown.current = true
  }, [open])
  // Après déconnexion, la prochaine connexion s’ouvre sur Mon compte.
  useEffect(() => () => window.history.replaceState(null, '', window.location.pathname + window.location.search), [])

  // Les deux écrans restent montés pour conserver le dossier ouvert et la saisie en cours.
  return <div className="workspace">
    <Navigation settings={open} />
    <div className="account" hidden={open}>
      {children}
      <Appearance />
    </div>
    <div className="account" hidden={!open}>
      <section className="auth-panel" aria-labelledby="settings-heading">
        <h2 id="settings-heading" ref={heading} tabIndex={-1}>Année et classes</h2>
        {settings}
      </section>
    </div>
  </div>
}
