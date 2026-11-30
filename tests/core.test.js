import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, name, inject } from '../dsh/index.js';

function harness() {
  const tools = [];
  const ctx = {
    tools: { register: definition => tools.push(definition) },
    llm: {
      async listProviders() { return [{ id: 'local', name: 'Local' }]; },
      async listModels() { return [{ id: 'deepseek-r1', name: 'DeepSeek R1' }, { id: 'qwen-coder', name: 'Qwen Coder' }]; },
    },
  };
  apply(ctx);
  return { tools, ctx };
}

test('exports DSH plugin metadata', () => {
  assert.equal(name, 'dsh-ai-hitrate-booster');
  assert.deepEqual(inject, ['tools', 'llm']);
});

test('registers four quality tools', () => {
  const { tools } = harness();
  assert.deepEqual(tools.map(x => x.name), ['ai_hitrate_prepare', 'ai_hitrate_verify', 'ai_hitrate_models', 'ai_hitrate_metrics']);
});

test('prepare classifies coding and recommends coder-like model', async () => {
  const { tools } = harness();
  const result = await tools[0].execute({ question: 'Please debug this Python function', mode: 'precision' });
  assert.equal(result.intent, 'coding');
  assert.equal(result.mode, 'precision');
  assert.equal(result.route.recommendation.model, 'qwen-coder');
});

test('prepare rejects empty question', async () => {
  const { tools } = harness();
  await assert.rejects(() => tools[0].execute({ question: '  ' }), /QUESTION_REQUIRED/);
});

test('verify flags research without confirmed sources', async () => {
  const { tools } = harness();
  const result = await tools[1].execute({ question: 'Find research papers about this topic', answer: 'Here is a short summary.' });
  assert.ok(result.findings.some(item => item.code === 'SOURCES_NOT_CONFIRMED'));
});

test('verify warns on absolute wording', async () => {
  const { tools } = harness();
  const result = await tools[1].execute({ question: 'Explain this', answer: 'This is always guaranteed and 100% correct.' });
  assert.ok(result.findings.some(item => item.code === 'ABSOLUTE_CLAIM'));
});

test('degrades gracefully without LLM registry', async () => {
  const tools = [];
  apply({ tools: { register: item => tools.push(item) } });
  const result = await tools[2].execute();
  assert.equal(result.available, false);
});
