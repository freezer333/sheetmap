import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenRouterAdapter } from '../src/models/openrouter.js';

const okBody = {
  id: 'gen-1', model: 'x/y', provider: 'P',
  choices: [{ message: { content: '{"L001":"none"}' }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001, prompt_tokens_details: { cached_tokens: 2 } },
};
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });

test('returns the shared shape', async () => {
  let sent;
  const a = createOpenRouterAdapter({ apiKey: 'k', fetchImpl: async (u, o) => { sent = JSON.parse(o.body); return reply(200, okBody); } });
  const r = await a.call({ model: 'x/y', system: 's', user: 'u' });
  assert.equal(sent.response_format.type, 'json_object');
  assert.equal(r.text, '{"L001":"none"}');
  assert.deepEqual(r.usage, { inputTokens: 10, outputTokens: 5, cachedTokens: 2, reasoningTokens: null });
  assert.equal(r.costUsd, 0.001);
  assert.equal(r.error, null);
});

test('does not retry a 400; reports the error', async () => {
  let n = 0;
  const a = createOpenRouterAdapter({ apiKey: 'k', fetchImpl: async () => { n++; return reply(400, { error: { message: 'bad model' } }); } });
  const r = await a.call({ model: 'nope', system: 's', user: 'u' });
  assert.equal(n, 1);
  assert.match(r.error, /bad model/);
  assert.equal(r.text, null);
});
