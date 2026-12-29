// Aide au survol et au focus, partagée par la navigation et les boutons icônes.
type Help = { hover?: string; focus?: string; visible?: string }
type HelpEvent = { hover: string | undefined } | { focus: string | undefined } | 'dismiss'

export function updateHelp(state: Help, event: HelpEvent): Help {
  if (event === 'dismiss') return {}
  // Le dernier déclencheur prend la priorité. Quand il cesse, l’autre reste actif.
  const next = { ...state, ...event }
  const active = 'hover' in event ? event.hover : event.focus
  return { ...next, visible: active ?? next.focus ?? next.hover }
}
