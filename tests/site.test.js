'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSiteHandler } = require('../server/site.cjs');
const { createContent } = require('../server/content.cjs');
const { renderMarkdown } = require('../server/markdown.cjs');
const { renderCard } = require('../server/card.cjs');
const render = require('../server/render.cjs');
const pages = require('../server/generated/pages.json');
const fs = require('node:fs');
const { XMLValidator } = require('fast-xml-parser');
const { getTransformedRoutes } = require('@vercel/routing-utils');
const { spawnSync } = require('node:child_process');
const env = { SITE_URL: 'https://www.jinwonlaw.co.kr', SITE_INDEXABLE: 'true' };
const baseArticle = { id: 'test', slug: 'test-column', category: 'traffic', author: '법률사무소 진원', title: '교통사고 자료 확인', excerpt: '자료와 사실관계를 먼저 확인합니다.', seoTitle: '교통사고 자료 확인 방법', seoDescription: '사고 이후 확인할 자료와 상담 준비 순서를 설명합니다.', publishedAt: '2026-12-01T01:00:00.000Z', modifiedAt: '2026-12-05T02:00:00.000Z', body: '먼저 사실관계를 확인하세요.\n\n## 준비할 자료\n\n| 자료 | 확인 |\n|---|---|\n| 사고 기록 | 날짜 |\n\n[공식 자료](https://www.law.go.kr/)\n\n## 자주 묻는 질문\n\n### 바로 결론이 나나요?\n\n아니요. 구체적인 자료를 확인합니다.', bodyImages: [] };
function source(articles = [baseArticle]) {
  return { list: async (page = 1, category = '') => { const list = articles.filter(a => !category || a.category === category); return { items: list.slice((page - 1) * 12, page * 12), total: list.length, page, pageSize: 12 }; },
    detail: async slug => articles.find(a => a.slug === slug) || null,
    manifest: async () => articles.map(({ slug, modifiedAt }) => ({ slug, modifiedAt })),
    latest: async limit => ({ total: articles.length, items: articles.slice(0, limit) }), feed: async limit => articles.slice(0, limit) };
}
async function request(handler, url, host = 'www.jinwonlaw.co.kr', method = 'GET') {
  const headers = {}; let body;
  const response = { statusCode: 200, setHeader: (name, value) => { headers[name.toLowerCase()] = value; }, end: value => { body = value; } };
  await handler({ url, method, headers: { host } }, response);
  return { status: response.statusCode, headers, body };
}
function handler(content = source(), settings = env) { return createSiteHandler({ content, pages, env: settings }); }

test('legal evidence step links to the published twelve-type worksheet only for its reviewed edition', async () => {
  const slug = 'traffic-ten-vs-twelve-major-violations';
  const modifiedAt = require('../server/column-guides.json')[slug].edition;
  const { status, body } = await request(handler(source([{ slug, modifiedAt }])), '/legal');
  assert.equal(status, 200);
  const anchor = `href="/columns/${slug}#section-1"`;
  assert.equal(body.split(anchor).length, 2);
  const step = body.split('<h3>증거 수집 및 법리 검토</h3>')[1].split('</li>')[0];
  assert.ok(step.includes(anchor) && step.includes('12대중과실 유형별 확인 자료 보기'));
  assert.ok(step.includes('정지선을 지난 순간'));
  for (const content of [source([]), source([{ slug, modifiedAt: '2026-12-01T00:00:00.000Z' }]),
    { manifest: async () => { throw new Error('HQ offline'); } }]) {
    const fallback = await request(handler(content), '/legal');
    assert.equal(fallback.status, 200);
    assert.ok(fallback.body.includes('증거 수집 및 법리 검토'));
    assert.ok(!fallback.body.includes(slug) && !fallback.body.includes('정지선을 지난 순간'));
    assert.ok(!fallback.body.includes('<!-- LEGAL-EVIDENCE -->'));
  }
});

test('home keeps traffic first, with six accessible links and no script required to find real estate', async () => {
  const home = (await request(handler(), '/')).body;
  const selector = home.match(/<nav class="area-tabs"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...selector.matchAll(/data-area="([^"]+)"/g)].map(m => m[1]),
    ['traffic', 'industrial', 'insurance', 'criminal', 'redevelopment', 'eviction']);
  assert.match(selector, /data-area="traffic" aria-current="true"/);
  assert.match(home, /진실의 근원에서,/);
  assert.match(home, /최선의 결과를 만듭니다/);
  const practice = (await request(handler(), '/practice')).body;
  assert.ok(practice.indexOf('id="traffic"') < practice.indexOf('class="property-entry"'));
  for (const slug of ['real-estate', 'redevelopment', 'eviction']) {
    for (const body of [home, practice]) assert.ok(body.includes('href="/practice/' + slug + '"'));
  }
});

