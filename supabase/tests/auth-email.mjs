import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'

const api = 'http://127.0.0.1:54321'
const mail = 'http://127.0.0.1:54324/api/v1'
const app = 'http://127.0.0.1:5173/'
const email = 'enseignant@example.test'
const password = randomBytes(24).toString('base64url')
const replacement = randomBytes(24).toString('base64url')
const key = process.env.SUPABASE_TEST_KEY
assert.ok(key, 'Clé publique de l’instance locale requise')

const { auth } = createClient(api, key, {
  auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false },
})

function success(result, action) {
  assert.ok(!result.error, action + ' a échoué')
  return result.data
}

async function message(type) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(mail + '/messages')
    assert.ok(response.ok, 'Boîte mail de test indisponible')
    const { messages } = await response.json()
    for (const summary of messages ?? []) {
      if (!summary.To.some(recipient => recipient.Address === email)) continue
      const detail = await fetch(mail + '/message/' + encodeURIComponent(summary.ID))
      assert.ok(detail.ok, 'Message de test introuvable')
      const { Text, HTML } = await detail.json()
      const links = (Text + ' ' + HTML).match(/https?:\/\/[^\s<"']+/g) ?? []
      for (const raw of links) {
        const link = new URL(raw.replaceAll('&amp;', '&'))
        if (link.origin === api && link.pathname === '/auth/v1/verify' &&
            link.searchParams.get('type') === type) return link
      }
    }
    await pause(1000)
  }
  assert.fail('Message absent dans la boîte de test pour ' + type)
}

async function openLink(type) {
  const response = await fetch(await message(type), { redirect: 'manual' })
  assert.ok(response.status >= 300 && response.status < 400, 'Lien Supabase sans redirection')
  const target = new URL(response.headers.get('location'))
  assert.ok(target.origin + target.pathname === app, 'Redirection inattendue')
  const code = target.searchParams.get('code')
  assert.ok(code, 'Code PKCE absent')
  return success(await auth.exchangeCodeForSession(code), 'Échange du code PKCE')
}

const signup = success(await auth.signUp({ email, password }), 'Inscription')
assert.equal(signup.session, null)
const rejected = await auth.signInWithPassword({ email, password })
assert.equal(rejected.error?.code, 'email_not_confirmed')
const confirmed = await openLink('signup')
assert.ok(confirmed.user?.id === signup.user?.id, 'Compte confirmé différent')
success(await auth.signOut(), 'Déconnexion')
success(await auth.signInWithPassword({ email, password }), 'Connexion après confirmation')
success(await auth.signOut(), 'Déconnexion avant récupération')

success(await auth.resetPasswordForEmail(email, { redirectTo: app }), 'Demande de récupération')
const recovered = await openLink('recovery')
assert.ok(recovered.user?.id === signup.user?.id, 'Compte récupéré différent')
success(await auth.updateUser({ password: replacement }), 'Modification du mot de passe')
success(await auth.signOut(), 'Déconnexion après récupération')
const oldLogin = await auth.signInWithPassword({ email, password })
assert.equal(oldLogin.error?.code, 'invalid_credentials')
success(await auth.signInWithPassword({ email, password: replacement }), 'Connexion avec le nouveau mot de passe')
console.log('Inscription, confirmation par e-mail et récupération vérifiées sur Supabase local.')
