'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { setTimeout: delay } = require('node:timers/promises');
const { createHandler } = require('../api/consult.js');

// Synthetic credentials and numbers only; these tests never contact Telegram.
const env = { CONSULT_TELEGRAM_BOT_TOKEN: '123456789:synthetic_test_token', CONSULT_TELEGRAM_CHAT_ID: '-100123456789' };
const valid = { phone: '01000000000', consent: true, area: '산재·근재' };
const accepted = () => ({ ok: true, json: async () => ({ ok: true, result: { message_id: 1, chat: { id: Number(env.CONSULT_TELEGRAM_CHAT_ID) } } }) });

async function request(handler, { body = valid, method = 'POST', headers = {}, stream = false } = {}) {
  const req = Readable.from(stream ? [typeof body === 'string' ? body : JSON.stringify(body)] : []);
  req.method = method;
  req.headers = { host: 'jinwon-web-re-design.vercel.app', origin: 'https://jinwon-web-re-design.vercel.app', 'content-type': 'application/json', ...headers };
  req.socket = { remoteAddress: '127.0.0.1' };
  if (!stream) req.body = body;
  const res = { statusCode: 200, headers: {}, setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, end(data) { this.body = JSON.parse(data); } };
  await handler(req, res);
  return res;
}

test('only a confirmed delivery to the configured chat returns success', async () => {
  let payload;
  const handler = createHandler({ env, fetchImpl: async (url, options) => {
    assert.equal(new URL(url).hostname, 'api.telegram.org');
    payload = JSON.parse(options.body);
    return accepted();
  } });
  const res = await request(handler);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(payload.chat_id, env.CONSULT_TELEGRAM_CHAT_ID);
  assert.match(payload.text, /010-0000-0000/);
  assert.match(payload.text, /상담 분야: 산재·근재/);
  assert.match(payload.text, /개인정보 수집·이용 동의: 확인/);
  assert.equal(payload.parse_mode, undefined);
});

test('method, origin and content type checks prevent an outbound message', async () => {
  let calls = 0;
  const handler = createHandler({ env, fetchImpl: async () => { calls++; return accepted(); } });
  assert.equal((await request(handler, { method: 'GET' })).statusCode, 405);
  assert.equal((await request(handler, { headers: { origin: 'https://other.example' } })).statusCode, 403);
  assert.equal((await request(handler, { headers: { origin: undefined } })).statusCode, 403);
  assert.equal((await request(handler, { headers: { 'sec-fetch-site': 'cross-site' } })).statusCode, 403);
  assert.equal((await request(handler, { headers: { 'content-type': 'text/plain' } })).statusCode, 415);
  assert.equal(calls, 0);
});

test('phone and explicit consent are validated on the server', async () => {
  const handler = createHandler({ env, fetchImpl: async () => { throw Error('must not send'); } });
  for (const body of [null, [], {}, { ...valid, consent: false }, { ...valid, consent: 'true' }, { ...valid, phone: '0100000000' }, { ...valid, phone: 'abc01000000000' }, { ...valid, phone: '02000000000' }]) {
    assert.equal((await request(handler, { body })).statusCode, 422);
  }
});

test('malformed and oversized payloads are rejected', async () => {
  const handler = createHandler({ env });
  assert.equal((await request(handler, { body: '{' })).statusCode, 400);
  assert.equal((await request(handler, { body: { ...valid, extra: 'x'.repeat(3000) } })).statusCode, 413);
  assert.equal((await request(handler, { body: 'x'.repeat(3000), stream: true })).statusCode, 413);
  assert.equal((await request(handler, { headers: { 'content-length': '3000' } })).statusCode, 413);
});

test('local streams and Vercel parsed JSON use the same delivery handler', async () => {
  const handler = createHandler({ env, fetchImpl: async () => accepted() });
  assert.equal((await request(handler, { body: { ...valid, phone: '010-0000-0000' }, stream: true })).statusCode, 200);
});

test('missing credentials never show a successful receipt', async () => {
  const handler = createHandler({ env: {}, fetchImpl: async () => { throw Error('must not send'); } });
  const res = await request(handler);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.ok, false);
});

test('provider rejection, unexpected content and wrong destination fail closed', async () => {
  for (const response of [
    { ok: false, json: async () => ({ ok: false, description: 'private provider detail' }) },
    { ok: true, json: async () => ({ ok: false }) },
    { ok: true, json: async () => ({ ok: true }) },
    { ok: true, json: async () => ({ ok: true, result: { message_id: 1, chat: { id: 999 } } }) },
    { ok: true, json: async () => { throw Error('invalid JSON'); } },
  ]) {
    const res = await request(createHandler({ env, fetchImpl: async () => response }));
    assert.equal(res.statusCode, 502);
    assert.deepEqual(res.body, { ok: false, error: 'delivery_unconfirmed' });
  }
});

test('network failure does not expose a provider URL or credentials', async () => {
  const handler = createHandler({ env, fetchImpl: async () => { throw Error(`https://api.telegram.org/bot${env.CONSULT_TELEGRAM_BOT_TOKEN}`); } });
  const res = await request(handler);
  assert.equal(res.statusCode, 502);
  assert.doesNotMatch(JSON.stringify(res.body), /telegram|synthetic_test_token|01000000000/);
});

test('delivery times out without claiming that a request was received', async () => {
  const handler = createHandler({ env, timeoutMs: 10, fetchImpl: async (_url, { signal }) => {
    await delay(100, undefined, { signal });
    return accepted();
  } });
  assert.equal((await request(handler)).statusCode, 502);
});

test('simultaneous or repeated submissions send only one notification per warm instance', async () => {
  let calls = 0;
  const handler = createHandler({ env, fetchImpl: async () => { calls++; await delay(10); return accepted(); } });
  const responses = await Promise.all([request(handler), request(handler), request(handler)]);
  assert.ok(responses.every(res => res.statusCode === 200));
  assert.equal((await request(handler)).statusCode, 200);
  assert.equal(calls, 1);
});

test('an uncertain delivery is not automatically resent', async () => {
  let calls = 0;
  const handler = createHandler({ env, fetchImpl: async () => { calls++; throw Error('network'); } });
  assert.equal((await request(handler)).statusCode, 502);
  assert.equal((await request(handler)).statusCode, 502);
  assert.equal(calls, 1);
});

test('repeated different numbers are throttled and the window expires', async () => {
  let time = Date.now();
  let calls = 0;
  const handler = createHandler({ env, now: () => time, fetchImpl: async () => { calls++; return accepted(); } });
  for (let i = 0; i < 5; i++) assert.equal((await request(handler, { body: { ...valid, phone: `0100000000${i}` } })).statusCode, 200);
  const blocked = await request(handler, { body: { ...valid, phone: '01000000005' } });
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers['retry-after'], '600');
  assert.equal(calls, 5);
  time += 600001;
  assert.equal((await request(handler, { body: { ...valid, phone: '01000000005' } })).statusCode, 200);
});

test('unknown area text cannot inject arbitrary content into the alert', async () => {
  let sent;
  const handler = createHandler({ env, fetchImpl: async (_url, options) => { sent = JSON.parse(options.body); return accepted(); } });
  await request(handler, { body: { ...valid, area: 'https://other.example\n가짜 알림' } });
  assert.match(sent.text, /분야 미선택/);
  assert.doesNotMatch(sent.text, /other\.example|가짜/);
});
