'use strict';

const { createHmac } = require('node:crypto');
const { secure } = require('../server/security.cjs');

const MAX_BODY_BYTES = 8192;
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;

function reply(res, status, error) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.statusCode = status;
  res.end(JSON.stringify(error ? { ok: false, error } : { ok: true }));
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

// Each warm function instance shares these short-lived guards. They are not a
// durable queue/database; an unconfirmed delivery must never be reported as saved.
function createHandler({ env = process.env, fetchImpl = (...args) => fetch(...args), now = Date.now, timeoutMs = 8000 } = {}) {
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
    if (!/^(010\d{8}|01[16789]\d{7,8})$/.test(phone) || !content || content.length > 1000 || body?.consent !== true) {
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
    const previous = deliveries.get(deliveryKey);
    if (previous) {
      const accepted = await previous.result;
      return reply(res, accepted ? 200 : 502, accepted ? undefined : 'delivery_unconfirmed');
    }

    // Vercel supplies this header; local development uses the socket address.
    const clientIp = env.VERCEL ? req.headers['x-vercel-forwarded-for'] || 'unknown' : req.socket?.remoteAddress || 'local';
    const clientKey = hash(String(clientIp).split(',')[0].trim());
    const rate = rates.get(clientKey) || { count: 0, expiresAt: time + RATE_WINDOW_MS };
    if (rate.count >= 5 || deliveries.size >= MAX_CACHE_ENTRIES || rates.size >= MAX_CACHE_ENTRIES) {
      res.setHeader('Retry-After', '600');
      return reply(res, 429, 'please_wait');
    }
    rate.count += 1;
    rates.set(clientKey, rate);

    const formattedPhone = phone.length === 11
      ? `${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}`
      : `${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}`;
    const receivedAt = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(new Date(time));
    const text = [
      `연락처: ${formattedPhone}`,
      `내용: ${content}`,
      `접수 시간: ${receivedAt} (한국시간)`,
    ].join('\n');

    const result = (async () => {
      try {
        const response = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        const data = await response.json();
        return response.ok && data.ok === true && Number.isInteger(data.result?.message_id) &&
          String(data.result?.chat?.id) === chatId;
      } catch {
        // Never log tokens, contact details, or a provider URL containing a token.
        return false;
      }
    })();
    deliveries.set(deliveryKey, { result, expiresAt: time + DUPLICATE_WINDOW_MS });
    const accepted = await result;
    // Keep failures briefly too: a network timeout may follow a successful send.
    return reply(res, accepted ? 200 : 502, accepted ? undefined : 'delivery_unconfirmed');
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
