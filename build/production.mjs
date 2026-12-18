// Publish only explicit asset directories. App/source/review files never enter public/.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import seo from '../server/seo.cjs';
import security from '../server/security.cjs';
import { members } from './data/members.mjs';
import { overview, propertyPages, propertyFile } from './data/property.mjs';
import { build as bundle } from 'esbuild';
import { buildColumnSheets } from './column-sheets.mjs';

// Keep the current patched sanitizer/parser while avoiding Vercel's disabled
// synchronous require(ESM) path. Bundle its dependencies into one CommonJS file.
await bundle({ entryPoints: [path.join(ROOT, 'node_modules/sanitize-html/index.js')],
  outfile: path.join(ROOT, 'server/generated/sanitize.cjs'), bundle: true,
  platform: 'node', format: 'cjs', target: 'node24', legalComments: 'inline' });

const decode = value => value.replace(/&(amp|quot|lt|gt|#39);/g, (_, c) => ({ amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'" }[c]));
const files = ['index.html', 'practice.html', 'activities.html', 'legal.html', 'columns.html', 'ai.html',
  ...propertyPages.map(propertyFile),
  ...['members', 'ai'].flatMap(dir => fs.readdirSync(path.join(ROOT, dir)).filter(name => name.endsWith('.html')).map(name => dir + '/' + name))];
const pages = {};
for (const file of files) {
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const route = seo.canonicalPath(file), title = decode(html.match(/<title>(.*?)<\/title>/s)[1]);
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)[1]);
  const meta = { title, description, path: route, noindex: route === '/ai/privacy',
    breadcrumbs: route === '/' ? undefined : [{ name: '홈', path: '/' }, { name: title.split(' | ')[0], path: route }] };
  const field = propertyPages.find(item => file === propertyFile(item));
  if (route === '/practice') {
    meta.areas = [...html.matchAll(/<a href="#([a-z-]+)" data-spy-link="\1"[^>]*>([^<]+)<\/a>/g)]
      .map(([, id, name]) => ({ id, name: decode(name) }));
  }
  if (field) {
    meta.breadcrumbs = [{ name: '홈', path: '/' }, { name: '업무분야', path: '/practice' },
      ...(field === overview ? [] : [{ name: overview.name, path: seo.canonicalPath(propertyFile(overview)) }]),
      { name: field.name, path: route }];
    meta.service = { name: field.name, types: field.services };
    meta.image = '/images/property/' + field.id + '.png';
    meta.imageAlt = field.name + ' · ' + field.art;
  }
  const member = members.find(person => route === '/members/' + person.slug);
  if (member) {
    meta.profile = { name: member.name, role: member.role, field: member.field };
    meta.image = '/images/members/cut/' + member.slug + '-960.webp';
    meta.imageAlt = member.name + ' ' + member.role;
  }
  html = seo.replaceHead(html, meta);
  // Keep authoring output inspectable with metadata and safe noindex defaults.
  fs.writeFileSync(path.join(ROOT, file), html);
  html = html.replace(/\b(href|src|poster)="([^"]*)"/g, (all, key, value) => {
    if (!value || /^(#|https?:|\/\/|tel:|mailto:|data:)/.test(value)) return all;
    const url = new URL(value, 'https://local.invalid/' + file);
    const pathname = key === 'href' ? (url.pathname === '/index.html' ? '/' : url.pathname.replace(/\.html$/, '')) : url.pathname;
    return `${key}="${pathname}${url.search}${url.hash}"`;
  }).replace(/\bsrcset="([^"]*)"/g, (_, values) => `srcset="${values.split(',').map(item => { const [src, size] = item.trim().split(/\s+/); return new URL(src, 'https://local.invalid/' + file).pathname + (size ? ' ' + size : ''); }).join(', ')}"`)
    .replace(/data-root="[^"]*"/, 'data-root="/"');
  pages[route] = { html, meta, file };
}
const generated = path.join(ROOT, 'server/generated');
fs.mkdirSync(generated, { recursive: true });
fs.writeFileSync(path.join(generated, 'pages.json'), JSON.stringify(pages));

const output = path.join(ROOT, 'public');
if (path.dirname(output) !== ROOT || path.basename(output) !== 'public') throw new Error('UNSAFE_OUTPUT_PATH');
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'favicon.ico'), path.join(output, 'favicon.ico'));
// Never recursively remove user files. Replace only directories owned by this build.
for (const dir of ['css', 'js', 'images', 'videos']) fs.cpSync(path.join(ROOT, dir), path.join(output, dir), { recursive: true });
buildColumnSheets(output);
// Minify the shipped files only; keep readable source files for maintenance.
for (const dir of ['css', 'js']) {
  for (const file of fs.readdirSync(path.join(ROOT, dir))) {
    if (!file.endsWith('.' + dir)) continue;
    await bundle({ entryPoints: [path.join(ROOT, dir, file)], outfile: path.join(output, dir, file),
      minify: true, bundle: false, target: 'es2020', legalComments: 'inline' });
  }
}
for (const file of fs.readdirSync(path.join(ROOT, 'verification'))) fs.copyFileSync(path.join(ROOT, 'verification', file), path.join(output, file));
fs.writeFileSync(path.join(output, '404.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>페이지를 찾을 수 없습니다 | 법률사무소 진원</title></head><body><h1>페이지를 찾을 수 없습니다</h1><p>주소가 변경되었거나 공개가 종료된 페이지입니다.</p><a href="/">홈으로</a> · <a href="/columns">진원 칼럼</a></body></html>');

const routes = ['/', '/columns', '/columns/feed.xml', '/columns/:slug/card.png', '/columns/:slug', '/sitemap.xml', '/rss.xml', '/robots.txt', '/practice', '/activities', '/legal', '/members', '/members/:slug', '/location', '/consult', '/ai', '/ai/:topic', '/api/ai/knowledge'];
routes.push(...propertyPages.map(item => seo.canonicalPath(propertyFile(item))));
const config = {
  $schema: 'https://openapi.vercel.sh/vercel.json', framework: null,
  buildCommand: 'npm run build', outputDirectory: 'public', trailingSlash: false,
  installCommand: 'npm ci --ignore-scripts',
  functions: { 'api/site.js': { maxDuration: 60, includeFiles: '{server/generated/**,assets/**,images/columns/**}' }, 'api/consult.js': { maxDuration: 15 } },
  headers: [
    { source: '/(.*)', headers: Object.entries(security.HEADERS).map(([key, value]) => ({ key, value })) },
    { source: '/css/fonts/pretendard-v1.3.9/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ],
  redirects: [
    { source: '/:path*', has: [{ type: 'host', value: 'jinwonlaw.co.kr' }], destination: 'https://www.jinwonlaw.co.kr/:path*', permanent: true },
    ...files.map(file => ({ source: '/' + file, destination: seo.canonicalPath(file), permanent: true })),
    { source: '/columns/:slug.html', destination: '/columns/:slug', permanent: true },
  ],
  rewrites: routes.map(route => ({ source: route, destination: '/api/site?route=' + route })),
};
fs.writeFileSync(path.join(ROOT, 'vercel.json'), JSON.stringify(config, null, 2) + '\n');
console.log(`운영 렌더링 템플릿 ${files.length}개 · 공개 자산만 public/에 준비했습니다. 색인 허용은 SITE_INDEXABLE + 공식 호스트가 모두 일치해야 합니다.`);