test('both property fields expose full decks and deep links from the home and practice pages', async () => {
  const site = handler();
  const home = (await request(site, '/')).body;
  const practice = (await request(site, '/practice')).body;
  for (const [key, sections] of Object.entries({
    redevelopment: ['allocation', 'valuation', 'tenant', 'assembly', 'residents'],
    eviction: ['complaint', 'injunction', 'deposit', 'enforcement', 'response'],
  })) {
    const path = '/practice/' + key;
    const detail = (await request(site, path)).body;
    const homeDeck = home.split('id="preview-' + key + '"')[1].split('</article>')[0];
    const practiceDeck = practice.split('id="' + key + '"')[1].split('</section>')[0];
    for (const deck of [homeDeck, practiceDeck]) {
      assert.equal((deck.match(/\bwork-card reveal\b/g) || []).length, 4);
      assert.equal((deck.match(/\bwork-action reveal\b/g) || []).length, 1);
      assert.ok(deck.split('<div class="bento__grid">')[0].includes('href="' + path + '#' + sections.at(-1) + '"'));
      assert.ok(deck.includes('src="/images/practice/' + key + '.webp"'));
      assert.match(deck, /예시 이미지/);
      for (const id of [...sections, 'documents', 'consult']) {
        assert.ok(deck.includes('href="' + path + '#' + id + '"'), path + '#' + id);
        assert.equal(detail.split('id="' + id + '"').length, 2, path + '#' + id);
      }
    }
    assert.ok(fs.existsSync('public/images/practice/' + key + '.webp'));
  }
});

test('property pages have canonical URLs, valid references, share images and a preview index guard', async () => {
  const site = handler();
  const sitemap = (await request(site, '/sitemap.xml')).body;
  const config = require('../vercel.json');
  const titles = new Set(), descriptions = new Set();
  for (const slug of ['real-estate', 'redevelopment', 'eviction']) {
    const route = '/practice/' + slug;
    const url = env.SITE_URL + route;
    const { body, status, headers } = await request(site, route + '?utm_source=test');
    assert.equal(status, 200);
    assert.match(headers['x-robots-tag'], /^index,/);
    assert.equal((body.match(/<h1\b/g) || []).length, 1);
    assert.ok(body.includes(`rel="canonical" href="${url}"`));
    assert.ok(body.includes(`property="og:url" content="${url}"`));
    assert.ok(body.includes(`property="og:image" content="${env.SITE_URL}/images/property/${slug}.png"`));
    assert.match(body, /id="consultForm"[\s\S]*?id="consultHistory"[\s\S]*?<\/form>[\s\S]*?class="consult__alt[\s\S]*?class="consult__steps/);
    assert.equal(body.split('src="/js/consult.js"').length, 2);
    assert.doesNotMatch(body, /data-key="traffic"|교통사고 맞춤 상담하기/);
    assert.ok(Buffer.byteLength(body) < 2000000);
    const graph = JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    const entity = kind => graph.find(n => n['@type'] === kind);
    assert.equal(entity('Service').provider['@id'], entity('LegalService')['@id']);
    assert.equal(entity('WebPage').mainEntity['@id'], entity('Service')['@id']);
    assert.equal(entity('BreadcrumbList').itemListElement.at(-1).item, url);
    assert.ok(entity('Service').serviceType.length >= 4);
    const card = fs.readFileSync('public/images/property/' + slug + '.png');
    assert.deepEqual([card.readUInt32BE(16),card.readUInt32BE(20)], [1200,630]);
    titles.add(entity('WebPage').name);
    descriptions.add(entity('WebPage').description);
    assert.equal(sitemap.split('<loc>' + url + '</loc>').length, 2);
    assert.equal((await request(site, route + '.html')).headers.location, route);
    assert.ok(config.rewrites.some(r => r.source === route && r.destination === '/api/site?route=' + route));
    const preview = await request(site, route, 'localhost:4173');
    assert.match(preview.headers['x-robots-tag'], /^noindex/);
    assert.match(preview.body, /name="robots" content="noindex, follow"/);
  }
  assert.equal(titles.size, 3);
  assert.equal(descriptions.size, 3);
  assert.equal((await request(site, '/practice/missing')).status, 404);
});

