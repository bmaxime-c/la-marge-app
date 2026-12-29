import { expect, test } from 'vitest'
import { controlesSnyk } from './revue.mjs'

const dependances = 'security/snyk (bmaxime-c)'
const code = 'code/snyk (bmaxime-c)'
const org = 'https://app.snyk.io/org/bmaxime-c/'
const id = '11111111-2222-3333-4444-555555555555'
const ok = [
  { context: dependances, state: 'success', target_url: org + 'pr-checks/' + id },
  { context: code, state: 'success', target_url: org + 'project/f1e5df66-7c3e-4683-94f5-22ad54d94369/pr-check/' + id }
]

test('les deux statuts natifs du commit sont nécessaires', () => {
  expect(controlesSnyk(ok)).toEqual([])
  for (const statut of ok) {
    const autres = ok.filter(item => item !== statut)
    expect(controlesSnyk(autres)).toEqual([statut.context])
    for (const state of ['pending', 'error', 'failure', null]) {
      expect(controlesSnyk([...autres, { ...statut, state }])).toEqual([statut.context])
    }
  }
})

test('un autre compte, un ancien job Actions ou un lien étranger ne suffisent pas', () => {
  for (const remplacement of [
    { context: 'code/snyk (autre)' },
    { name: 'Snyk Code', conclusion: 'success', context: undefined },
    { target_url: 'https://app.snyk.io.example.org/org/bmaxime-c/pr-checks/test' },
    { target_url: ok[0].target_url },
    { target_url: org + 'project/autre/pr-check/' + id },
    { target_url: null }
  ]) {
    expect(controlesSnyk([ok[0], { ...ok[1], ...remplacement }])).toEqual([code])
  }
})
