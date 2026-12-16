// Code/HTML validation only. --live reads the existing published-only HQ API.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { XMLValidator, XMLParser } = require('fast-xml-parser');
const { getTransformedRoutes } = require('@vercel/routing-utils');
const { createContent } = require('../server/content.cjs');
const { createSiteHandler } = require('../server/site.cjs');
const pages = require('../server/generated/pages.json');
const config = require('../vercel.json');
const routes = getTransformedRoutes(config);
assert.equal(routes.error, null, JSON.stringify(routes.error));
assert.equal(config.outputDirectory, 'public');
const publicFiles = fs.readdirSync('public', { recursive: true }).filter(value => fs.statSync(path.join('public', value)).isFile());
assert.ok(publicFiles.every(file => /^(?:css[\\/]|js[\\/]|images[\\/]|videos[\\/]|404\.html$|favicon\.ico$|indexnow-key\.txt$|naver[a-f0-9]+\.html$|google[a-f0-9]+\.html$)/.test(file)), 'Non-public source entered output');
assert.ok(fs.readFileSync('public/favicon.ico').equals(fs.readFileSync('favicon.ico')), 'Missing or stale site icon');
for (const [route, page] of Object.entries(pages)) {
  assert.equal((page.html.match(/<h1\b/g) || []).length, 1, route);
  assert.match(page.html, /rel="canonical"/);
  assert.match(page.html, /property="og:image"/);
  assert.ok(!page.html.includes('<script>'), route + ' inline executable script');
}
const summary = { date: new Date().toISOString(), mode: process.argv.includes('--live') ? 'published HQ API + local production renderer' : 'local build', staticPages: Object.keys(pages).length, columns: 0, verifiedArticlePages: 0, sitemapUrls: null, rssItems: null, rssBytes: null, issues: [] };
if (process.argv.includes('--live')) {
  const original = createContent(), memo = new Map();
  // Share one verified response per operation across checks. Never store auth or private data.
  const content = Object.fromEntries(Object.entries(original).map(([key, fn]) => [key, (...args) => {
    const id = key + JSON.stringify(args); if (!memo.has(id)) memo.set(id, fn(...args)); return memo.get(id);
  }]));
  const manifest = await content.manifest();
  summary.columns = manifest.length;
  const handler = createSiteHandler({ env: { SITE_URL: 'https://www.jinwonlaw.co.kr', SITE_INDEXABLE: 'true' }, content, pages });
  const read = async url => {
    let body; const headers = {};
    const res = { statusCode: 200, setHeader: (k, v) => { headers[k] = v; }, end: value => { body = value; } };
    await handler({ method: 'GET', url, headers: { host: 'www.jinwonlaw.co.kr' } }, res);
    assert.equal(res.statusCode, 200, url + ' status');
    return { body, headers };
  };
  for (let i = 0; i < manifest.length; i += 5) {
    await Promise.all(manifest.slice(i, i + 5).map(async ({ slug }) => {
      const { body } = await read('/columns/' + slug);
      assert.equal((body.match(/<h1\b/g) || []).length, 1, slug);
      assert.match(body, new RegExp(`rel="canonical" href="https://www.jinwonlaw.co.kr/columns/${slug}"`));
      const graph = JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
      assert.ok(graph.some(row => row['@type'] === 'Article'), slug);
      assert.ok(graph.some(row => row['@type'] === 'BreadcrumbList'), slug);
      assert.ok(!/<img\b(?![^>]*\balt=)/.test(body), slug + ' missing alt');
      assert.ok(!/href="(?:https:\/\/www\.jinwonlaw\.co\.kr)?\/columns\/[^"#?]+\.html/.test(body));
      summary.verifiedArticlePages++;
    }));
  }
  const parser = new XMLParser({ ignoreAttributes: false });
  for (const route of ['/sitemap.xml', '/rss.xml', '/columns/feed.xml']) {
    const { body } = await read(route);
    assert.equal(XMLValidator.validate(body), true, route + ' malformed XML');
    assert.ok(Buffer.byteLength(body) < 10 * 1024 * 1024, route + ' exceeds Naver feed limit');
    const parsed = parser.parse(body);
    if (route === '/sitemap.xml') {
      const urls = [].concat(parsed.urlset.url || []).map(row => row.loc);
      assert.equal(new Set(urls).size, urls.length);
      for (const { slug } of manifest) assert.ok(urls.includes('https://www.jinwonlaw.co.kr/columns/' + slug));
      summary.sitemapUrls = urls.length;
    } else if (route === '/rss.xml') {
      summary.rssItems = [].concat(parsed.rss.channel.item || []).length;
      summary.rssBytes = Buffer.byteLength(body);
      assert.equal(summary.rssItems, Math.min(50, manifest.length));
    }
  }
  for (const route of Object.keys(pages)) await read(route);
}
const outAt = process.argv.indexOf('--output');
if (outAt >= 0 && process.argv[outAt + 1]) fs.writeFileSync(process.argv[outAt + 1], JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
