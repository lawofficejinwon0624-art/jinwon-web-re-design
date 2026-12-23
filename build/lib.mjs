// 하위 페이지 빌드 공용 도구
//  - 홈(index.html)에서 아이콘·내비·메뉴·상담·푸터·고정 바를 그대로 가져와 모든 하위 페이지가 같은 틀을 쓴다
//  - 하위 페이지의 주소 깊이에 맞춰 상대 경로를 고친다
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import seo from '../server/seo.cjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const br = (s) => esc(s).replace(/\n/g, '<br>');
export const ico = (id, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
export const fico = (id, cls = 'fi') => `<svg class="${cls}" aria-hidden="true"><use href="#f-${id}"/></svg>`;
export const delay = (i, step = 0.07) => (i ? ` style="--d:${(i * step).toFixed(2)}s"` : '');

/* 이미지 실제 크기 (webp · png · jpg) */
const sizeCache = new Map();
export function imgSize(rel) {
  if (sizeCache.has(rel)) return sizeCache.get(rel);
  const buf = fs.readFileSync(path.join(ROOT, rel));
  let size = null;
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const fmt = buf.toString('ascii', 12, 16);
    if (fmt === 'VP8 ') size = { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    else if (fmt === 'VP8L') { const b = buf.readUInt32LE(21); size = { w: (b & 0x3fff) + 1, h: ((b >>> 14) & 0x3fff) + 1 }; }
    else if (fmt === 'VP8X') size = { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  } else if (buf.readUInt32BE(0) === 0x89504e47) {
    size = { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  } else if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) { size = { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; break; }
      i += 2 + len;
    }
  }
  if (!size) throw new Error('이미지 크기를 읽지 못했습니다: ' + rel);
  sizeCache.set(rel, size);
  return size;
}
/* <img src="{{root}}images/…"> 에 실제 크기를 채운다 */
export const withSizes = (html) => html.replace(/<img src="\{\{root\}\}([^"]+)"(?![^>]*\swidth=)/g, (all, rel) => {
  const s = imgSize(rel);
  return `${all} width="${s.w}" height="${s.h}"`;
});

/* ------------------------------------------------------------------ 홈에서 가져오는 공통 조각 */
const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cut = (from, to, includeEnd = true) => {
  const a = index.indexOf(from);
  const b = a < 0 ? -1 : index.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`index.html 에서 찾지 못했습니다: ${from}`);
  return index.slice(a, includeEnd ? b + to.length : b).trim();
};
const PARTS = {
  sprite: cut('<svg class="sprite"', '</svg>'),
  nav: cut('<header class="nav"', '</header>'),
  menu: cut('<div class="menu" id="menu"', '<main', false),
  consult: cut('<section class="consult" id="consult"', '</section>'),
  footer: cut('<footer class="footer"', '</footer>'),
  dock: cut('<div class="dock" id="dock"', '<script src="js/main.js"', false),
};

/* 홈 안의 구역으로 가던 링크는, 하위 페이지에서는 해당 페이지(없으면 홈의 그 구역)로 보낸다 */
const ANCHORS = {
  '#top': 'index.html',
  '#members': 'index.html#members',
  '#activities': 'activities.html',
  '#practice': 'practice.html',
  '#journal': 'columns.html',
  '#location': 'index.html#location',
};
const rebase = (html, root) => html.replace(/\b(href|src|poster)="([^"]*)"/g, (all, k, v) => {
  if (k === 'href' && ANCHORS[v]) return `${k}="${root}${ANCHORS[v]}"`;
  if (/^(#|https?:|\/\/|tel:|mailto:|data:)/.test(v)) return all;
  return `${k}="${root}${v}"`;
});

/* 내비에서 '지금 보고 있는 메뉴' 표시 */
const NAV_TARGET = {
  members: 'index.html#members',
  activities: 'activities.html',
  practice: 'practice.html',
  legal: 'legal.html',
  columns: 'columns.html',
  cases: 'cases.html',
  ai: 'ai.html',
};
const markCurrent = (html, root, navKey) => {
  const target = NAV_TARGET[navKey];
  if (!target) return html;
  return html.split(`href="${root}${target}"`).join(`href="${root}${target}" aria-current="page"`);
};

/**
 * 하위 페이지 한 장.
 * file: 저장 경로(프로젝트 기준) · navKey: 내비에서 강조할 메뉴 · area: 상담 신청에 함께 남길 분야 이름
 */
