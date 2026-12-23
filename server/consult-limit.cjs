'use strict';
const { randomUUID } = require('node:crypto');
const DAY = 86400000;
const SEOUL = 9 * 3600000;
const PHONE_MAX = 10;
const IP_MAX = 30;
const DUPLICATE_MS = 120000;

// One atomic reservation for both identifiers, shared by all function instances.
// Keep a provisional slot while sending. A rejected delivery releases both slots.
const SCRIPT = `
local phone, ip, duplicate = KEYS[1], KEYS[2], KEYS[3]
local action, id, untilMs, ttl = ARGV[1], ARGV[2], ARGV[3], ARGV[4]
local phoneMax, ipMax = tonumber(ARGV[5]), tonumber(ARGV[6])
local function count(key)
  local n = 0
  for _, v in ipairs(redis.call('HVALS', key)) do
    if v == 'ok' then n = n + 1 end
  end
  return n
end
local prev = redis.call('GET', duplicate)
if action == 'reserve' then
  if prev then
    if prev == 'failed' then return {'failed'} end
    if string.sub(prev,1,3) == 'ok:' then return {'repeat',string.sub(prev,4),count(phone)} end
    return {'busy'}
  end
  local phones, addresses = redis.call('HLEN', phone), redis.call('HLEN', ip)
  if phones >= phoneMax or addresses >= ipMax then
    if count(phone) >= phoneMax then return {'full'} end
    if count(ip) >= ipMax then return {'network'} end
    return {'busy'}
  end
  for _, key in ipairs({phone,ip}) do
    redis.call('HSET',key,id,'pending')
    redis.call('PEXPIREAT',key,untilMs)
  end
  redis.call('SET',duplicate,id,'PX',ttl)
  return {'reserved',id}
end
if prev ~= id then return {'stale'} end
for _, key in ipairs({phone,ip}) do
  if action == 'accept' then
    if redis.call('HEXISTS',key,id) == 1 then redis.call('HSET',key,id,'ok') end
  else redis.call('HDEL',key,id) end
end
redis.call('SET',duplicate,action == 'accept' and 'ok:'..id or 'failed','PX',ttl)
return {'done',id,count(phone)}
`;

function redisCommand(env, request = fetch) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_URL ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN;
  return async command => {
    if (!url || !token || new URL(url).protocol !== 'https:') throw Error('unavailable');
    const response = await request(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (!response.ok) throw Error('unavailable');
    const { result, error } = await response.json();
    if (error || result === undefined) throw Error('unavailable');
    return result;
  };
}
function redisStore(env, request) {
  const run = redisCommand(env, request);
  return async (keys, action, id, until) => {
    const result = await run(['EVAL', SCRIPT, '3', ...keys, action, id, String(until), String(DUPLICATE_MS), String(PHONE_MAX), String(IP_MAX)]);
    if (!Array.isArray(result)) throw Error('unavailable');
    return result;
  };
}

// Single-process development and tests only. Never a fallback after a Redis error.
function memoryStore(now) {
  const entries = new Map();
  return ([phone, ip, duplicate], action, id, until) => {
    const time = now();
    for (const [key, value] of entries) if (value.until <= time) entries.delete(key);
    const buckets = [phone, ip].map(key => entries.get(key)?.data || new Map());
    const count = bucket => [...bucket.values()].filter(Boolean).length;
    const previous = entries.get(duplicate);
    if (action === 'reserve') {
      if (previous) return [previous.state, previous.id, count(buckets[0])];
      if (count(buckets[0]) >= PHONE_MAX) return ['full'];
      if (count(buckets[1]) >= IP_MAX) return ['network'];
      if (buckets[0].size >= PHONE_MAX || buckets[1].size >= IP_MAX || entries.size > 10000) return ['busy'];
      for (const [i, key] of [phone, ip].entries()) {
        buckets[i].set(id, false);
        entries.set(key, { data: buckets[i], until });
      }
      entries.set(duplicate, { state: 'busy', id, until: time + DUPLICATE_MS });
      return ['reserved', id];
    }
    if (previous?.id !== id) return ['stale'];
    for (const bucket of buckets) {
      if (action === 'accept') bucket.set(id, true);
      else bucket.delete(id);
    }
    entries.set(duplicate, { state: action === 'accept' ? 'repeat' : 'failed', id, until: time + DUPLICATE_MS });
    return ['done', id, count(buckets[0])];
  };
}

function createLimit(env, now, store) {
  const shared = env.VERCEL || env.NODE_ENV === 'production' || env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const run = store || (shared ? redisStore(env) : memoryStore(now));
  return async function reserve(time, hash, phone, ip, fingerprint) {
    const day = Math.floor((time + SEOUL) / DAY);
    const until = (day + 1) * DAY - SEOUL;
    const prefix = 'jw:{consult}:' + day + ':';
    const keys = [prefix + hash('p:' + day + ':' + phone), prefix + hash('i:' + day + ':' + ip),
      'jw:{consult}:dup:' + fingerprint];
    const id = randomUUID();
    const [status, existing, count] = await run(keys, 'reserve', id, until);
    const receipt = (receiptId, n) => ({ id: receiptId, ...(n >= 3 ? { usage: { count: n, until } } : {}) });
    if (status === 'repeat') return { status, data: { ...receipt(existing, count), repeated: true } };
    if (status === 'network') return { status, until };
    if (status === 'full') return { status, data: { usage: { count: PHONE_MAX, until } } };
    if (status !== 'reserved' || existing !== id) return { status: status === 'failed' ? 'failed' : 'busy' };
    return { status, id, async finish(ok) {
      // Do not turn an already confirmed notification into a retry on a store timeout.
      try {
        const [, , n] = await run(keys, ok ? 'accept' : 'release', id, until);
        return receipt(id, n);
      } catch { return { id }; }
    } };
  };
}
// Exercise the same commands used by the form, without real identifiers or notifications.
async function checkStore(env, run = redisStore(env)) {
  const id = randomUUID();
  const keys = ['phone', 'ip', 'dup'].map(kind => 'jw:{consult}:probe:' + id + ':' + kind);
  const until = Date.now() + DUPLICATE_MS;
  try {
    const [state, reserved] = await run(keys, 'reserve', id, until);
    if (state !== 'reserved' || reserved !== id) throw Error();
    const [done, saved, count] = await run(keys, 'accept', id, until);
    if (done !== 'done' || saved !== id || count !== 1) throw Error();
    const [repeat, previous, seen] = await run(keys, 'reserve', randomUUID(), until);
    if (repeat !== 'repeat' || previous !== id || seen !== 1) throw Error();
  } catch {
    throw Error('Consultation counter check failed. Verify the production Redis connection and script permissions.');
  }
}
module.exports = { createLimit, redisCommand, redisStore, memoryStore, checkStore };
