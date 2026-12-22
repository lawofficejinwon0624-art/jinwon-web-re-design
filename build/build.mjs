// 하위 페이지 만들기:  node build/build.mjs
//   홈(index.html)의 내비·상담·푸터를 그대로 가져와 업무분야 · 구성원 · 활동 · 법률가이드 · 칼럼 · AI 진원 페이지를 찍어낸다.
//   내용은 build/data, 페이지 모양은 build/pages 에서 고친다. 홈의 내비나 푸터를 고친 뒤에도 다시 실행해야 한다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, page } from './lib.mjs';
import practice from './pages/practice.mjs';
import { property, homeFields } from './pages/property.mjs';
import { buildPropertyArt } from './property-art.mjs';
import members from './pages/members.mjs';
import activities from './pages/activities.mjs';
import legal from './pages/legal.mjs';
import columns from './pages/columns.mjs';
import { casePages, homeCases } from './pages/cases.mjs';
import ai from './pages/ai.mjs';
import policies from './pages/policies.mjs';

// Policy samples are local review artifacts, never deployment output.
const reviewPages = process.env.VERCEL ? [] : policies();
buildPropertyArt();
const homePath = path.join(ROOT, 'index.html');
const home = fs.readFileSync(homePath, 'utf8');
const marker = /<!-- PROPERTY:START -->[\s\S]*?<!-- PROPERTY:END -->/;
if (!marker.test(home)) throw new Error('Missing homepage property selector');
const caseMarker = /<!-- CASES:START -->[\s\S]*?<!-- CASES:END -->/;
if (!caseMarker.test(home)) throw new Error('Missing homepage cases');
fs.writeFileSync(homePath, home.replace(marker, () => `<!-- PROPERTY:START -->\n${homeFields()}\n        <!-- PROPERTY:END -->`)
  .replace(caseMarker, () => `<!-- CASES:START -->\n${homeCases()}\n    <!-- CASES:END -->`));
const pages = [...practice(), ...property(), ...members(), ...activities(), ...legal(), ...columns(), ...casePages(), ...ai(), ...reviewPages];
const made = new Set();
let bytes = 0;
for (const p of pages) {
  if (made.has(p.file)) throw new Error(`같은 파일을 두 번 만들려고 합니다: ${p.file}`);
  made.add(p.file);
  bytes += page(p).bytes;
}

/* 링크 점검: 홈과 만든 페이지의 내부 링크·이미지가 실제 파일과 위치(id)를 가리키는지 확인한다 */
const files = ['index.html', ...made];
const html = new Map(files.map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
const ids = new Map([...html].map(([f, h]) => [f, new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const problems = [];
let checked = 0;
const check = (from, url) => {
  if (!url || /^(https?:|\/\/|tel:|mailto:|data:)/.test(url)) return;
  checked += 1;
  const [pathPart, hash] = url.split('#');
  const clean = pathPart.split('?')[0];
  const target = clean ? path.posix.normalize(path.posix.join(path.posix.dirname(from), clean)) : from;
  if (target.startsWith('..')) { problems.push(`${from}: 프로젝트 밖을 가리킵니다 → ${url}`); return; }
  if (clean && !fs.existsSync(path.join(ROOT, target))) { problems.push(`${from}: 없는 파일 → ${url}`); return; }
  if (hash && html.has(target) && !ids.get(target).has(hash)) problems.push(`${from}: 없는 위치 #${hash} → ${url}`);
};
for (const [f, h] of html) {
  for (const m of h.matchAll(/\b(?:href|src|poster)="([^"]*)"/g)) check(f, m[1]);
  for (const m of h.matchAll(/\bsrcset="([^"]*)"/g)) m[1].split(',').forEach((part) => check(f, part.trim().split(/\s+/)[0]));
  if (/\{\{root\}\}/.test(h)) problems.push(`${f}: 바뀌지 않은 {{root}} 가 남아 있습니다`);
  if (/<a\b[^>]*href="https?:\/\/(?:www\.)?jinwonlaw\.co\.kr\/(practice|members|activities|columns|legal|ai|consult|location)/.test(h)) problems.push(`${f}: 기존 사이트 하위 페이지로 가는 링크가 남아 있습니다`);
}

const groups = {};
for (const f of made) { const k = f.includes('/') ? f.split('/')[0] + '/' : f; groups[k] = (groups[k] || 0) + 1; }
console.log(`페이지 ${made.size}개를 만들었습니다 (${(bytes / 1024).toFixed(0)} KB)`);
console.log('  ' + Object.entries(groups).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(' · '));
console.log(`링크·이미지 ${checked}개 점검: ${problems.length ? `문제 ${problems.length}건` : '문제 없음'}`);
for (const p of problems.slice(0, 60)) console.log('  - ' + p);
if (problems.length) process.exitCode = 1;