test('residents and owners can read guidance without the client bundle or HQ', async () => {
  const site = handler({});
  const hub = await request(site, '/practice/real-estate');
  for (const role of ['owner','tenant','lessor','project']) assert.ok(hub.body.includes('id="case-' + role + '"'));
  assert.ok(hub.body.includes('/practice/redevelopment#residents'));
  const {body} = await request(site, '/practice/redevelopment');
  assert.match(body, /id="residents"/);
  assert.match(body, /주거이전비/);
  assert.match(body, /분양신청서/);
  assert.match(body, /임대차계약서/);
  assert.match(body, /재건축사업에서의 매도청구/);
  const eviction = (await request(site, '/practice/eviction')).body;
  assert.match(eviction, /href="#response"/);
  assert.match(eviction, /건물 인도 소장/);
  assert.match(eviction, /점유이전금지가처분 결정문/);
});

test('property articles use public HQ general only and preserve page boundaries and other fields', async () => {
  const rows = [
    { ...baseArticle, category: 'general', slug: 'first', title: '재개발 이주 안내' },
    { ...baseArticle, category: 'general', slug: 'general', title: '일반 계약 상담' },
    { ...baseArticle, category: 'general', slug: 'second', title: '명도 소송 자료' },
    { ...baseArticle, category: 'general', slug: 'property-custom', title: '세입자 상담' },
  ];
  const client = createContent({fetchImpl: async url => {
    const u = new URL(url);
    const page = Number(u.searchParams.get('page'));
    const detail = rows.find(r => u.pathname.endsWith('/' + r.slug));
    if (!detail) assert.equal(u.searchParams.get('category'), 'general');
    return Response.json(detail || { page, pageSize: 2, total: rows.length, items: rows.slice(2 * page - 2, 2 * page) });
  }});
  const filtered = await client.list(1, 'property');
  assert.equal(filtered.total, 3);
  assert.deepEqual(filtered.items.map(r => r.slug), ['first', 'second']);
  assert.deepEqual((await client.list(2, 'property')).items.map(r => r.slug), ['property-custom']);
  assert.deepEqual((await client.list(1, 'general')).items.map(r => r.slug), ['general']);
  assert.equal((await client.detail('property-custom')).category, 'property');
  const index = await request(handler(client), '/columns?category=property');
  assert.equal(index.status, 200);
  assert.match(index.body, /부동산·도시정비 칼럼/);
  assert.match(index.body, /href="\/columns\/second"/);
  assert.doesNotMatch(index.body, /href="\/columns\/general"/);
  assert.match(index.headers['x-robots-tag'], /^noindex/);
  const empty = await request(handler(), '/columns?category=property');
  assert.ok(empty.body.includes('href="/practice/redevelopment"'));
  assert.ok(!empty.body.includes('href="/columns/test-column"'));
});

test('topic finder links all current columns in the first HTML with no extra detail requests', async () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ ...baseArticle, slug: 'entry-' + i, title: '질문 <' + i + '>', category: ['traffic','industrial','insurance'][i % 3] }));
  const data = source(rows), list = data.list, pagesRead = [];
  data.list = (...args) => { pagesRead.push(args); return list(...args); };
  data.detail = () => assert.fail('per-article read on index');
  const result = await request(handler(data), '/columns');
  assert.equal(result.status, 200);
  const nav = result.body.match(/<nav class="topic-finder"[^>]*>([\s\S]+?)<\/nav>/)[1];
  assert.equal((nav.match(/<details/g) || []).length, 3);
  assert.equal((nav.match(/<li>/g) || []).length, rows.length);
  for (const { slug } of rows) assert.ok(nav.includes('href="/columns/' + slug + '"'));
  assert.ok(nav.includes('질문 &lt;29&gt;'));
  assert.deepEqual(pagesRead, [[1, ''], [2, '', 1400], [3, '', 1400]]);
  const second = await request(handler(data), '/columns?page=2');
  assert.ok(!second.body.includes('class="topic-finder"'));
  assert.match(second.body, /<h1[^>]*>[^<]*2페이지/);
  const category = await request(handler(data), '/columns?category=traffic');
  assert.ok(!category.body.includes('class="topic-finder"'));
  assert.match(category.headers['x-robots-tag'], /^noindex/);
  assert.ok(!category.body.includes('/columns/entry-1"'));
});

