'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { setTimeout: delay } = require('node:timers/promises');
const { createHandler } = require('../api/consult.js');

// Synthetic credentials and numbers only; these tests never contact Telegram.
const env = { CONSULT_TELEGRAM_BOT_TOKEN: '123456789:synthetic_test_token', CONSULT_TELEGRAM_CHAT_ID: '-100123456789' };
const valid = { phone: '01000000000', consent: true, content: '상담 내용 연결 테스트입니다.' };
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
  assert.equal(res.body.ok, true);
  assert.match(res.body.id, /^[0-9a-f-]{36}$/);
  assert.equal(res.body.usage, undefined);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(payload.chat_id, env.CONSULT_TELEGRAM_CHAT_ID);
  assert.match(payload.text, /010-0000-0000/);
  assert.match(payload.text, /^연락처: 010-0000-0000\n내용: 상담 내용 연결 테스트입니다\.\n접수 시간: .+ \(한국시간\)$/);
  assert.equal(payload.parse_mode, undefined);
});

test('direct Telegram delivery accepts only a true Instagram flag and uses a fixed first line', async () => {
  for (const instagramAd of [true, false, 'true', 'other\nlabel']) {
    let sent;
    const handler=createHandler({env,fetchImpl:async (_url, options)=>{
      sent=JSON.parse(options.body).text;
      return accepted();
    }});
    const res=await request(handler,{body:{...valid,instagramAd}});
    assert.equal(res.statusCode,200);
    assert.match(sent,instagramAd===true ? /^인스타 유입\n연락처: / : /^연락처: /);
    assert(!sent.includes('other'));
  }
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
  assert.equal((await request(handler, { body: { ...valid, extra: 'x'.repeat(9000) } })).statusCode, 413);
  assert.equal((await request(handler, { body: 'x'.repeat(9000), stream: true })).statusCode, 413);
  assert.equal((await request(handler, { headers: { 'content-length': '9000' } })).statusCode, 413);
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

test('content preserves Korean and line breaks as plain text without HTML parsing', async () => {
  let sent;
  const handler = createHandler({ env, fetchImpl: async (_url, options) => { sent = JSON.parse(options.body); return accepted(); } });
  await request(handler, { body: { ...valid, content: '  문의드립니다.\r\n<b>원문</b>\u0000  ' } });
  assert.match(sent.text, /내용: 문의드립니다\.\n<b>원문<\/b>\n접수 시간:/);
  assert.equal(sent.parse_mode, undefined);
  assert.equal(sent.link_preview_options.is_disabled, true);
});

test('empty, non-text and over-limit content is rejected before sending', async () => {
  let calls = 0;
  const handler = createHandler({ env, fetchImpl: async () => { calls++; return accepted(); } });
  for (const content of [undefined, null, 123, {}, [], '', ' \n\t ', '\u0000', '가'.repeat(1001)]) {
    assert.equal((await request(handler, { body: { ...valid, content } })).statusCode, 422);
  }
  assert.equal(calls, 0);
});

test('a full 1000-character Korean message fits the request and notification limits', async () => {
  let sent;
  const handler = createHandler({ env, fetchImpl: async (_url, options) => { sent = JSON.parse(options.body); return accepted(); } });
  assert.equal((await request(handler, { body: { ...valid, content: '가'.repeat(1000) }, stream: true })).statusCode, 200);
  assert.ok(sent.text.length < 4096);
});

test('a changed consultation from the same phone is delivered separately', async () => {
  let calls = 0;
  const handler = createHandler({ env, fetchImpl: async () => { calls++; return accepted(); } });
  await request(handler);
  await request(handler, { body: { ...valid, content: '다른 문의입니다.' } });
  assert.equal(calls, 2);
});

const { memoryStore, redisStore, checkStore } = require('../server/consult-limit.cjs');
test('production preflight uses isolated expiring probes and refuses missing or inconsistent counters', async () => {
  const run = memoryStore(Date.now);
  await checkStore({}, (keys, action, id, until) => {
    assert.ok(keys.every(key => key.startsWith('jw:{consult}:probe:')));
    assert.ok(until <= Date.now() + 120000);
    return run(keys, action, id, until);
  });
  await assert.rejects(checkStore({}), /counter check failed/);
  await assert.rejects(checkStore({}, async (_keys, _action, id) => ['reserved', id]), /counter check failed/);
});
const distinct = i => ({ ...valid, content: '가상 상담 ' + i });

test('hide usage until the third confirmation, stop at ten, reset at Seoul midnight', async () => {
  let time = Date.parse('2026-12-23T14:59:30Z'), sent = 0;
  const handler = createHandler({ env, now: () => time, fetchImpl: async () => { sent++; return accepted(); } });
  for (let n = 1; n <= 10; n++) {
    const { body } = await request(handler, { body: distinct(n) });
    assert.equal(body.ok, true);
    assert.deepEqual(body.usage, n < 3 ? undefined : { count: n, until: Date.parse('2026-12-23T15:00:00Z') });
  }
  const blocked = await request(handler, { body: distinct(11) });
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.body.error, 'daily_limit');
  assert.equal(blocked.headers['retry-after'], '30');
  assert.equal(sent, 10);
  time += 30000;
  const next = await request(handler, { body: distinct(11) });
  assert.equal(next.body.ok, true);
  assert.equal(next.body.usage, undefined);
  assert.equal(sent, 11);
});

test('multiple servers share the phone limit across IPs and the IP limit across phones', async () => {
  for (const rotatePhone of [true, false]) {
    let sent = 0;
    const store = memoryStore(Date.now);
    const limit = rotatePhone ? 30 : 10;
    const responses = await Promise.all(Array.from({ length: limit + 8 }, (_, i) => {
      const handler = createHandler({ env: { ...env, VERCEL: '1' }, store,
        fetchImpl: async () => { sent++; await delay(3); return accepted(); } });
      return request(handler, { body: { ...distinct(i), phone: rotatePhone ? '0100000000' + (i%5) : i%2 ? valid.phone : '010-0000-0000' },
        headers: { 'x-vercel-forwarded-for': '192.0.2.' + (rotatePhone ? 1 : i) } });
    }));
    assert.equal(sent, limit);
    assert.equal(responses.filter(r => r.statusCode === 200).length, limit);
    assert.equal(responses.filter(r => r.statusCode === 429).length, 8);
  }
});

test('a failed delivery releases its slot and cross-instance duplicates keep one receipt', async () => {
  let sent = 0;
  const store = memoryStore(Date.now);
  const next = () => createHandler({ env, store, fetchImpl: async () => sent++ ? accepted() : { ok:false } });
  assert.equal((await request(next(), { body: distinct(0) })).statusCode, 502);
  const first = await request(next());
  const duplicate = await request(next());
  assert.deepEqual(duplicate.body, { ...first.body, repeated: true });
  for (let i = 1; i <= 9; i++) assert.equal((await request(next(), { body: distinct(i) })).statusCode, 200);
  assert.equal((await request(next(), { body: distinct(10) })).statusCode, 429);
  assert.equal(sent, 11);
});

test('no delivery when production counters are missing or unreachable', async () => {
  let sent = 0;
  for (const store of [undefined, async () => { throw Error('offline'); }]) {
    const handler = createHandler({ env: { ...env, VERCEL: '1' }, store, fetchImpl: async () => { sent++; return accepted(); } });
    const res = await request(handler, { headers: { 'x-vercel-forwarded-for': '192.0.2.1' } });
    assert.equal(res.statusCode, 503);
  }
  assert.equal(sent, 0);
});

test('counter service receives no plain phone, address, content or notification credential', async () => {
  const commands = [];
  const store = redisStore({ KV_REST_API_URL:'https://example.test', KV_REST_API_TOKEN:'fake' }, async (_, opts) => {
    const args = JSON.parse(opts.body);
    commands.push(args);
    return { ok:true, json:async () => ({ result: [args[6] === 'reserve' ? 'reserved' : 'done', args[7], 1] }) };
  });
  const res = await request(createHandler({env,store,fetchImpl:async () => accepted()}));
  assert.equal(res.statusCode,200);
  assert.equal(commands.length,2);
  for (const word of [valid.phone,valid.content,'127.0.0.1',env.CONSULT_TELEGRAM_BOT_TOKEN]) {
    assert(!JSON.stringify(commands).includes(word));
  }
});

test('the 31st confirmed submission from one network is blocked without disclosing a phone count', async () => {
  let time = Date.parse('2026-12-23T14:00:00Z'), sent = 0;
  const handler = createHandler({ env: { ...env, VERCEL: '1' }, now: () => time,
    store: memoryStore(() => time), fetchImpl: async () => { sent++; return accepted(); } });
  const submit = (i, ip = '192.0.2.11') => request(handler, {
    body: { ...distinct(i), phone: '0100000000' + (i % 5) }, headers: { 'x-vercel-forwarded-for': ip },
  });
  for (let i = 0; i < 30; i++) {
    const { body, statusCode } = await submit(i);
    assert.equal(statusCode, 200);
    if (i < 10) assert.equal(body.usage, undefined);
    else assert.equal(body.usage.count, 1 + Math.floor(i / 5));
  }
  const blocked = await submit(30);
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.body.error, 'network_limit');
  assert.equal(blocked.body.usage, undefined);
  assert.equal(blocked.headers['retry-after'], '3600');
  assert.equal(sent, 30);
  assert.equal((await submit(30, '192.0.2.12')).statusCode, 200);
  time = Date.parse('2026-12-23T15:00:00Z');
  assert.equal((await submit(31)).statusCode, 200);
  assert.equal(sent, 32);
});

test('same text is delivered once for 120 seconds without consuming an extra slot', async () => {
  let time = Date.parse('2026-12-23T06:00:00Z'), sent = 0;
  const handler = createHandler({ env, now: () => time, fetchImpl: async () => { sent++; return accepted(); } });
  const first = await request(handler);
  time += 119999;
  const same = await request(handler);
  assert.equal(same.body.id, first.body.id);
  assert.equal(same.body.repeated, true);
  assert.equal(sent, 1);
  time++;
  const second = await request(handler);
  assert.equal(second.body.usage, undefined);
  assert.notEqual(second.body.id, first.body.id);
  assert.equal(sent, 2);
});
