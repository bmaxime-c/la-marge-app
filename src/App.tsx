import { Theme } from './Theme'
import { AuthPanel } from './auth/AuthPanel'
import type { createAuth } from './auth/supabase'
import { Startup, type Check } from './Startup'
import type { YearStore } from './years/store'
import type { SubjectStore } from './subjects/store'

export function App({ auth = null, years, subjects, check }: {
  auth?: ReturnType<typeof createAuth>
  years?: (owner: string) => YearStore
  subjects?: (owner: string) => SubjectStore
  check?: () => Promise<Check>
} = {}) {
  return (
    <Theme>
      <main>
        <header>
          <svg className="logo" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
            <rect width="44" height="44" rx="11" fill="currentColor" />
            <rect x="10" y="8" width="24" height="28" rx="3" fill="var(--paper)" />
            <path d="M16 8V36" stroke="var(--margin)" strokeWidth="2" />
            <path d="M20 17H30M20 23H27" stroke="currentColor" strokeWidth="2" />
          </svg>
          <h1>La Marge</h1>
          {import.meta.env.LM_PREVIEW === 'true' && <strong>Version de test · Compte fictif uniquement</strong>}
        </header>
        <p>Le cahier journal des enseignants du primaire.</p>
        <Startup check={check}>
          <AuthPanel auth={auth} years={years} subjects={subjects} />
        </Startup>
      </main>
    </Theme>
  )
}
