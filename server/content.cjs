'use strict';
const { CATEGORIES } = require('./seo.cjs');
const { present } = require('./column-tools.cjs');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_RESPONSE = 6 * 1024 * 1024;
function validSlug(value) { return typeof value === 'string' && value.length <= 160 && SLUG.test(value); }
function text(value, max = 2000) { return typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : ''; }
function validDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)); }
function normalize(article, detail = false) {
  if (!article || !validSlug(article.slug) || !text(article.title) || !Object.hasOwn(CATEGORIES, article.category) || !validDate(article.publishedAt) || !validDate(article.modifiedAt) || (detail && typeof article.body !== 'string')) throw new Error('INVALID_COLUMN_DATA');
  if (detail && article.body.length > 200000) throw new Error('COLUMN_TOO_LARGE');
  // HQ currently accepts four categories. Partition only its public general
  // rows, using the same stable label on cards, articles, feeds and listings.
  const isProperty = article.category === 'general' && (article.slug.startsWith('property-') ||
    /재개발|재건축|정비사업|점유이전금지|명도(?:소송|분쟁|절차|집행|가처분)|부동산인도|건물인도/.test(article.title.replace(/\s+/g, '')));
  return { ...article, category: isProperty ? 'property' : article.category, title: text(article.title, 500), excerpt: text(article.excerpt), author: text(article.author, 200) || '법률사무소 진원',
    seoTitle: text(article.seoTitle, 500), seoDescription: text(article.seoDescription), cardTitle: text(article.cardTitle, 150), cardSubtitle: text(article.cardSubtitle, 250),
    ...(detail ? { body: text(article.body, 200000) } : {}),
    bodyImages: Array.isArray(article.bodyImages) ? article.bodyImages.slice(0, 12).filter(p => p && Number.isInteger(p.afterHeading) && p.afterHeading > 0 && p.afterHeading <= 100).map(p => ({ afterHeading: p.afterHeading, src: text(p.src, 300), alt: text(p.alt, 500), caption: text(p.caption, 1000) })) : [] };
}
function createContent({ env = process.env, fetchImpl = (...args) => fetch(...args) } = {}) {
  const base = new URL(env.HQ_CONTENT_ORIGIN || 'https://jinwon-marketing-hq.vercel.app');
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) throw new Error('INVALID_CONTENT_ORIGIN');
  const pending = new Map();
  async function fetchRead(path, allowMissing = false, timeoutMs = 10000) {
    const res = await fetchImpl(base.origin + '/api/columns' + path, { redirect: 'error', signal: AbortSignal.timeout(timeoutMs), headers: { Accept: 'application/json' } });
    if (allowMissing && res.status === 404) return null;
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('COLUMN_SERVICE_UNAVAILABLE');
    if (Number(res.headers.get('content-length')) > MAX_RESPONSE) throw new Error('CONTENT_RESPONSE_TOO_LARGE');
    const reader = res.body.getReader(), chunks = []; let size = 0;
    try { for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX_RESPONSE) { await reader.cancel(); throw new Error('CONTENT_RESPONSE_TOO_LARGE'); } chunks.push(Buffer.from(value)); } }
    finally { reader.releaseLock(); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  function read(path, allowMissing = false, timeoutMs = 10000) {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 10000) throw new Error('INVALID_CONTENT_TIMEOUT');
    const key = path + ':' + allowMissing + ':' + timeoutMs;
    if (pending.has(key)) return pending.get(key);
    const result = fetchRead(path, allowMissing, timeoutMs);
    pending.set(key, result);
    const clear = () => { if (pending.get(key) === result) pending.delete(key); };
    result.then(clear, clear);
    return result;
  }
  async function mapLimit(items, work, limit = 5) {
    const results = new Array(items.length); let next = 0, stopped = false;
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (!stopped) {
        const index = next++; if (index >= items.length) break;
        try { results[index] = await work(items[index]); }
        catch (error) { stopped = true; throw error; }
      }
    }));
    return results;
  }
  async function upstreamPage(page, category, timeoutMs) {
    const data = await read(`/public?page=${page}&category=${encodeURIComponent(category)}`, false, timeoutMs);
    if (!Array.isArray(data?.items) || !Number.isInteger(data.total) || data.total < 0 || data.total > 50000 || !Number.isInteger(data.pageSize) || data.pageSize < 1 || data.pageSize > 100 || data.page !== page || data.items.length > data.pageSize) throw new Error('INVALID_COLUMN_LIST');
    const items = data.items.map(item => present(normalize(item)));
    if (data.total > 0 && page <= Math.ceil(data.total / data.pageSize) && !items.length) throw new Error('INCOMPLETE_COLUMN_LIST');
    if (new Set(items.map(item => item.slug)).size !== items.length || data.items.some(item => category && item.category !== category)) throw new Error('INVALID_COLUMN_LIST');
    return { ...data, items };
  }
  async function list(page = 1, category = '', timeoutMs = 10000) {
    if (!Number.isInteger(page) || page < 1 || page > 5000 || (category && !Object.hasOwn(CATEGORIES, category))) throw new Error('INVALID_COLUMN_QUERY');
    if (category !== 'property' && category !== 'general') return upstreamPage(page, category, timeoutMs);
    // Filter before pagination. Only these two filters need extra pages, and
    // they share one request deadline instead of renewing it for each page.
    const end = Date.now() + timeoutMs;
    const first = await upstreamPage(1, 'general', timeoutMs);
    const { pageSize } = first;
    const count = Math.ceil(first.total / pageSize);
    if (count > 4000) throw new Error('INVALID_COLUMN_LIST');
    const rest = await mapLimit(Array.from({ length: Math.max(0, count - 1) }, (_, i) => i + 2),
      n => upstreamPage(n, 'general', end - Date.now()));
    const rows = [first, ...rest].flatMap(p => p.items).filter(row => row.category === category);
    const unique = [...new Map(rows.map(row => [row.slug, row])).values()];
    return { items: unique.slice((page - 1) * pageSize, page * pageSize), pageSize, page, total: unique.length };
  }
  async function detail(slug) {
    if (!validSlug(slug)) return null;
    const data = await read('/public/' + encodeURIComponent(slug), true);
    if (data === null) return null;
    const article = normalize(data, true);
    if (article.slug !== slug) throw new Error('COLUMN_SLUG_MISMATCH');
    return present(article);
  }
  async function manifest(timeoutMs = 10000) {
    const data = await read('/sitemap', false, timeoutMs);
    if (!Array.isArray(data) || data.length > 50000 || data.some(item => !validSlug(item.slug) || !validDate(item.modifiedAt)) || new Set(data.map(item => item.slug)).size !== data.length) throw new Error('INVALID_COLUMN_MANIFEST');
    return data.map(({ slug, modifiedAt }) => ({ slug, modifiedAt }));
  }
  async function latest(limit = 50) {
    const first = await list();
    const target = Math.min(limit, first.total);
    const pageNumbers = Array.from({ length: Math.max(0, Math.ceil(target / first.pageSize) - 1) }, (_, i) => i + 2);
    const following = await mapLimit(pageNumbers, page => list(page));
    if (following.some(page => !page.items.length)) throw new Error('INCOMPLETE_COLUMN_LIST');
    return { total: first.total, items: [...first.items, ...following.flatMap(page => page.items)].slice(0, limit) };
  }
  async function feed(limit = 50) {
    const { items } = await latest(limit);
    const articles = await mapLimit(items, item => detail(item.slug));
    return articles.filter(Boolean).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)); // withdrawn between list and detail
  }
  return { list, detail, manifest, latest, feed };
}
module.exports = { createContent, normalize, validSlug, validDate };