test('optional index reads are bounded, deduplicate by slug and tolerate an unavailable next page', async () => {
  const { topicRows } = require('../server/column-guides.cjs');
  const calls = [], second = { ...baseArticle, slug: 'column-two' };
  const result = await topicRows({ list: async (page, category, ms) => {
    calls.push([page, ms]);
    if (page === 2) throw new Error('timeout');
    return { items: [baseArticle, second] };
  } }, { items: [baseArticle], pageSize: 12, total: 10000 });
  assert.deepEqual(calls, [[2, 1400], [3, 1400], [4, 1400]]);
  assert.deepEqual(result, [baseArticle, second]);
});

test('guide is bound to a public edition, points to the matching section and preserves first publication', async () => {
  const guides = require('../server/column-guides.json');
  const slug = 'industrial-accident-denial-appeal', guide = guides[slug];
  const entry = { ...baseArticle, slug, category: 'industrial', modifiedAt: guide.edition,
    body: '## 첫 질문\n\n자료입니다.\n\n## ' + guide.section + '\n\n구체적인 자료입니다.' };
  const site = handler(source([entry]));
  const result = await request(site, '/columns/' + slug);
  const revision = require('../server/column-guides.cjs').effectiveDate(entry);
  assert.match(result.body, /class="reading-note__link" href="#section-2"/);
  assert.ok(result.body.indexOf(guide.question) < result.body.indexOf('class="toc"'));
  assert.ok(result.body.includes(guide.answer));
  assert.ok(result.body.includes('"dateModified":"' + revision + '"'));
  assert.ok(result.body.includes('"datePublished":"' + entry.publishedAt + '"'));
  assert.ok((await request(site, '/columns')).body.includes(guide.question));
  assert.ok((await request(site, '/sitemap.xml')).body.includes('/columns/' + slug + '</loc><lastmod>' + revision));
  const feed = (await request(site, '/rss.xml')).body;
  assert.ok(feed.includes(guide.answer));
  assert.ok(feed.includes('<atom:updated>' + revision));
  assert.ok(feed.includes('<pubDate>' + new Date(entry.publishedAt).toUTCString()));
  const edited = handler(source([{ ...entry, modifiedAt: '2026-12-17T05:00:00.000Z' }]));
  for (const path of ['/columns', '/columns/' + slug, '/rss.xml', '/sitemap.xml']) {
    const { body } = await request(edited, path);
    assert.ok(!body.includes(guide.question) && !body.includes(revision));
  }
  const removed = handler(source([]));
  assert.equal((await request(removed, '/columns/' + slug)).status, 404);
  assert.ok(!(await request(removed, '/columns')).body.includes(slug));
});

test('article JSON-LD cites displayed public documents and allowed photos, never drafts or fake domains', async () => {
  const href = 'https://www.law.go.kr/doc?part=1&no=2';
  const row = { ...baseArticle, body: '## 안내\n\n[근거](' + href + ') [반복](' + href + ') [관련](/columns/other) [주의](https://go.kr.example.org/doc) [외부](https://example.org/a)\n\n## 다음 쟁점' };
  const { body } = await request(handler(source([row])), '/columns/test-column');
  const graph = JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const article = graph.find(item => item['@type'] === 'Article');
  assert.deepEqual(article.citation, [{ '@type': 'CreativeWork', url: href }]);
  assert.equal(article.url, env.SITE_URL + '/columns/test-column');
  assert.equal(article.abstract, row.excerpt);
  assert.equal(article.image.length, 2);
  assert.ok(article.image[1].endsWith('/images/columns/traffic-road.webp'));
  assert.ok(body.includes('href="https://www.law.go.kr/doc?part=1&amp;no=2"'));
  const plain = await request(handler(source([{ ...row, body: '글 본문' }])), '/columns/test-column');
  assert.doesNotMatch(plain.body, /"citation":/);
});
test('the collection points to a list that reflects only the articles shown on that page', async () => {
  const { body } = await request(handler(), '/columns');
  const graph = JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const list = graph.find(item => item['@type'] === 'ItemList');
  assert.equal(graph.find(item => item['@type'] === 'CollectionPage').mainEntity['@id'], list['@id']);
  assert.equal(list.numberOfItems, 1);
  assert.equal(list.itemListElement[0].url, env.SITE_URL + '/columns/test-column');
});
test('practice highlights a live edition only and tolerates a failed optional manifest', async () => {
  const slug = 'industrial-accident-denial-appeal';
  const { edition, question } = require('../server/column-guides.json')[slug];
  const recent = [{ ...baseArticle, slug: 'recent', category: 'industrial' }];
  const articles = source(recent);
  articles.manifest = async ms => {
    assert.equal(ms, 1200);
    return [{ slug, modifiedAt: edition }];
  };
  const pinned = await request(handler(articles), '/practice');
  assert.ok(pinned.body.includes(question));
  assert.ok(pinned.body.includes('/columns/recent'));
  articles.manifest = async () => { throw Error('not available'); };
  const fallback = await request(handler(articles), '/practice');
  assert.equal(fallback.status, 200);
  assert.ok(!fallback.body.includes(question) && fallback.body.includes('/columns/recent'));
});

