import { Subjects } from '../subjects/Subjects'
import type { SubjectStore } from '../subjects/store'
import { Notebook } from '../years/Notebook'
import type { YearStore } from '../years/store'
import type { YearStatus } from '../years/Years'
import { Workspace } from '../Workspace'
import { Button, TextInput } from '@mantine/core'
import type { FormEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { afterSignIn, allowLogout } from './session-screen'
import type { createAuth } from './supabase'
import '@mantine/core/styles/UnstyledButton.css'
import '@mantine/core/styles/Button.css'
import '@mantine/core/styles/Input.css'

type Auth = NonNullable<ReturnType<typeof createAuth>>
type Screen = 'login' | 'signup' | 'forgot' | 'reset' | 'account'
const titles = {
  login: 'Se connecter',
  signup: 'Créer un compte',
  forgot: 'Demander un lien de réinitialisation',
  reset: 'Enregistrer le nouveau mot de passe',
  account: 'Mon compte',
}

export function AuthPanel({ auth, years, subjects }: {
  auth: Auth | null
  years?: (owner: string) => YearStore
  subjects?: (owner: string) => SubjectStore
}) {
  const [screen, setScreen] = useState<Screen>('login')
  const [loading, setLoading] = useState(Boolean(auth))
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [owner, setOwner] = useState<string>()
  const store = useMemo(() => (owner ? years?.(owner) : undefined), [owner, years])
  const subjectBook = useMemo(() => (owner ? subjects?.(owner) : undefined), [owner, subjects])
  const yearStatus = useRef<YearStatus>(null)
  const subjectStatus = useRef<YearStatus>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusHeading = useRef(false)

  useEffect(() => {
    if (!auth) return
    let active = true
    let recovery = false
    let restoring = true
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recovery = true
      if (!active) return
      if (session) setOwner(session.user.id)
      if (event === 'SIGNED_OUT') setOwner(undefined)
      if (event === 'SIGNED_OUT') setScreen('login')
      if (event === 'SIGNED_IN' && !restoring) {
        setError('')
        setNotice('')
        setScreen(afterSignIn)
      }
    })

    async function restore(client: Auth) {
      const current = new URL(window.location.href)
      const code = current.searchParams.get('code')
      if (code || current.searchParams.has('auth') || current.searchParams.has('error')) {
        window.history.replaceState(null, '', current.pathname)
        if (!code) throw new Error('Retour Auth sans code')
        const { data, error: exchangeError } = await client.exchangeCodeForSession(code)
        if (exchangeError || !data.session) throw new Error('Lien Auth inutilisable')
        if (active) setOwner(data.session.user.id)
        if (active) setScreen(recovery ? 'reset' : 'account')
        return
      }
      const { data, error: sessionError } = await client.getSession()
      if (sessionError) throw sessionError
      if (data.session && active) setOwner(data.session.user.id)
      if (data.session && active) setScreen('account')
    }

    void restore(auth).catch(() => {
      if (active) setError('Impossible de reprendre la connexion. Réessaie ou demande un nouveau lien.')
    }).finally(() => {
      restoring = false
      if (active) setLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [auth])

  useEffect(() => {
    if (focusHeading.current) {
      heading.current?.focus()
      focusHeading.current = false
    }
  }, [screen])

  function navigate(next: Screen) {
    focusHeading.current = true
    setError('')
    setNotice('')
    setScreen(next)
  }

  async function logout() {
    if (!auth || pending) return
    const screens = [yearStatus.current, subjectStatus.current]
    if (screens.some(s => s?.pending)) {
      setNotice('Un enregistrement est en cours. Attends sa fin avant de te déconnecter.')
      return
    }
    if (!allowLogout(screens.some(s => s?.unsaved), message => window.confirm(message))) return
    setPending(true)
    setError('')
    setNotice('')
    try {
      const { error: logoutError } = await auth.signOut({ scope: 'local' })
      if (logoutError) throw logoutError
      navigate('login')
    } catch {
      setError('L’action a échoué. Vérifie ta connexion et réessaie.')
    } finally {
      setPending(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!auth || pending) return
    if (screen === 'account') return logout()
    const form = event.currentTarget
    const values = new FormData(form)
    const email = String(values.get('email') ?? '').trim()
    const password = String(values.get('password') ?? '')
    const callback = new URL(window.location.pathname, window.location.origin)
    setPending(true)
    setError('')
    setNotice('')
    try {
      if (screen === 'login') {
        const { data, error: loginError } = await auth.signInWithPassword({ email, password })
        if (loginError) {
          setError(loginError.code === 'email_not_confirmed'
            ? 'Confirme ton adresse avec le lien reçu par e-mail.'
            : 'Connexion impossible. Vérifie tes identifiants ou réessaie.')
          return
        }
        if (data?.session) setOwner(data.session.user.id)
        navigate('account')
      } else if (screen === 'signup') {
        callback.searchParams.set('auth', 'confirmation')
        const { error: signupError } = await auth.signUp({
          email, password, options: { emailRedirectTo: callback.href },
        })
        if (signupError) throw signupError
        form.reset()
        setNotice('Si une confirmation est nécessaire, un lien sera envoyé à cette adresse. Ouvre-le dans ce navigateur.')
      } else if (screen === 'forgot') {
        callback.searchParams.set('auth', 'recovery')
        const { error: resetError } = await auth.resetPasswordForEmail(email, { redirectTo: callback.href })
        if (resetError) throw resetError
        setNotice('Si un compte correspond à cette adresse, tu recevras un lien. Ouvre-le dans ce navigateur.')
      } else {
        const { error: updateError } = await auth.updateUser({ password })
        if (updateError) throw updateError
        navigate('account')
        setNotice('Mot de passe modifié.')
      }
    } catch {
      setError('L’action a échoué. Vérifie ta connexion et réessaie.')
    } finally {
      setPending(false)
    }
  }

  if (loading) return <p role="status">Vérification de la session…</p>

  const asksEmail = screen === 'login' || screen === 'signup' || screen === 'forgot'
  const asksPassword = screen === 'login' || screen === 'signup' || screen === 'reset'
  const newPassword = screen === 'signup' || screen === 'reset'
  const panel = (
    <section className="auth-panel" aria-labelledby="auth-heading">
      <h2 id="auth-heading" ref={heading} tabIndex={-1}>{screen === 'login' ? 'Connexion' : titles[screen]}</h2>
      {!auth && <p>La connexion est indisponible sur cette version.
        {import.meta.env.LM_PREVIEW === 'true' && ' Vérifier la configuration du projet la-marge-preview.'}
      </p>}
      <form className="auth-form" key={screen} onSubmit={submit} aria-busy={pending}>
        {asksEmail && <TextInput name="email" label="Adresse e-mail" type="email" autoComplete="email" required />}
        {asksPassword && (
          <TextInput
            name="password"
            label={screen === 'reset' ? 'Nouveau mot de passe' : 'Mot de passe'}
            type="password"
            autoComplete={newPassword ? 'new-password' : 'current-password'}
            minLength={newPassword ? 8 : undefined}
            description={newPassword ? 'Au moins 8 caractères.' : undefined}
            required
          />
        )}
        {screen === 'account' && <p>Tu es connecté à La Marge.</p>}
        <Button type="submit" disabled={!auth || pending}>{screen === 'account' ? 'Se déconnecter' : titles[screen]}</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div role="status" aria-label="État du compte">{notice}</div>
      {(screen === 'login' || screen === 'signup' || screen === 'forgot') && (
        <div className="auth-actions">
          {screen === 'login' ? <>
            <Button type="button" variant="subtle" disabled={pending} onClick={() => navigate('signup')}>Créer un compte</Button>
            <Button type="button" variant="subtle" disabled={pending} onClick={() => navigate('forgot')}>Mot de passe oublié</Button>
          </> : <Button type="button" variant="subtle" disabled={pending} onClick={() => navigate('login')}>Revenir à la connexion</Button>}
        </div>
      )}
    </section>
  )
  if (screen !== 'account') return panel
  // La clé repart d’un espace vide quand un autre compte ouvre une session.
  return (
    <Workspace
      key={owner}
      subjects={owner
        ? <Subjects store={subjectBook} years={store?.load} ref={subjectStatus} />
        : null}
      settings={store ? <Notebook store={store} status={yearStatus} /> : null}
    >
      {panel}
    </Workspace>
  )
}
