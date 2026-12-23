'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Resvg } = require('@resvg/resvg-js');
const { esc, CATEGORIES } = require('./seo.cjs');
const { cover } = require('./markdown.cjs');
const assets = path.join(__dirname, '../assets');
function lines(text, width, maxLines) {
  const out = []; let line = '', count = 0;
  for (const char of [...text]) {
    const size = /[\x00-\x7f]/.test(char) ? 0.55 : 1;
    if (count + size > width) { out.push(line); line = ''; count = 0; }
    line += char; count += size;
  }
  if (line) out.push(line);
  return out.slice(0, maxLines).map((value, i) => i === maxLines - 1 && out.length > maxLines ? value.slice(0, -1) + '…' : value);
}
// A square editorial cover for the visible article links. Keep OG cards at 1200 x 630.
function squareCover(article, background, logo) {
  const subject = article.cardTitle || article.title;
  const measure = text => [...text].reduce((n,c) => n + (c.charCodeAt(0) < 128 ? .55 : 1), 0);
  const title = [];
  for (const word of subject.trim().split(/\s+/)) {
    const candidate = title.length ? title.at(-1) + ' ' + word : word;
    if (title.length && measure(candidate) <= 9) title[title.length-1] = candidate;
    else title.push(...lines(word, 9, 3));
  }
  if (title.length > 3) {
    title.length = 3;
    title[2] = [...title[2]].slice(0,8).join('') + '…';
  }
  const accent = { traffic:'#93C5FD', industrial:'#FBC79C', insurance:'#89DFCD' }[article.category] || '#EDD59C';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
    <defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#071729" stop-opacity=".44"/><stop offset=".43" stop-color="#112036" stop-opacity=".6"/><stop offset="1" stop-color="#081526" stop-opacity=".98"/></linearGradient></defs>
    <image href="data:image/jpeg;base64,${background}" width="600" height="600" preserveAspectRatio="xMidYMid slice"/>
    <rect width="600" height="600" fill="url(#shade)"/>
    <image href="data:image/png;base64,${logo}" x="42" y="42" width="50" height="50"/>
    <g fill="#fff" font-family="NanumGothic" font-weight="700">
      <text x="106" y="78" font-size="28">법률사무소 진원</text>
      <text x="44" y="${460-title.length*74}" fill="${accent}" font-size="30">${esc(CATEGORIES[article.category])} 칼럼</text>
      ${title.map((t,i)=>`<text x="42" y="${464-(title.length-1-i)*74}" font-size="55">${esc(t)}</text>`).join('')}
      <path d="M46 524 H552" stroke="white" opacity=".45" stroke-width="2"/>
    </g></svg>`;
}
function renderCard(article, label = '법률 칼럼', square = false) {
  // Asset selection is an allowlist; public article input never becomes a file path.
  const filename = path.basename(cover(article)).replace('.webp', '.jpg');
  const background = fs.readFileSync(path.join(assets, filename)).toString('base64');
  const logo = fs.readFileSync(path.join(assets, 'logo-emblem.png')).toString('base64');
  const title = lines(article.cardTitle || article.title, 18, 3);
  const subtitle = lines(article.cardSubtitle || '사건의 쟁점과 필요한 자료를 진원과 함께 확인하세요.', 36, 2);
  const start = 352 - (title.length - 1) * 52;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#080a0e" stop-opacity=".35"/><stop offset="1" stop-color="#080a0e" stop-opacity=".94"/></linearGradient></defs><image href="data:image/jpeg;base64,${background}" width="1200" height="630" preserveAspectRatio="xMidYMid slice"/><rect width="1200" height="630" fill="url(#shade)"/><image href="data:image/png;base64,${logo}" x="50" y="42" width="48" height="48"/><g fill="white" font-family="NanumGothic" font-weight="700"><text x="112" y="74" font-size="26">법률사무소 진원</text><text x="1145" y="74" text-anchor="end" font-size="20">${esc(CATEGORIES[article.category])} · ${esc(label)}</text>${title.map((line, i) => `<text x="54" y="${start + i * 78}" font-size="62">${esc(line)}</text>`).join('')}<rect x="54" y="${start + (title.length - 1) * 78 + 34}" width="72" height="4" fill="#3182f6"/>${subtitle.map((line, i) => `<text x="54" y="${start + (title.length - 1) * 78 + 86 + i * 38}" font-size="27" fill="#e5e8ee">${esc(line)}</text>`).join('')}<text x="1144" y="601" text-anchor="end" font-size="15" fill="#aeb5c0">JINWON JOURNAL</text></g></svg>`;
  return new Resvg(square ? squareCover(article, background, logo) : svg, { font: { fontFiles: [path.join(assets, 'NanumGothic-Bold.ttf')], loadSystemFonts: false, defaultFontFamily: 'NanumGothic' } }).render().asPng();
}
module.exports = { renderCard, lines };
