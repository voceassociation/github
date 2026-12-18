import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewDraft, writeDraft } from '../scripts/voce_qwen_zai_review.mjs';

const mission = 'Test recovery of an expired lease';
const env = { ZAI_API_KEY: 'fixture-only' };
const qwen = 'Qwen3-8B-Q4_K_M';
const glm = 'glm-4.7-flash';
const sample = { mission, draft: { model: qwen, content: 'Recover once.' } };

function answer(model, content, finish = 'stop') {
  return Response.json({ id: 'example', model, choices: [{ finish_reason: finish, message: { content } }] });
}

test('only the GLM request carries authorization and receives the original draft', async () => {
  const draft = await writeDraft(mission, async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:8082/v1/chat/completions');
    assert.equal(options.headers.Authorization, undefined);
    const body = JSON.parse(options.body);
    assert.equal(body.messages.at(-1).content, mission);
    assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
    return answer(qwen, sample.draft.content);
  });
  const result = await reviewDraft(draft, env, async (url, options) => {
    assert.equal(url, 'https://api.z.ai/api/paas/v4/chat/completions');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer fixture-only');
    const body = JSON.parse(options.body);
    assert.equal(body.model, glm);
    assert.deepEqual(body.thinking, { type: 'disabled' });
    assert.deepEqual(JSON.parse(body.messages[1].content), { mission, draft: sample.draft.content });
    return answer(glm, 'Check duplicate completion.');
  });
  assert.equal(result.review.content, 'Check duplicate completion.');
  assert.equal(result.draft.content, sample.draft.content);
});

test('unverified routes, missing credentials and invalid drafts make zero requests', async () => {
  let calls = 0;
  const request = async () => { calls++; return answer(glm, 'unexpected'); };
  for (const provider of ['kimi', 'minimax', 'hunyuan', 'siliconflow', 'ark', 'mimo']) {
    await assert.rejects(reviewDraft(sample, { ...env, VOCE_REVIEW_PROVIDER: provider }, request), /disabled/);
  }
  await assert.rejects(reviewDraft(sample, {}, request), /Missing/);
  await assert.rejects(reviewDraft({ mission, draft: { model: 'other', content: 'draft' } }, env, request), /Invalid/);
  assert.equal(calls, 0);
});

test('rate limits, truncated responses and model substitution fail the review', async () => {
  await assert.rejects(reviewDraft(sample, env, async () => new Response(null, { status: 429 })), /HTTP 429/);
  await assert.rejects(reviewDraft(sample, env, async () => answer(glm, 'partial', 'length')), /finish_reason=length/);
  await assert.rejects(reviewDraft(sample, env, async () => answer('other', 'reply')), /Unexpected model/);
});