test('practice links recent public articles in the correct area, with a working overview on failure', async () => {
  const articles = ['traffic','industrial','insurance'].map(category => ({ ...baseArticle, slug: category + '-entry', category, title: '자료 <예시> & 안내' }));
  const { body } = await request(handler(source(articles)), '/practice');
  for (const item of articles) assert.ok(body.includes('href="/columns/' + item.slug + '">자료 &lt;예시&gt; &amp; 안내</a>'));
  const down = await request(handler({list: async () => { throw Error('unavailable'); }}), '/practice');
  assert.equal(down.status, 200);
  assert.ok(down.body.includes('/columns?cat=traffic'));
  assert.ok(!down.body.includes('traffic-entry'));
});
test('related articles include older neighbours and avoid inline links and cross-category duplication', () => {
  const rows = ['a','b','c','d','e'].map(slug => ({ ...baseArticle, slug }));
  const article = { ...rows[2], body: '[참고](/columns/a)' };
  assert.deepEqual(render.relatedColumns(article, [{ ...rows[0], category: 'industrial', slug: 'other' }, ...rows]).map(r => r.slug), ['d','b']);
});
test('deployed pages use the multi-size firm icon and nonempty image alternatives', () => {
  const ico = fs.readFileSync('public/favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1);
  assert.deepEqual([ico[6], ico[22], ico[38]], [32,48,96]);
  for (const [route, page] of Object.entries(pages)) {
    assert.match(page.html, /rel="icon" href="\/favicon\.ico"/, route);
    for (const [img] of page.html.matchAll(/<img\b[^>]*>/g)) assert.match(img, /\balt="[^"]+"/, route + img.slice(0,80));
  }
});

test('published page templates and live articles retain the HQ phone tracker', async () => {
  for (const [route, page] of Object.entries(pages)) {
    assert.equal((page.html.match(/src="\/js\/phone-tracker\.js"/g) || []).length, 1, route);
  }
  const article = await request(handler(), '/columns/test-column');
  assert.match(article.body, /src="\/js\/phone-tracker\.js" defer/);
});

test('legacy consultation links preserve blog attribution when redirecting to the homepage', async () => {
  for (const [path, anchor] of [['/consult', 'consult'], ['/members', 'members'], ['/location', 'location']]) {
    const result = await request(handler(), path + '?utm_source=naver&jw_channel=BLOG_QUALITY');
    assert.equal(result.status, 308);
    assert.equal(result.headers.location, '/?utm_source=naver&jw_channel=BLOG_QUALITY#' + anchor);
  }
});
test('server boots when the host disables synchronous require of ESM dependencies', () => {
  const result = spawnSync(process.execPath, ['--no-experimental-require-module', '-e', 'require("./api/site.js")'], { cwd: process.cwd(), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
test('article HTML contains live body, unique metadata, Article dates and one H1 without JS', async () => {
  const result = await request(handler(), '/columns/test-column');
  assert.equal(result.status, 200);
  assert.equal((result.body.match(/<h1\b/g) || []).length, 1);
  assert.match(result.body, /<table>/);
  assert.match(result.body, /<link rel="canonical" href="https:\/\/www.jinwonlaw.co.kr\/columns\/test-column">/);
  assert.match(result.body, /property="og:type" content="article"/);
  assert.match(result.body, /2026-12-05T02:00:00.000Z/);
  assert.match(result.body, /<time datetime="2026-12-01T01:00:00.000Z">/);
  const graph = JSON.parse(result.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  assert.equal(graph.find(row => row['@type'] === 'Article').author['@id'], 'https://www.jinwonlaw.co.kr/#organization');
  assert.ok(!result.body.includes('reviewedBy'));
});
test('preview never indexes even when production flag is set', async () => {
  for (const host of ['localhost:4175', 'jinwon-web-re-design.vercel.app', 'www.jinwonlaw.co.kr.attacker.example']) {
    const result = await request(handler(), '/columns/test-column', host);
    assert.match(result.headers['x-robots-tag'], /^noindex/);
    assert.match(result.body, /name="robots" content="noindex, follow"/);
    assert.equal(result.headers['cache-control'], 'no-store');
  }
  const disabled = await request(handler(source(), { ...env, SITE_INDEXABLE: 'false' }), '/columns/test-column');
  assert.match(disabled.headers['x-robots-tag'], /^noindex/);
});
test('new article, edits and withdrawal reflect without a rebuild', async () => {
  const rows = [{ ...baseArticle }], h = handler(source(rows));
  rows.unshift({ ...baseArticle, slug: 'new-column', title: '새로 공개한 칼럼' });
  assert.match((await request(h, '/columns')).body, /새로 공개한 칼럼/);
  assert.match((await request(h, '/sitemap.xml')).body, /new-column/);
  rows[0].body = '수정된 본문';
  assert.match((await request(h, '/columns/new-column')).body, /수정된 본문/);
  rows.shift();
  assert.equal((await request(h, '/columns/new-column')).status, 404);
  assert.ok(!(await request(h, '/sitemap.xml')).body.includes('new-column'));
});
test('listing pagination stays crawlable and self canonical', async () => {
  const rows = Array.from({ length: 26 }, (_, i) => ({ ...baseArticle, slug: `test-${i}`, title: '글 ' + i }));
  const one = await request(handler(source(rows)), '/columns');
  assert.match(one.body, /rel="next" href="\/columns\?page=2"/);
  assert.match(one.body, /data-server-list/);
  const two = await request(handler(source(rows)), '/columns?page=2');
  assert.match(two.body, /canonical" href="https:\/\/www.jinwonlaw.co.kr\/columns\?page=2"/);
  assert.match(two.body, /test-23/);
  assert.equal((await request(handler(source(rows)), '/columns?page=4')).status, 404);
});
test('invalid slugs, categories and page inputs are rejected', async () => {
  for (const path of ['/columns/../../secret', '/columns/%2e%2e', '/columns/x/y', '/columns?category=unknown', '/columns?page=-1', '/columns?page=1e3', '/columns?page=5001']) assert.equal((await request(handler(), path)).status, 404, path);
});
test('backend outages produce retryable 503 and never an empty successful feed', async () => {
  const failed = Object.fromEntries(['list', 'detail', 'manifest', 'feed', 'latest'].map(key => [key, async () => { throw new Error('PRIVATE_INTERNAL_DETAIL'); }]));
  for (const path of ['/columns', '/columns/test-column', '/rss.xml', '/sitemap.xml']) {
    const result = await request(handler(failed), path);
    assert.equal(result.status, 503);
    assert.equal(result.headers['retry-after'], '60');
    assert.ok(!result.body.includes('PRIVATE_INTERNAL_DETAIL'));
    assert.equal(result.headers['cache-control'], 'no-store');
  }
});
test('RSS alias and canonical sitemap retain source publication and modification times', async () => {
  const rss = await request(handler(), '/rss.xml'), legacy = await request(handler(), '/columns/feed.xml');
  assert.equal(rss.status, 200); assert.equal(legacy.status, 200);
  assert.match(rss.body, /<rss version="2.0"/);
  assert.match(rss.body, /<pubDate>Tue, 01 Dec 2026 01:00:00 GMT<\/pubDate>/);
  assert.match(rss.body, /<atom:updated>2026-12-05T02:00:00.000Z<\/atom:updated>/);
  assert.match(rss.body, /&lt;table&gt;/);
  assert.match(rss.body, /https:\/\/www.jinwonlaw.co.kr\/images\/columns\//);
  const map = (await request(handler(), '/sitemap.xml')).body;
  assert.match(map, /<lastmod>2026-12-05T02:00:00.000Z<\/lastmod>/);
  assert.ok(!map.includes('/review/') && !map.includes('.html') && !map.includes('/ai/privacy'));
});
test('robots exposes sitemap only on enabled canonical host, allows Yeti and keeps API private', async () => {
  const result = await request(handler(), '/robots.txt');
  assert.match(result.body, /User-agent: Yeti\nAllow: \//);
  assert.match(result.body, /Disallow: \/api\//);
  assert.match(result.body, /Sitemap: https:\/\/www.jinwonlaw.co.kr\/sitemap.xml/);
  assert.ok(!(await request(handler(), '/robots.txt', 'preview.vercel.app')).body.includes('Sitemap:'));
});
test('server response provides CSP without unsafe-inline scripts and no frame embedding', async () => {
  const result = await request(handler(), '/columns');
  assert.match(result.headers['content-security-policy'], /script-src 'self';/);
  assert.match(result.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
  assert.equal(result.headers['x-frame-options'], 'DENY');
  assert.ok(!result.body.includes('<script>'));
});
test('raw HTML, event attributes, dangerous links and arbitrary images cannot execute', async () => {
  const article = { ...baseArticle, title: '</script><script>alert(1)</script>', body: '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[unsafe](javascript:alert(1))\n\n[encoded](java&#x73;cript:alert(1))\n\n![outside](https://attacker.example/private)\n\n## <img src=x onerror=alert(1)> Heading\n\n[local](/columns/test-column)', bodyImages: [{ src: '../../private', afterHeading: 1, alt: 'x' }] };
  const { html } = await renderMarkdown(article);
  assert.ok(!/script|onerror|attacker\.example|\.\.\/private/i.test(html), html);
  const page = await request(handler(source([article])), '/columns/test-column');
  assert.ok(!page.body.includes('</script><script>alert(1)</script>'));
  assert.match(page.body, /\\u003c\/script>/);
});
test('H1 markdown is demoted, heading anchors are stable and missing image alt gets a useful fallback', async () => {
  const { html, headings } = await renderMarkdown({ ...baseArticle, body: '# 첫 제목\n\n## 두 번째\n\n![](/images/columns/medical-records.webp)', bodyImages: [{ src: '/images/columns/medical-records.webp', afterHeading: 1, alt: '' }] });
  assert.ok(!html.includes('<h1'));
  assert.equal(headings.length, 2);
  assert.match(html, /id="section-2"/);
  assert.match(html, /alt="진료실 책상에 놓인 자료와 청진기"/);
});
test('image endpoint preserves a real 1200x630 PNG and escapes article strings', async () => {
  const png = renderCard({ ...baseArticle, cardTitle: '<svg>교통사고 & 진원</svg>' });
  assert.equal(Buffer.from(png).subarray(1, 4).toString(), 'PNG');
  assert.equal(Buffer.from(png).readUInt32BE(16), 1200);
  assert.equal(Buffer.from(png).readUInt32BE(20), 630);
});
test('homepage and AI material guide receive fresh published titles', async () => {
  const item = { ...baseArticle, title: '실시간 공개 글 예시' };
  assert.match((await request(handler(source([item])), '/')).body, /실시간 공개 글 예시/);
  const ai = (await request(handler(source([item])), '/ai')).body;
  const data = JSON.parse(ai.match(/<script[^>]+id="aiData"[^>]*>(.*?)<\/script>/s)[1]);
  assert.equal(data.columns.length, 1);
  assert.equal(data.columns[0].title, item.title);
  assert.ok(!data.columns[0].href.endsWith('.html'));
});
test('the existing AI knowledge endpoint retains all nine public questions and official source links', async () => {
  const result = await request(handler(), '/api/ai/knowledge');
  assert.equal(result.status, 200);
  assert.match(result.headers['x-robots-tag'], /^noindex/);
  const data = JSON.parse(result.body);
  assert.equal(data.length, 9);
  for (const entry of data) {
    assert.ok(entry.id.startsWith('question-'));
    assert.ok(entry.url.startsWith('https://www.jinwonlaw.co.kr/ai/') && !entry.url.includes('.html'));
    assert.ok(entry.text.length >= 10 && entry.references.length > 0);
  }
});
test('verification tokens are optional, server-rendered and escaped', async () => {
  const settings = { ...env, NAVER_SITE_VERIFICATION: '\"><script>bad</script>', GOOGLE_SITE_VERIFICATION: 'public-code' };
  const html = (await request(handler(source(), settings), '/columns')).body;
  assert.match(html, /name="naver-site-verification" content="&quot;&gt;&lt;script&gt;bad/);
  assert.match(html, /name="google-site-verification" content="public-code"/);
});
test('HEAD responses return no body, POST is rejected and unknown pages return real 404', async () => {
  assert.equal((await request(handler(), '/columns', undefined, 'HEAD')).body, undefined);
  assert.equal((await request(handler(), '/columns', undefined, 'POST')).status, 405);
  for (const route of ['/server/site.cjs', '/.env', '/build/data/columns.json', '/review/privacy', '/docs/PRIVACY-REVIEW.md']) assert.equal((await request(handler(), route)).status, 404);
});
test('HQ reader uses only published routes and rejects a mismatched detail', async () => {
  const paths = [];
  const client = createContent({ fetchImpl: async url => { paths.push(url); return Response.json({ ...baseArticle, slug: 'different-slug' }); } });
  await assert.rejects(client.detail('test-column'), /SLUG_MISMATCH/);
  assert.deepEqual(paths, ['https://jinwon-marketing-hq.vercel.app/api/columns/public/test-column']);
  assert.equal(await client.detail('../private'), null);
});
test('HQ redirect, invalid content type, duplicate manifest and partial feed failure fail closed', async () => {
  await assert.rejects(createContent({ fetchImpl: async () => new Response('<html>error</html>') }).manifest());
  await assert.rejects(createContent({ fetchImpl: async () => Response.json([{ slug: 'test-column', modifiedAt: baseArticle.modifiedAt }, { slug: 'test-column', modifiedAt: baseArticle.modifiedAt }]) }).manifest());
  const client = createContent({ fetchImpl: async url => url.includes('/public?') ? Response.json({ items: [baseArticle], total: 1, page: 1, pageSize: 12 }) : new Response('error', { status: 503 }) });
  await assert.rejects(client.feed());
});
test('generated XML parses and escapes markup inside article titles', async () => {
  const a = { ...baseArticle, title: '자료 & 확인 <테스트>' };
  assert.equal(XMLValidator.validate(await render.rss([a], '/rss.xml', env)), true);
  assert.equal(XMLValidator.validate(render.sitemap(pages, [{ slug: a.slug, modifiedAt: a.modifiedAt }], env)), true);
});
test('Vercel routes compile and verification filenames are not redirected', () => {
  const config = require('../vercel.json');
  const normalized = getTransformedRoutes(config);
  assert.equal(normalized.error, null);
  const redirects = normalized.routes.filter(route => route.status === 308 && !route.has);
  for (const file of fs.readdirSync('verification')) {
    assert.ok(fs.existsSync('public/' + file));
    assert.ok(!redirects.some(route => new RegExp(route.src).test('/' + file)), file);
  }
  assert.equal(config.outputDirectory, 'public');
  assert.ok(!fs.existsSync('public/server') && !fs.existsSync('public/review') && !fs.existsSync('public/.env'));
});
test('legacy HTML redirects keep reader query without exposing internal route parameters', async () => {
  const direct = await request(handler(), '/api/site?route=/columns/test-column.html&page=2');
  assert.equal(direct.status, 308);
  assert.equal(direct.headers.location, '/columns/test-column?page=2');
  assert.equal((await request(handler(), '/%zz')).status, 400);
});
test('redirects reject protocol-relative destinations including encoded route parameters', async () => {
  for (const route of ['//attacker.example/', '//attacker.example.html', '/\\attacker.example/', '/\t/attacker.example/']) {
    const result = await request(handler(), '/api/site?route=' + encodeURIComponent(route));
    assert.equal(result.status, 400, route);
    assert.equal(result.headers.location, undefined);
  }
  assert.equal((await request(handler(), '/api/site?route=//attacker.example/')).status, 400);
});
test('dollar replacement tokens remain literal in titles, metadata and body fragments', async () => {
  const literal = '금액 $& $` $\' $$ 확인';
  const a = { ...baseArticle, title: literal, seoTitle: literal, excerpt: literal, seoDescription: literal, body: '## 검토\n\n' + literal };
  for (const route of ['/', '/columns', '/columns/test-column']) {
    const result = await request(handler(source([a])), route);
    assert.equal(result.status, 200);
    assert.equal((result.body.match(/<title>/g) || []).length, 1, route);
    assert.equal((result.body.match(/<h1\b/g) || []).length, 1, route);
    assert.equal((result.body.match(/rel="canonical"/g) || []).length, 1, route);
    assert.ok(result.body.includes('금액 $&amp; $` $&#39; $$ 확인'), route);
  }
  const article = await request(handler(source([a])), '/columns/test-column');
  const graph = JSON.parse(article.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  assert.equal(graph.find(row => row['@type'] === 'Article').headline, literal);
});
