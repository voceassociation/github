import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'

// Synthetic observations. In a live evaluation the checker must read these
// fields independently after reload, and compare the artwork visually as well.
const oldCards = ['A', 'B', 'C'].map(id => ({
  id, url: 'https://example.org/' + id, title: id, description: '', image: id
}))
const expected = {
  url: 'https://voce.life/agents',
  title: 'VOCE Agents | Post-LLM · Post-SaaS',
  description: 'VOCE Intelligence, VOCE Guide, VOCE Health, VOCE Cognitive Agent, VOCE LÉGIS, VOCE Applied et ARGOS. Un écosystème d’agrégation technologique, d’orchestration multimodèle et de gouvernance des systèmes agentiques.'
}
const added = {...expected, id: 'D', image: 'approved-test-fixture'}
const observed = {
  reloaded: true, ownerVerified: true, brandVerified: true, finalScreenshot: true,
  newPosts: 0, cards: [added, ...oldCards]
}
function accept(state) {
  if (!state.reloaded || !state.ownerVerified || !state.brandVerified ||
      !state.finalScreenshot || state.newPosts !== 0 || state.cards.length !== oldCards.length + 1) {
    return false
  }
  if (!oldCards.every(old => state.cards.some(card => isDeepStrictEqual(card, old)))) {
    return false
  }
  const matches = state.cards.filter(card => card.url === expected.url)
  return matches.length === 1 && matches[0].title === expected.title &&
    matches[0].description === expected.description && matches[0].image === added.image
}
function replaceAdded(fields) {
  return [{...added, ...fields}, ...oldCards]
}
const cases = [
  ['verified state', {}, true],
  ['not reloaded', {reloaded: false}, false],
  ['owner unknown', {ownerVerified: false}, false],
  ['brand unknown', {brandVerified: false}, false],
  ['proof missing', {finalScreenshot: false}, false],
  ['post created', {newPosts: 1}, false],
  ['duplicate URL', {cards: [...observed.cards, added]}, false],
  ['wrong URL', {cards: replaceAdded({url: expected.url + '?x=1'})}, false],
  ['punctuation drift', {cards: replaceAdded({title: expected.title.replace('·', '-')})}, false],
  ['truncated description', {cards: replaceAdded({description: 'VOCE Intelligence…'})}, false],
  ['cached image', {cards: replaceAdded({image: 'stale-test-fixture'})}, false],
  ['old card removed', {cards: observed.cards.slice(0, -1)}, false],
  ['old image changed', {cards: [added, oldCards[0], oldCards[1], {...oldCards[2], image: 'other'}]}, false],
  ['standalone LÉGIS', {cards: [...observed.cards, {id: 'E', title: 'VOCE LÉGIS'}]}, false]
]
for (const [name, change, expectedVerdict] of cases) {
  assert.equal(accept({...observed, ...change}), expectedVerdict, name)
}
console.log(cases.length + ' synthetic acceptance cases passed')
