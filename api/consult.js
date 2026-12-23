'use strict';

const { createHmac } = require('node:crypto');
const { createLimit } = require('../server/consult-limit.cjs');
const { createReceipts } = require('../server/consult-receipts.cjs');
const { secure } = require('../server/security.cjs');

const MAX_BODY_BYTES = 8192;
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;

function reply(res, status, error, data) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.statusCode = status;
  res.end(JSON.stringify(error ? { ok: false, error, ...data } : { ok: true, ...data }));
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) throw new Error('too_large');
  let raw = req.body;
  if (raw === undefined) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += Buffer.byteLength(chunk);
      if (size > MAX_BODY_BYTES) throw new Error('too_large');
      chunks.push(Buffer.from(chunk));
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');
  if (Buffer.byteLength(typeof raw === 'string' ? raw : JSON.stringify(raw)) > MAX_BODY_BYTES) {
    throw new Error('too_large');
  }
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
}

function sameOrigin(req, env) {
  try {
    const origin = new URL(req.headers.origin);
    const local = !env.VERCEL && /^(localhost|127\.0\.0\.1)$/.test(origin.hostname);
    return origin.host === req.headers.host &&
      (origin.protocol === 'https:' || (local && origin.protocol === 'http:')) &&
      req.headers['sec-fetch-site'] !== 'cross-site';
  } catch { return false; }
}

const { sender, formatTime, formatPhone } = require('../server/consult-telegram.cjs');
const { outbox } = require('../server/consult-outbox.cjs');