export function page({ file, title, desc, navKey = '', area = '', content, bodyClass = '', includeConsult = true }) {
  const root = '../'.repeat(file.split('/').length - 1);
  const shell = (part) => {
    const html = rebase(part, root);
    return includeConsult ? html : html.replaceAll('href="#consult"', `href="${root}index.html#consult"`);
  };
  const nav = markCurrent(shell(PARTS.nav).replace('data-theme="overlay"', 'data-theme="light"'), root, navKey);
  const menu = markCurrent(shell(PARTS.menu), root, navKey);
  let consultation = includeConsult ? shell(PARTS.consult) : '';
  let dock = shell(PARTS.dock);
  if (bodyClass === 'property-page') {
    consultation = consultation
      .replace(/(<h2\b[^>]*>).*?(<\/h2>)/, '$1부동산 상담,<br>지금 물어보세요.$2')
      .replace(/(<p class="consult__desc[^>]*>).*?(<\/p>)/, '$1어떤 통지를 받으셨나요? 정해진 기한이나 이주 일정이 있다면 함께 알려주세요.$2')
      .replace('변호사·손해사정사 동시 검토', '사건과 관련 자료 검토');
    dock = dock.replace(/(class="dock__bar"[^>]*aria-label=")[^"]*"/, `$1${esc(area)} 상담 신청하기"`)
      .replace(/<span class="dock__line[^>]*>[^<]*<\/span>\s*/g, '')
      .replace('id="dockText" aria-hidden="true">', `id="dockText" aria-hidden="true"><span class="dock__line is-on">${esc(area)} 상담하기</span>`);
  }
  const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- SEO:START -->
  ${seo.head({ title: `${title} | 법률사무소 진원`, description: desc, path: seo.canonicalPath(file) })}
  <!-- SEO:END -->
  <meta name="format-detection" content="telephone=no">
  <meta name="theme-color" content="#ffffff">
  <link rel="icon" href="${root}favicon.ico" sizes="32x32 48x48 96x96">
  <link rel="stylesheet" href="${root}css/pretendard.css">
  <link rel="stylesheet" href="${root}css/style.css">
  <link rel="stylesheet" href="${root}css/sections.css">
  <link rel="stylesheet" href="${root}css/pages.css">
  ${navKey === 'cases' ? `<link rel="stylesheet" href="${root}css/cases.css"><script src="${root}js/cases.js" defer></script>\n  ` : ''}${navKey === 'practice' ? `<link rel="stylesheet" href="${root}css/property.css">\n  ` : ''}<script src="${root}js/init.js"></script>
</head>
<body class="sub${bodyClass ? ' ' + bodyClass : ''}" data-root="${root}"${area ? ` data-area="${esc(area)}"` : ''}>
<a class="skip" href="#main">본문 바로가기</a>

<!-- 이 파일은 build/build.mjs 가 만든 것입니다. 내용은 build/data · build/pages 에서 고친 뒤 다시 빌드하세요. -->
${PARTS.sprite}

${nav}

${menu}

<main class="page page--sub" id="main">
<!-- 고정되는 요소(바로가기 줄 · 목차)가 상담·푸터 위까지 따라오지 않도록 본문만 한 번 감싼다 -->
<div class="pbody">
<!-- PAGE_CONTENT:START -->
${withSizes(content).split('{{root}}').join(root)}
<!-- PAGE_CONTENT:END -->
</div>

${consultation}

${shell(PARTS.footer)}
</main>

${dock}

${file === 'ai.html' ? `<script src="${root}js/ai-client.js" defer></script>` : ''}
<script src="${root}js/sub.js" defer></script>
${includeConsult ? `<script src="${root}js/consult.js" defer></script>` : ''}
<script src="${root}js/phone-tracker.js" defer></script>
</body>
</html>
`;
  const out = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  return { file, bytes: Buffer.byteLength(html) };
}

/* 여러 페이지가 함께 쓰는 작은 조각 */
export const pageHead = ({ eyebrow, title, lead, extra = '' }) => `<section class="phead" data-nav="light">
    <div class="container">
      <p class="eyebrow reveal">${esc(eyebrow)}</p>
      <h1 class="phead__title reveal" style="--d:.06s">${br(title)}</h1>
      ${lead ? `<p class="lead reveal" style="--d:.12s">${esc(lead)}</p>` : ''}
      ${extra}
    </div>
  </section>`;

export const crumbs = (items) => `<nav class="crumbs" aria-label="현재 위치">${items.map((it, i) => (it.href
  ? `<a href="${it.href}">${esc(it.label)}</a>`
  : `<span${i === items.length - 1 ? ' aria-current="page"' : ''}>${esc(it.label)}</span>`)).join('<i aria-hidden="true">/</i>')}</nav>`;

/* 상담 신청에 함께 남기는 분야 이름 (홈의 업무분야 이름과 같다) */
export const AREA_SHORT = { traffic: '교통사고 사망·중상해', industrial: '산재·근재', insurance: '보험분쟁·손해사정', criminal: '형사사건' };

/* 분야별 색 (칼럼 · 공개 문답 공통) */
export const CATS = {
  traffic: { label: '교통사고', tone: 'blue', practice: 'traffic' },
  industrial: { label: '산재사고', tone: 'orange', practice: 'industrial' },
  insurance: { label: '질병·진단금', tone: 'green', practice: 'insurance' },
  general: { label: '법률 이야기', tone: 'grey', practice: '' },
};
