// Run with node decision.test.mjs. All records are synthetic.
import assert from 'node:assert/strict'

const profile = 'voce-association-0030763b6'
const url = 'https://voce.life/agents'
const baseline = ['A', 'B', 'C'].map(id => ({
  id, title: id, href: 'https://example.org/' + id
}))

function decide(state) {
  if (!state.authenticated || state.profile !== profile ||
      state.section !== 'Sélection' || state.action !== 'Ajouter un lien' ||
      state.ambiguous || !state.brandVerified) {
    return 'stop'
  }
  if (state.saveUncertain || state.items.some(item => item.href === url)) {
    return 'read-back'
  }
  if (state.items.length >= 5 || JSON.stringify(state.items) !== JSON.stringify(baseline)) {
    return 'stop'
  }
  return 'prepare'
}

const initial = {
  authenticated: true, profile, section: 'Sélection', action: 'Ajouter un lien',
  ambiguous: false, brandVerified: true, saveUncertain: false, items: baseline
}

const cases = [
  ['nominal', {}, 'prepare'],
  ['signed out', {authenticated: false}, 'stop'],
  ['wrong profile', {profile: 'other'}, 'stop'],
  ['wrong section', {section: 'Activité'}, 'stop'],
  ['ambiguous target', {ambiguous: true}, 'stop'],
  ['delete control', {action: 'Supprimer'}, 'stop'],
  ['new post', {action: 'Créer un post'}, 'stop'],
  ['unverified artwork', {brandVerified: false}, 'stop'],
  ['uncertain save', {saveUncertain: true}, 'read-back'],
  ['existing link', {items: [...baseline, {href: url}]}, 'read-back'],
  ['limit reached', {items: [...baseline, {}, {}]}, 'stop'],
  ['concurrent change', {items: [...baseline.slice(0, 2), {...baseline[2], title: 'other'}]}, 'stop']
]

for (const [name, change, expected] of cases) {
  assert.equal(decide({...initial, ...change}), expected, name)
}
console.log(cases.length + ' synthetic decision cases passed')
