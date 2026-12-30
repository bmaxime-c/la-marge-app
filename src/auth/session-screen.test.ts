import { expect, test } from 'vitest'

const modules = import.meta.glob<{ afterSignIn: (screen: string) => string }>(
  './session-screen.ts', { eager: true },
)
const afterSignIn = modules['./session-screen.ts']?.afterSignIn ?? ((screen: string) => screen)

test.each(['login', 'signup', 'forgot'])('synchronise le compte depuis %s', previous => {
  expect(afterSignIn(previous)).toBe('account')
})

test('préserve le formulaire de récupération actif', () => {
  expect(afterSignIn('reset')).toBe('reset')
})

test('annuler la déconnexion protège les modifications non enregistrées', async () => {
  const { allowLogout } = await import('./session-screen')
  const prompts: string[] = []
  const cancel = (message: string) => { prompts.push(message); return false }
  expect(allowLogout(true, cancel)).toBe(false)
  expect(allowLogout(false, cancel)).toBe(true)
  expect(prompts).toHaveLength(1)
  expect(prompts[0]).toContain('non enregistrées')
  expect(allowLogout(true, () => true)).toBe(true)
})

test('C14 · la confirmation de déconnexion nomme aussi les matières', async () => {
  const { allowLogout } = await import('./session-screen')
  let message = ''
  allowLogout(true, (text) => {
    message = text
    return false
  })
  expect(message).toContain('matières')
})
