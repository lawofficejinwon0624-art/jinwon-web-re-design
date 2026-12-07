'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createClient, normalize } = require('../js/ai-client.js');
const reply = { kind: 'ai', answer: '공개 자료를 바탕으로 확인할 내용을 안내합니다.', sources: [], followUp: '', needsConsultation: false };
test('AI preview cannot transmit questions and consent/identifiers are checked before a request', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return Response.json(reply); };
  const preview = createClient({ hostname: 'preview.vercel.app', fetchImpl });
  assert.equal(await preview.status(), false);
  await assert.rejects(preview.ask({ question: '산재 신청', topic: 'industrial', consent: true }));
  const live = createClient({ hostname: 'www.jinwonlaw.co.kr', fetchImpl });
  await assert.rejects(live.ask({ question: '산재 신청', topic: 'industrial', consent: false }));
  await assert.rejects(live.ask({ question: '연락처 010-0000-0000', topic: 'industrial', consent: true }));
  assert.equal(calls, 0);
});
test('AI requests use the existing fixed backend, omit cookies and retain bounded same-room context', async () => {
  let captured;
  const client = createClient({ hostname: 'www.jinwonlaw.co.kr', requestId: () => 'test-id', fetchImpl: async (url, options) => { captured = { url, options }; return Response.json(reply); } });
  const history = Array.from({ length: 18 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: '가'.repeat(1000) }));
  await client.ask({ question: '회사 동의가 필요한가요?', history, topic: 'industrial', consent: true });
  assert.equal(captured.url, 'https://jinwon-marketing-hq.vercel.app/api/ai/chat');
  assert.equal(captured.options.credentials, 'omit');
  const body = JSON.parse(captured.options.body);
  assert.equal(body.topic, 'industrial');
  assert.equal(body.messages.at(-1).content, '회사 동의가 필요한가요?');
  assert.ok(body.messages.length <= 19 && body.messages.reduce((n, m) => n + m.content.length, 0) <= 10000);
  assert.equal(body.messages[0].role, 'user');
});
test('AI source links exclude executable URLs and unrelated hosts', () => {
  const result = normalize({ ...reply, sources: [{ title: 'bad', url: 'javascript:alert(1)' }, { title: 'bad', url: 'https://www.jinwonlaw.co.kr.attacker.example' }, { title: '공식 법령', url: 'https://www.law.go.kr/', references: [{ title: 'bad', url: 'https://attacker.example' }] }] });
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0].references.length, 0);
  assert.throws(() => normalize({ answer: '<script>bad</script>' }));
});
test('AI failures are surfaced and never retried automatically', async () => {
  let calls = 0;
  const client = createClient({ hostname: 'www.jinwonlaw.co.kr', requestId: () => 'test-id', fetchImpl: async () => { calls++; return Response.json({ error: '오늘의 이용 한도에 도달했습니다.' }, { status: 429 }); } });
  await assert.rejects(client.ask({ question: '산재 신청 방법', topic: 'industrial', consent: true }), /이용 한도/);
  assert.equal(calls, 1);
});
