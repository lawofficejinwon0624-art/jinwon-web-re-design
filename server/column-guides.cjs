'use strict';
const { esc, CATEGORIES } = require('./seo.cjs');
const guides = require('./column-guides.json');
const tools = require('./column-tools.cjs');

// Timestamp of the editorial additions, never the build or crawl time.
// Tie a guide to the public HQ edition it was written for. An edit or
// withdrawal must not carry over a previous answer or resurrect a link.
const revision = '2026-12-16T03:24:29.000Z';
function forEdition(item) {
  if (!Object.hasOwn(guides, item.slug)) return null;
  const guide = guides[item.slug];
  if (Date.parse(guide.edition) !== Date.parse(item.modifiedAt)) return null;
  const m = tools.material(item);
  if (m) return { ...guide, question: m.question, answer: m.answer };
  // A worksheet-only entry has no fallback copy if its edition or category changes.
  return guide.question && guide.answer ? guide : null;
}
function effectiveDate(item) {
  if (tools.material(item)) return tools.version(item);
  const guide = forEdition(item);
  // A guide revalidated for a later article edition keeps that edition's date.
  return guide ? (guide.revised || revision) : item.modifiedAt;
}

function opening(article, headings, feed = false) {
  const guide = forEdition(article);
  if (!guide) return '';
  const question = esc(guide.question), answer = esc(guide.answer);
  const m = tools.material(article);
  if (m) {
    const text = `<p>${answer}</p><p class="reading-note__sources">${tools.sourceLink(m.law)} · ${tools.sourceLink(m.judgment)}</p>`;
    if (feed) return `<p><strong>${question}</strong></p>${text}`;
    return `<section class="reading-note" aria-labelledby="reading-question"><h2 id="reading-question">${question}</h2>${text}<a class="reading-note__link" href="#worksheet">${esc(m.short)} 보기 ↓</a></section>`;
  }
  if (feed) return `<p><strong>${question}</strong></p><p>${answer}</p>`;
  const target = headings.find(h => h.title === guide.section);
  const jump = target ? `<a class="reading-note__link" href="#${esc(target.id)}">${esc(target.title)}<span aria-hidden="true"> ↓</span></a>` : '';
  return `<section class="reading-note" aria-labelledby="reading-question"><h2 id="reading-question">${question}</h2><p>${answer}</p>${jump}</section>`;
}

// Never issue one detail request per link. The ordinary page must stay usable
// if a secondary listing is slow, unavailable or changes during pagination.
async function topicRows(content, first) {
  const pages = Math.min(4, Math.ceil(first.total / first.pageSize));
  const rest = await Promise.allSettled(Array.from({ length: Math.max(0, pages - 1) },
    (_, i) => content.list(i + 2, '', 1400)));
  const rows = new Map(first.items.map(row => [row.slug, row]));
  for (const result of rest) {
    if (result.status !== 'fulfilled') continue;
    for (const row of result.value.items) if (!rows.has(row.slug)) rows.set(row.slug, row);
  }
  return [...rows.values()].slice(0, 48);
}

function topicIndex(items) {
  const groups = Object.entries(CATEGORIES).map(([key, label]) => {
    const links = items.filter(row => row.category === key).map(row =>
      `<li><a href="/columns/${esc(row.slug)}">${esc(forEdition(row)?.question || row.title)}</a></li>`);
    if (!links.length) return '';
    return `<details class="topic-finder__group"><summary>${esc(label)}<span class="topic-finder__count">${links.length}</span></summary><ul>${links.join('')}</ul></details>`;
  }).join('');
  if (!groups) return '';
  return `<nav class="topic-finder" aria-labelledby="topic-finder-title"><h2 id="topic-finder-title">상황별로 칼럼 찾기</h2><div class="topic-finder__groups">${groups}</div></nav>`;
}

module.exports = { forEdition, effectiveDate, opening, topicRows, topicIndex };
