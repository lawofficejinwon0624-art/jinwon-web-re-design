// Read-only checks against the deployed HTTP responses, never a local renderer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
const base = process.argv.find(a => a.startsWith('--url='))?.slice(6) || 'https://www.jinwonlaw.co.kr';
const expectedIndex = !process.argv.includes('--preview');
const origin = 'https://www.jinwonlaw.co.kr';
const evidence = { checkedAt: new Date().toISOString(), base, expectedIndex, pages: [], feeds: {}, images: [], security: [], issues: [] };
async function get(path, redirect = 'follow') {
  const r = await fetch(new URL(path, base), { redirect, signal: AbortSignal.timeout(45000), headers: { 'User-Agent': 'JinwonDeploymentCheck/1.0' } });
  return { response: r, body: await r.text() };
}
async function checked(label, work) { try { return await work(); } catch (e) { evidence.issues.push({ label, message: e.message }); } }
const meta = (html, name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1];
const canonical = html => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
const map = await get('/sitemap.xml');
assert.equal(map.response.status, 200, 'sitemap status');
assert.equal(XMLValidator.validate(map.body), true);
const urls = new XMLParser().parse(map.body).urlset.url;
evidence.feeds.sitemapUrls = urls.length;
const columns = urls.map(row => row.loc).filter(url => url.includes('/columns/'));
const paths = urls.map(row => new URL(row.loc).pathname);
for (let i = 0; i < paths.length; i += 4) await Promise.all(paths.slice(i, i + 4).map(path => checked(path, async () => {
  const { response, body } = await get(path);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.equal((body.match(/<h1\b/g) || []).length, 1);
  assert.equal((body.match(/<title>/g) || []).length, 1);
  assert.equal(canonical(body), origin + path);
  assert.ok(meta(body, 'description'));
  assert.equal(meta(body, 'og:url'), origin + path);
  assert.ok(meta(body, 'og:image'));
  assert.equal(!meta(body, 'robots').includes('noindex'), expectedIndex);
  assert.equal(!(response.headers.get('x-robots-tag') || '').includes('noindex'), expectedIndex);
  assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  const graph = JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  if (path.startsWith('/columns/')) {
    assert.ok(graph.find(row => row['@type'] === 'Article'));
    assert.ok(body.includes('class="prose"'));
  }
  for (const img of body.matchAll(/<img\b[^>]*>/g)) assert.match(img[0], /\balt="/);
  evidence.pages.push({ path, status: response.status, bytes: Buffer.byteLength(body), canonical: canonical(body), robots: meta(body, 'robots') });
})));
for (const path of ['/rss.xml', '/columns/feed.xml']) await checked(path, async () => {
  const { response, body } = await get(path);
  assert.equal(response.status, 200); assert.equal(XMLValidator.validate(body), true);
  const feed = new XMLParser().parse(body).rss.channel;
  const items = Array.isArray(feed.item) ? feed.item : [feed.item];
  assert.equal(items.length, Math.min(columns.length, 50));
  assert.ok(items.every(row => row.link.startsWith(origin + '/columns/') && row['content:encoded'] && row.pubDate));
  assert.ok(Buffer.byteLength(body) < 10 * 1024 * 1024);
  evidence.feeds[path] = { items: items.length, bytes: Buffer.byteLength(body) };
});
await checked('robots', async () => {
  const { response, body } = await get('/robots.txt'); assert.equal(response.status, 200);
  assert.match(body, /User-agent: Yeti\nAllow: \//);
  assert.equal(body.includes('Sitemap: ' + origin + '/sitemap.xml'), expectedIndex);
});
for (let i = 0; i < columns.length; i += 4) await Promise.all(columns.slice(i, i + 4).map(url => checked(url + '/card.png', async () => {
  const path = new URL(url).pathname + '/card.png';
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(30000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(response.status, 200); assert.match(response.headers.get('content-type'), /image\/png/);
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG'); assert.equal(bytes.readUInt32BE(16), 1200); assert.equal(bytes.readUInt32BE(20), 630);
  evidence.images.push({ path, bytes: bytes.length });
})));
for (const path of ['/review/privacy.html', '/.env', '/server/site.cjs', '/build/data/columns.json', '/columns/nonexistent-launch-check']) await checked(path, async () => {
  const { response } = await get(path); assert.equal(response.status, 404); evidence.security.push({ path, status: response.status });
});
for (const file of fs.readdirSync('verification')) await checked(file, async () => {
  const { response, body } = await get('/' + file, 'manual'); assert.equal(response.status, 200);
  assert.equal(body.trim(), fs.readFileSync('verification/' + file, 'utf8').trim());
});
await checked('legacy redirects', async () => {
  const { response } = await get('/columns/' + new URL(columns[0]).pathname.split('/').at(-1) + '.html', 'manual');
  assert.ok([301, 308].includes(response.status));
  assert.ok(response.headers.get('location').endsWith(new URL(columns[0]).pathname));
});
await checked('AI knowledge', async () => {
  const { response, body } = await get('/api/ai/knowledge'); assert.equal(response.status, 200); assert.equal(JSON.parse(body).length, 9);
});
evidence.pages.sort((a, b) => a.path.localeCompare(b.path));
const outputIndex = process.argv.indexOf('--output');
if (outputIndex >= 0) fs.writeFileSync(process.argv[outputIndex + 1], JSON.stringify(evidence, null, 2));
console.log(JSON.stringify({ ...evidence, pages: evidence.pages.length, images: evidence.images.length }, null, 2));
if (evidence.issues.length) process.exitCode = 1;
