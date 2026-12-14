'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContent } = require('../server/content.cjs');
const { createSiteHandler } = require('../server/site.cjs');
const pages = require('../server/generated/pages.json');
const env = { SITE_URL: 'https://www.jinwonlaw.co.kr', SITE_INDEXABLE: 'true' };
const item = (n, category = 'traffic') => ({ slug: 'column-' + n, title: '확인할 자료 ' + n, category, author: '법률사무소 진원', excerpt: '확인할 자료를 정리합니다.', body: '## 준비 자료\n\n기록과 사실관계를 확인합니다.', publishedAt: `2026-12-${String(n).padStart(2, '0')}T01:00:00.000Z`, modifiedAt: `2026-12-${String(n).padStart(2, '0')}T01:00:00.000Z` });
const response = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

test('simultaneous public reads share only the pending request, never a completed article snapshot', async () => {
  let calls = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const service = createContent({ fetchImpl: async () => { calls++; await gate; return response({ ...item(1), title: '현재 원고 ' + calls }); } });
  const reads = [service.detail('column-1'), service.detail('column-1'), service.detail('column-1')];
  assert.equal(calls, 1);
  release();
  assert.ok((await Promise.all(reads)).every(article => article.title === '현재 원고 1'));
  assert.equal((await service.detail('column-1')).title, '현재 원고 2');
  assert.equal(calls, 2);
});

test('failed shared requests are removed so the next read can recover', async () => {
  let calls = 0;
  const service = createContent({ fetchImpl: async () => { if (++calls === 1) throw new Error('temporary outage'); return response(item(1)); } });
  const results = await Promise.allSettled([service.detail('column-1'), service.detail('column-1')]);
  assert.ok(results.every(result => result.status === 'rejected'));
  assert.equal((await service.detail('column-1')).slug, 'column-1');
  assert.equal(calls, 2);
});

test('a short optional read is aborted without cancelling a normal shared-path request', async () => {
  let calls = 0, finish;
  const gate = new Promise(resolve => { finish = resolve; });
  const keepAlive = setTimeout(() => {}, 1000);
  const service = createContent({ fetchImpl: async (_href, { signal }) => {
    calls++;
    await new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      gate.then(resolve);
    });
    return response({ items: [item(1)], page: 1, pageSize: 12, total: 1 });
  } });
  try {
    const normal = service.list(1, 'traffic');
    const optional = service.list(1, 'traffic', 10);
    await assert.rejects(optional, { name: 'TimeoutError' });
    finish();
    assert.equal((await normal).items[0].slug, 'column-1');
    assert.equal(calls, 2);
  } finally { clearTimeout(keepAlive); }
});

test('RSS loads pages and details with bounded concurrency and excludes a withdrawn article', async () => {
  const articles = Array.from({ length: 29 }, (_, i) => item(i + 1));
  const active = { list: 0, detail: 0 }, peak = { list: 0, detail: 0 };
  const service = createContent({ fetchImpl: async href => {
    const url = new URL(href), detail = /\/public\//.test(url.pathname), kind = detail ? 'detail' : 'list';
    active[kind]++; peak[kind] = Math.max(peak[kind], active[kind]);
    await new Promise(resolve => setImmediate(resolve));
    active[kind]--;
    if (detail) {
      const slug = url.pathname.split('/').at(-1);
      return slug === 'column-10' ? new Response('', { status: 404 }) : response(articles.find(article => article.slug === slug));
    }
    const page = Number(url.searchParams.get('page')), pageSize = 4;
    return response({ items: articles.slice((page - 1) * pageSize, page * pageSize), total: articles.length, page, pageSize });
  } });
  const feed = await service.feed(50);
  assert.equal(feed.length, 28);
  assert.ok(!feed.some(article => article.slug === 'column-10'));
  assert.equal(feed[0].slug, 'column-29');
  assert.equal(feed.at(-1).slug, 'column-1');
  assert.ok(peak.list > 1 && peak.list <= 5);
  assert.ok(peak.detail > 1 && peak.detail <= 5);
});

test('RSS stops assigning new detail requests after an upstream failure', async () => {
  const articles = Array.from({ length: 20 }, (_, i) => item(i + 1));
  let calls = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const service = createContent({ fetchImpl: async href => {
    const slug = new URL(href).pathname.split('/').at(-1);
    if (slug === 'public') return response({ items: articles, total: 20, page: 1, pageSize: 20 });
    calls++;
    if (slug === 'column-1') return new Response('', { status: 500 });
    await gate;
    return response(articles.find(article => article.slug === slug));
  } });
  await assert.rejects(service.feed(), /COLUMN_SERVICE_UNAVAILABLE/);
  assert.equal(calls, 5);
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 5);
});

async function read(route, content) {
  let body; const res = { statusCode: 200, setHeader() {}, end(value) { body = value; } };
  await createSiteHandler({ env, pages, content })({ method: 'GET', url: route, headers: { host: 'www.jinwonlaw.co.kr' } }, res);
  return { body, status: res.statusCode };
}

test('related-list failure keeps the complete article and its category/language metadata', async () => {
  const result = await read('/columns/column-1', {
    detail: async () => item(1),
    list: async (page, category, timeoutMs) => {
      assert.equal(page, 1); assert.equal(category, 'traffic'); assert.equal(timeoutMs, 1200);
      throw new Error('optional read timed out');
    },
  });
  assert.equal(result.status, 200);
  assert.match(result.body, /기록과 사실관계를 확인합니다/);
  const graph = JSON.parse(result.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const article = graph.find(row => row['@type'] === 'Article');
  assert.equal(article.inLanguage, 'ko-KR'); assert.equal(article.articleSection, '교통사고');
});

test('member entities retain each published role and do not invent article review or employment', async () => {
  const { members } = await import('../build/data/members.mjs');
  for (const member of members) {
    const route = '/members/' + member.slug, result = await read(route, {});
    assert.equal(result.status, 200);
    const graph = JSON.parse(result.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    const profile = graph.find(row => row['@type'] === 'ProfilePage'), person = graph.find(row => row['@type'] === 'Person');
    assert.equal(person.name, member.name); assert.equal(person.jobTitle, member.role);
    assert.equal(profile.mainEntity['@id'], person['@id']);
    assert.equal(person.mainEntityOfPage['@id'], profile['@id']);
    assert.equal(person.image, env.SITE_URL + '/images/members/cut/' + member.slug + '-960.webp');
    assert.ok(!person.worksFor && !person.reviewedBy && !person.interactionStatistic);
  }
});

test('topic pages render current published column links and remain readable during an optional lookup outage', async () => {
  for (const category of ['traffic', 'industrial', 'insurance']) {
    let reads = 0;
    const result = await read('/ai/' + category, { list: async (_page, requestedCategory) => { reads++; assert.equal(requestedCategory, category); return { total: 2, items: [item(1, category), item(2, category)] }; } });
    assert.equal(result.status, 200); assert.equal(reads, 1);
    assert.match(result.body, /href="\/columns\/column-1"/); assert.match(result.body, /href="\/columns\/column-2"/);
    const outage = await read('/ai/' + category, { list: async () => { throw new Error('optional lookup unavailable'); } });
    assert.equal(outage.status, 200); assert.match(outage.body, /class="qa__item"/);
    assert.ok(!outage.body.includes('/columns/column-1'));
  }
});
