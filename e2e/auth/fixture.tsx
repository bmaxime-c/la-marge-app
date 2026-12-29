import { createRoot } from 'react-dom/client'
import { App } from '../../src/App'
import type { createAuth } from '../../src/auth/supabase'

type Auth = NonNullable<ReturnType<typeof createAuth>>
let notify: Parameters<Auth['onAuthStateChange']>[0] | undefined
const session = { user: { id: new URLSearchParams(window.location.search).get('compte') ?? 'enseignant-fictif' } }
let attempts = 0

const auth = {
  onAuthStateChange(callback: typeof notify) {
    notify = callback
    return { data: { subscription: { unsubscribe: () => { notify = undefined } } } }
  },
  async getSession() {
    return { data: { session: null }, error: null }
  },
  async exchangeCodeForSession(code: string) {
    if (code === 'expired') return { error: { code: 'otp_expired' } }
    if (code === 'recovery') notify?.('PASSWORD_RECOVERY', null)
    return { data: { session }, error: null }
  },
  async signInWithPassword() {
    if (++attempts === 1) return { error: { code: 'invalid_credentials' } }
    return { data: { session }, error: null }
  },
  async signUp() { return { error: null } },
  async resetPasswordForEmail() { return { error: null } },
  async updateUser() { return { error: null } },
  async signOut() {
    notify?.('SIGNED_OUT', null)
    return { error: null }
  },
}

window.addEventListener('auth-test-sign-in', () => notify?.('SIGNED_IN', session as never))
createRoot(document.getElementById('root')!).render(<App auth={auth as unknown as Auth} />)
