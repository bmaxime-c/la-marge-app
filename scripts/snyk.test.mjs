import { expect, test } from 'vitest'
import { controlesSnyk } from './revue.mjs'

const dependances = 'security/snyk (bmaxime-c)'
const org = 'https://app.snyk.io/org/bmaxime-c/'
const id = '11111111-2222-3333-4444-555555555555'
const ok = [
  { context: dependances, state: 'success', target_url: org + 'pr-checks/' + id }
]

test('le statut natif des dépendances suffit, CodeQL couvrant le code', () => {
  expect(controlesSnyk(ok)).toEqual([])
  expect(controlesSnyk([])).toEqual([dependances])
  for (const state of ['pending', 'error', 'failure', null]) {
    expect(controlesSnyk([{ ...ok[0], state }])).toEqual([dependances])
  }
})

test('un autre compte, un ancien job Actions ou un lien étranger ne suffisent pas', () => {
  for (const remplacement of [
    { context: 'security/snyk (autre)' },
    { name: 'Snyk Open Source', conclusion: 'success', context: undefined },
    { target_url: 'https://app.snyk.io.example.org/org/bmaxime-c/pr-checks/' + id },
    { target_url: org + 'project/autre/pr-check/' + id },
    { target_url: null }
  ]) {
    expect(controlesSnyk([{ ...ok[0], ...remplacement }])).toEqual([dependances])
  }
})
