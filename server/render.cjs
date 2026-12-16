'use strict';
const { NAME, CATEGORIES, esc, json, date, origin, replaceHead } = require('./seo.cjs');
const { cover, IMAGES, renderMarkdown } = require('./markdown.cjs');
const tones = { traffic: 'blue', industrial: 'orange', insurance: 'green', general: 'grey' };
function card(item, home = false) {
  return `<a class="post ${home ? '' : 'post--text'} tone--${tones[item.category]} reveal" href="/columns/${esc(item.slug)}" data-cat="${esc(item.category)}"><div class="post__body"><span class="${home ? 'post__cat' : 'ttag'}">${esc(CATEGORIES[item.category])}</span><h3 class="post__title">${esc(item.title)}</h3><p class="post__sum">${esc(item.excerpt)}</p><p class="post__date"><time datetime="${esc(item.publishedAt)}">${esc(date(item.publishedAt))}</time></p></div>${home ? `<div class="post__img"><img src="${esc(cover(item))}" alt="${esc(IMAGES[cover(item)])}" width="1600" height="900" loading="lazy" decoding="async"></div>` : ''}</a>`;
}
function pageFrom(template, content, meta, options) {
  return replaceHead(template.replace(/<!-- PAGE_CONTENT:START -->[\s\S]*?<!-- PAGE_CONTENT:END -->/, () => `<!-- PAGE_CONTENT:START -->${content}<!-- PAGE_CONTENT:END -->`), meta, options);
}
function listing(template, result, category, options) {
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize)), current = result.page;
  const url = (page, cat = category) => '/columns' + (page > 1 || cat ? '?' + new URLSearchParams({ ...(cat ? { category: cat } : {}), ...(page > 1 ? { page: String(page) } : {}) }).toString() : '');
  const name = category ? CATEGORIES[category] + ' 칼럼' : '진원 칼럼';
  const title = name + (current > 1 ? ` · ${current}페이지` : '') + ' | ' + NAME;
  const content = `<section class="phead" data-nav="light"><div class="container"><p class="eyebrow reveal">진원 칼럼</p><h1 class="phead__title reveal">일상 속 질문에,<br>법률의 답을 더합니다.</h1><p class="lead reveal">막막한 순간에 필요한 이야기. 사건의 쟁점부터 놓치기 쉬운 권리까지, 진원이 차분히 짚어드립니다.</p></div></section><section class="clist" data-nav="light"><div class="container"><nav class="cfilter reveal" aria-label="칼럼 분야 고르기">${[['', '전체'], ...Object.entries(CATEGORIES)].map(([key, label]) => `<a class="fchip" href="${esc(url(1, key))}" ${key === category ? 'aria-current="page" aria-pressed="true"' : ''}>${esc(label)}${key === category ? `<b>${result.total}</b>` : ''}</a>`).join('')}</nav><div class="journal__grid" id="colGrid" data-server-list>${result.items.map(item => card(item)).join('')}</div>${result.total === 0 ? '<p class="lead">이 분야의 공개 칼럼을 준비하고 있습니다.</p>' : ''}<nav class="column-pagination" aria-label="칼럼 페이지">${current > 1 ? `<a class="btn btn--soft" rel="prev" href="${esc(url(current - 1))}">이전</a>` : ''}<span aria-current="page">${current} / ${pages} 페이지</span>${current < pages ? `<a class="btn btn--soft" rel="next" href="${esc(url(current + 1))}">다음</a>` : ''}</nav></div></section>`;
  return pageFrom(template, content, { title, description: `${name} ${result.total}편 중 ${current}페이지. 교통사고·산재·보험금 분쟁의 쟁점과 필요한 자료를 법률사무소 진원이 안내합니다.`, path: url(current), noindex: Boolean(category) || result.total === 0, items: result.items,
    breadcrumbs: [{ name: '홈', path: '/' }, { name, path: url(current) }] }, options);
}
async function article(template, item, related, options) {
  const rendered = await renderMarkdown(item, options), route = '/columns/' + item.slug;
  const content = `<article class="art" data-nav="light"><div class="container"><nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><i aria-hidden="true">/</i><a href="/columns">진원 칼럼</a><i aria-hidden="true">/</i><a href="/columns?category=${esc(item.category)}">${esc(CATEGORIES[item.category])}</a></nav><header class="art__head"><p class="art__cat tone--${tones[item.category]}"><span class="ttag">${esc(CATEGORIES[item.category])}</span><span class="art__brand">JINWON JOURNAL</span></p><h1 class="art__title">${esc(item.title)}</h1><p class="art__deck">${esc(item.excerpt)}</p><p class="art__meta"><span>${item.author === NAME ? '<a href="/#members">' + NAME + '</a>' : esc(item.author)}</span><time datetime="${esc(item.publishedAt)}">발행 ${esc(date(item.publishedAt))}</time>${item.modifiedAt !== item.publishedAt ? `<time datetime="${esc(item.modifiedAt)}">수정 ${esc(date(item.modifiedAt))}</time>` : ''}</p></header><div class="art__grid"><aside class="toc" aria-label="이 글에서 살펴볼 내용"><p class="toc__title">이 글에서 살펴볼 내용</p><ol class="toc__list">${rendered.headings.map((heading, i) => `<li><a href="#${heading.id}" data-toc="${heading.id}"><b>${String(i + 1).padStart(2, '0')}</b><span>${heading.title}</span></a></li>`).join('')}</ol></aside><div class="prose">${rendered.html}</div></div><div class="artcta reveal"><div><h2 class="artcta__title">당신의 상황에는,<br>당신만의 답이 필요합니다.</h2><p>이 글은 일반적인 법률 정보이며 개별 사건의 결과를 보장하지 않습니다. 구체적인 사실관계와 적용 법령에 따라 판단이 달라질 수 있습니다.</p></div><a class="btn btn--primary" href="#consult">내 사건 상담하기</a></div>${related.length ? `<section class="related" aria-label="함께 읽으면 좋은 이야기"><div class="related__head"><h2 class="h-lg reveal">함께 읽으면 좋은 이야기</h2><a class="textlink reveal" href="/columns">칼럼 목록으로</a></div><div class="journal__grid journal__grid--2">${related.map(row => card(row)).join('')}</div></section>` : ''}</div></article>`;
  const title = (item.seoTitle || item.title) + ' | ' + NAME;
  return pageFrom(template, content, { title, description: item.seoDescription || item.excerpt || item.title, path: route,
    article: item, sources: rendered.sources, photos: rendered.images,
    image: route + '/card.png?v=' + encodeURIComponent(item.modifiedAt),
    breadcrumbs: [{ name: '홈', path: '/' }, { name: '진원 칼럼', path: '/columns' }, { name: item.title, path: route }] }, options);
}
// Use the existing category response. Include a neighbouring edition so older
// columns keep incoming links instead of every article pointing to the same pair.
function relatedColumns(article, items) {
  const same = items.filter(row => row.category === article.category);
  const i = same.findIndex(row => row.slug === article.slug);
  const others = same.filter(row => row.slug !== article.slug);
  const adjacent = i < 0 ? others.at(-1) : same[i + 1] || same[i - 1];
  const ordered = [...new Set([adjacent, ...others].filter(Boolean))];
  const inline = new Set([...article.body.matchAll(/\]\(\/columns\/([a-z0-9-]+)[)#?]/g)].map(m => m[1]));
  return ordered.filter(row => !inline.has(row.slug)).slice(0, 2);
}
function practiceColumns(html, items) {
  return html.replace(/<!-- PRACTICE-COLUMNS:(traffic|industrial|insurance) -->/g, (_, category) => {
    const rows = items.filter(row => row.category === category).slice(0, 2);
    if (!rows.length) return '';
    const links = rows.map(row => `<li><a href="/columns/${esc(row.slug)}">${esc(row.title)}</a></li>`).join('');
    return `<nav aria-label="${esc(CATEGORIES[category])} 최신 칼럼"><ul class="srcs">${links}</ul></nav>`;
  });
}
function homepage(template, items, options, meta) {
  return replaceHead(template.replace(/<!-- HOME_COLUMNS:START -->[\s\S]*?<!-- HOME_COLUMNS:END -->/, () => `<!-- HOME_COLUMNS:START -->${items.slice(0, 3).map(item => card(item, true)).join('')}<!-- HOME_COLUMNS:END -->`), meta, options);
}
function updateAi(html, items) {
  return html.replace(/(<script[^>]+id="aiData"[^>]*>)([\s\S]*?)(<\/script>)/, (_, start, payload, end) => {
    const data = JSON.parse(payload);
    data.columns = items.map(c => ({ slug: c.slug, topic: c.category, cat: CATEGORIES[c.category], title: c.title, label: c.cardTitle || c.title, summary: c.excerpt, date: date(c.publishedAt), href: `columns/${c.slug}` }));
    for (const topic of data.topics) for (const preset of topic.presets) preset.href = preset.href.replace(/\.html(?=#|$)/, '');
    for (const entry of data.qna) entry.href = entry.href.replace(/\.html(?=#|$)/, '');
    return start + json(data) + end;
  });
}
function sitemap(pages, manifest, env) {
  const base = origin(env), mostRecent = manifest.reduce((a, b) => a > b.modifiedAt ? a : b.modifiedAt, '');
  const urls = Object.entries(pages).filter(([route, value]) => !value.meta.noindex && route !== '/columns').map(([route]) => `<url><loc>${esc(base + route)}</loc></url>`);
  urls.push(`<url><loc>${base}/columns</loc>${mostRecent ? `<lastmod>${esc(mostRecent)}</lastmod>` : ''}</url>`);
  for (const item of manifest) urls.push(`<url><loc>${base}/columns/${esc(item.slug)}</loc><lastmod>${esc(item.modifiedAt)}</lastmod><image:image><image:loc>${base}/columns/${esc(item.slug)}/card.png?v=${esc(encodeURIComponent(item.modifiedAt))}</image:loc></image:image></url>`);
  if (urls.length > 50000) throw new Error('SITEMAP_SPLIT_REQUIRED');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join('')}</urlset>`;
}
async function rss(articles, pathname, env) {
  const base = origin(env), updated = articles.reduce((a, b) => a > b.modifiedAt ? a : b.modifiedAt, '');
  const items = [];
  for (const article of articles) {
    const url = base + '/columns/' + article.slug, html = (await renderMarkdown(article, { env, absolute: true })).html;
    items.push(`<item><title>${esc(article.title)}</title><link>${esc(url)}</link><guid isPermaLink="true">${esc(url)}</guid><description>${esc(article.excerpt)}</description><category>${esc(CATEGORIES[article.category])}</category><dc:creator>${esc(article.author)}</dc:creator><pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate><atom:updated>${esc(article.modifiedAt)}</atom:updated><content:encoded>${esc(`<p>${esc(article.excerpt)}</p>${html}`)}</content:encoded></item>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>진원 칼럼 | 법률사무소 진원</title><link>${base}/columns</link><description>교통사고·산재·보험금 분쟁에 관한 법률사무소 진원의 최신 칼럼</description><language>ko-KR</language><atom:link href="${base + pathname}" rel="self" type="application/rss+xml"/>${updated ? `<lastBuildDate>${new Date(updated).toUTCString()}</lastBuildDate>` : ''}${items.join('')}</channel></rss>`;
  if (Buffer.byteLength(xml) >= 9.5 * 1024 * 1024) throw new Error('RSS_TOO_LARGE');
  return xml;
}
module.exports = { card, listing, article, relatedColumns, practiceColumns, homepage, updateAi, sitemap, rss };