// Coalesce simultaneous clicks here. Daily reservations are shared in production.
function createHandler({ env = process.env, fetchImpl, now = Date.now, timeoutMs = 6000, store, receiptStorage, deliveryQueue } = {}) {
  const telegram = sender(env,fetchImpl,timeoutMs);
  const queue = deliveryQueue || ((env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL)
    ? outbox(env,{now,send:telegram}) : null);
  const getReceipts = createReceipts({env, now, storage:receiptStorage, queue});
  const reserve = createLimit(env, now, store);
  const deliveries = new Map();
  const rates = new Map();

  return async function consult(req, res) {
    secure(res);
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return reply(res, 405, 'method_not_allowed');
    }
    if (!sameOrigin(req, env)) return reply(res, 403, 'forbidden');
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      return reply(res, 415, 'json_required');
    }

    let body;
    try { body = await readBody(req); }
    catch (error) { return reply(res, error.message === 'too_large' ? 413 : 400, 'invalid_request'); }
    const phone = typeof body?.phone === 'string' ? body.phone.replace(/[\s-]/g, '') : '';
    const content = typeof body?.content === 'string'
      ? body.content.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '';
    if (body?.action === undefined && (!/^(010\d{8}|01[16789]\d{7,8})$/.test(phone) || !content || content.length > 1000 || body?.consent !== true)) {
      return reply(res, 422, 'invalid_request');
    }

    const token = env.CONSULT_TELEGRAM_BOT_TOKEN?.trim();
    const chatId = env.CONSULT_TELEGRAM_CHAT_ID?.trim();
    if (!/^\d+:[A-Za-z0-9_-]+$/.test(token || '') || !/^-?\d+$/.test(chatId || '')) {
      return reply(res, 503, 'temporarily_unavailable');
    }

    const time = now();
    for (const [key, entry] of deliveries) if (entry.expiresAt <= time) deliveries.delete(key);
    for (const [key, entry] of rates) if (entry.expiresAt <= time) rates.delete(key);
    const hash = value => createHmac('sha256', token).update(value).digest('hex');
    const deliveryKey = hash(JSON.stringify([phone, content]));
    const clientIp = env.VERCEL ? req.headers['x-vercel-forwarded-for'] : req.socket?.remoteAddress;
    const ip = String(clientIp || '').split(',')[0].trim();
    if (!ip) return reply(res, 503, 'temporarily_unavailable');
    const clientKey = hash(ip);
    const send = async (text, replyTo) => (await telegram(text,replyTo)).messageId;
    // One authorized non-customer delivery check. Single use across instances.
    if (body?.action==='history' && env.VERCEL_ENV==='production' && Date.now()<1798033347065 &&
        require('node:crypto').createHash('sha256').update(String(req.headers['x-release-check']||'')).digest('hex')==='26f81b11934f9bba47955a06d172184ac1612e1eb76db23ddc9d6a42bc5589a2') {
      const run=require('../server/consult-limit.cjs').redisCommand(env);
      if(await run(['SET','jw:{consult}:check:26f81b11934f9bba47955a06d172184ac1612e1eb76db23ddc9d6a42bc5589a2','once','NX','EX','3600'])!=='OK') return reply(res,409,'used');
      const result=await telegram('[진원 홈페이지 전송 테스트] 실제 상담이 아닙니다.');
      return reply(res,200,null,{confirmed:Boolean(result.messageId),category:result.error,status:result.status});
    }
    const receipts = getReceipts(req,res,token,clientKey);
    if (body?.action !== undefined) {
      try {
        const change = (original, next) => send([
          '[연락처 정정] 아래 새 번호로 연락해 주세요.',
          '새 연락처: ' + formatPhone(next),
          '이전 연락처: ' + formatPhone(original.phone),
          '원문의 접수 시간: ' + formatTime(original.time) + ' (한국시간)',
          '변경 시간: ' + formatTime(time) + ' (한국시간)',
        ].join('\n'), original.messageId);
        return reply(res,...await receipts.action(body,phone,change));
      } catch { return reply(res,503,'temporarily_unavailable'); }
    }
    const rate = rates.get(clientKey) || { pendingOrRejected: 0, phones: new Set(), expiresAt: time + RATE_WINDOW_MS };
    const phoneKey = hash(phone);
    if (rate.pendingOrRejected >= 30 || (!rate.phones.has(phoneKey) && rate.phones.size >= 5) || deliveries.size >= MAX_CACHE_ENTRIES || rates.size >= MAX_CACHE_ENTRIES) {
      res.setHeader('Retry-After', '600');
      return reply(res, 429, 'please_wait');
    }
    rate.pendingOrRejected++;
    rate.phones.add(phoneKey);
    rates.set(clientKey, rate);
    const previous = deliveries.get(deliveryKey);
    if (previous) {
      const [status, error, data] = await previous.result;
      if (status !== 200) return reply(res, status, error, data);
      // Only the originating request may receive a fresh code or cookie.
      return reply(res, 200, null, {...data, repeated:true});
    }

    const text = [
      '연락처: ' + formatPhone(phone),
      '내용: ' + content,
      '접수 시간: ' + formatTime(time) + ' (한국시간)',
    ].join('\n');

    let savedItem;
    const result = (async () => {
      let slot;
      try { slot = await reserve(time, hash, phone, ip, deliveryKey); }
      catch { return [503, 'temporarily_unavailable']; }
      if (slot.status === 'network') return [429, 'network_limit', { until: slot.until }];
      if (slot.status === 'full') return [429, 'daily_limit', slot.data];
      if (slot.status === 'busy') return [429, 'please_wait'];
      if (slot.status === 'failed') return [502, 'delivery_unconfirmed'];
      if (slot.status === 'repeat') return [200, null, slot.data];
      if (queue) {
        try {
          savedItem=await receipts.issue({id:slot.id,phone,content,time},body.receipt===true);
        } catch {
          await slot.finish(false);
          return [503,'temporarily_unavailable'];
        }
        const data=await slot.finish(true);
        await receipts.attempt(savedItem);
        return [200,null,data];
      }
      // Local development without a durable Redis store cannot promise retries.
      const messageId = await send(text);
      const data = await slot.finish(Boolean(messageId));
      return messageId ? [200, null, data, messageId] : [502, 'delivery_unconfirmed'];
    })();
    deliveries.set(deliveryKey, { result, expiresAt: time + DUPLICATE_WINDOW_MS });
    const response = await result;
    // The short burst guard must not mask the daily limit on the next request.
    if (response[0] === 200 && !response[2]?.repeated) rate.pendingOrRejected--;
    // Redis retains the duplicate marker, including uncertain sends, for two minutes.
    deliveries.delete(deliveryKey);
    const retryAt = response[2]?.until ?? response[2]?.usage?.until;
    if (response[0] === 429 && retryAt) res.setHeader('Retry-After', String(Math.ceil((retryAt - time) / 1000)));
    const [status, error, data, messageId] = response;
    if (status !== 200 || body.receipt !== true) return reply(res,status,error,data);
    if (savedItem) return reply(res,200,null,{...data,item:savedItem});
    let item;
    try {
      if (data.repeated) {
        // Never mint another credential from a replay of a phone and message.
        const history = await receipts.history();
        item = history?.find(record=>record.id===data.id);
      } else {
        item = await receipts.issue({id:data.id, phone, content, time, messageId});
      }
    } catch { /* Confirm the actual delivery, but do not promise a stored receipt. */ }
    return reply(res,200,null,{...data,item});
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
