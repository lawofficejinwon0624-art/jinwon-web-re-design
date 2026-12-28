'use strict';
const { NAME, CATEGORIES, esc, json, date, origin, replaceHead } = require('./seo.cjs');
const { cover, IMAGES, renderMarkdown } = require('./markdown.cjs');
const guides = require('./column-guides.cjs');
const tools = require('./column-tools.cjs');
const tones = { traffic: 'blue', industrial: 'orange', insurance: 'green', property: 'teal', general: 'grey' };
function card(item, home = false) {
  const preview = home ? '' : `<img class="post__cover" src="${esc(tools.guideCover(item))}" alt="${esc(item.title)} 칼럼 표지" width="600" height="600" loading="lazy" decoding="async">`;
  return `<a class="post ${home ? '' : 'post--text'} tone--${tones[item.category]} reveal" href="/columns/${esc(item.slug)}" data-cat="${esc(item.category)}">${preview}<div class="post__body"><span class="${home ? 'post__cat' : 'ttag'}">${esc(CATEGORIES[item.category])}</span><h3 class="post__title">${esc(item.title)}</h3><p class="post__sum">${esc(item.excerpt)}</p><p class="post__date"><time datetime="${esc(item.publishedAt)}">${esc(date(item.publishedAt))}</time></p></div>${home ? `<div class="post__img"><img src="${esc(cover(item))}" alt="${esc(IMAGES[cover(item)])}" width="1600" height="900" loading="lazy" decoding="async"></div>` : ''}</a>`;
}
function pageFrom(template, content, meta, options) {
  return replaceHead(template.replace(/<!-- PAGE_CONTENT:START -->[\s\S]*?<!-- PAGE_CONTENT:END -->/, () => `<!-- PAGE_CONTENT:START -->${content}<!-- PAGE_CONTENT:END -->`), meta, options);
}
function listing(template, result, category, options, topics = []) {
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize)), current = result.page;
  const url = (page, cat = category) => '/columns' + (page > 1 || cat ? '?' + new URLSearchParams({ ...(cat ? { category: cat } : {}), ...(page > 1 ? { page: String(page) } : {}) }).toString() : '');
  const name = category ? CATEGORIES[category] + ' 칼럼' : '진원 칼럼';
  const subject = category ? name : '교통사고·산재·보험금·부동산 칼럼';
  const pageLabel = current > 1 ? ` · ${current}페이지` : '';
  const title = subject + pageLabel + ' | ' + NAME;
  const description = category || current > 1
    ? `${subject} ${current}페이지. ${result.items.slice(0, 2).map(item => item.title).join(' / ') || '법률사무소 진원에서 발행하는 글입니다.'}`
    : '교통사고 합의와 경찰조사, 산재 신청, 진단비 지급거절에 관한 칼럼과 부동산·도시정비 업무 안내에서 내 사건에 필요한 서류와 대응 순서를 찾아보세요.';
  const intro = category === 'property' ? '분양신청과 이주, 건물 인도와 점유관계에 관한 자료를 찾아보세요.'
    : category || current > 1 ? '읽고 싶은 글을 선택하거나 분야를 바꿔서 더 찾아보세요.' : '사고 뒤 합의부터 산재 신청, 보험금과 부동산 분쟁까지. 내 상황에서 무엇을 먼저 확인할지 찾아보세요.';
  const filters = [['', '전체'], ...Object.entries(CATEGORIES)].map(([key, label]) =>
    `<a class="fchip" href="${esc(url(1, key))}"${key === category ? ' aria-current="page" aria-pressed="true"' : ''}>${esc(label)}${key === category && result.total ? `<b>${result.total}</b>` : ''}</a>`).join('');
  const content = `<section class="phead" data-nav="light"><div class="container">
    <p class="eyebrow">진원 칼럼</p><h1 class="phead__title">${esc(subject + pageLabel)}</h1>
    <p class="lead">${esc(intro)}</p></div></section>
    <section class="clist" data-nav="light"><div class="container">
    ${tools.featured(topics)}${guides.topicIndex(topics)}
    <h2 class="clist__title">${category === 'property' && !result.total ? '분야별 안내' : current === 1 ? '최신 칼럼' : '칼럼 목록'}</h2>
    <nav class="cfilter" aria-label="칼럼 분야 고르기">${filters}</nav>
    ${category === 'property' ? `<nav class="column-practice" aria-label="부동산 관련 업무">
      <a href="/practice/real-estate">부동산·도시정비 상담 안내</a>
      <a href="/practice/redevelopment">재개발·재건축 업무 안내</a>
      <a href="/practice/redevelopment#residents">이주 안내문을 받은 입주민이라면</a>
      <a href="/practice/eviction#documents">명도·가처분 준비자료</a>
    </nav>` : ''}
    <div class="journal__grid" id="colGrid" data-server-list>${result.items.map(item => card(item)).join('')}</div>
    ${result.total === 0 ? '<p class="lead">이 분야의 공개 칼럼을 준비하고 있습니다.</p>' : `
    <nav class="column-pagination" aria-label="칼럼 페이지">${current > 1 ? `<a class="btn btn--soft" rel="prev" href="${esc(url(current - 1))}">이전</a>` : ''}<span aria-current="page">${current} / ${pages} 페이지</span>${current < pages ? `<a class="btn btn--soft" rel="next" href="${esc(url(current + 1))}">다음</a>` : ''}</nav>`}</div></section>`;
  return pageFrom(template, content, { title, description, path: url(current), noindex: Boolean(category) || result.total === 0, items: result.items.map(row=>({ ...row, image:tools.guideCover(row) })),
    breadcrumbs: [{ name: '홈', path: '/' }, { name, path: url(current) }] }, options);
}
// Cross-link only the matching traffic guides, outside the reviewed column text.
function relatedCase(slug) {
  const links = {
    'traffic-fatal-accident-settlement': ['fatal-crash-fine-and-settlement', '사망사고 벌금 1,000만 원과 유족 합의금의 차이'],
    'traffic-driver-insurance-benefits': ['fatal-crash-provisional-payment', '교통사고 벌금 가납 고지서를 받았다면'],
    'traffic-gross-negligence-police-investigation': ['fatal-crash-fifteen-million-fine', '사망사고로 벌금형이 선고된 사례']
  };
  if (!Object.hasOwn(links, slug)) return '';
  const [path, title] = links[slug];
  return `<nav aria-label="판결문으로 보는 실제 사례"><ul class="srcs"><li><a href="/cases/${path}">진원 실제 사례 · ${title}</a></li></ul></nav>`;
}

async function article(template, item, related, options) {
  const rendered = await renderMarkdown(item, options), route = '/columns/' + item.slug;
  const modifiedAt = guides.effectiveDate(item), material = tools.material(item);
  // Place the interactive panel in the article body without renumbering
  // existing anchors or trusting arbitrary HTML returned from the CMS.
  const extra = tools.worksheet(material);
  const reading = tools.readingList(options.review, related);
  const headings = material ? [{ id: 'worksheet', title: material.short }, ...rendered.headings] : rendered.headings;
  const sources = material ? [...new Set([material.law[1], material.judgment[1], ...rendered.sources])] : rendered.sources;
  const photos = material ? [tools.imagePath(material), ...rendered.images] : rendered.images;
  const content = `<article class="art" data-nav="light"><div class="container"><nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><i aria-hidden="true">/</i><a href="/columns">진원 칼럼</a><i aria-hidden="true">/</i><a href="/columns?category=${esc(item.category)}">${esc(CATEGORIES[item.category])}</a></nav><header class="art__head"><p class="art__cat tone--${tones[item.category]}"><span class="ttag">${esc(CATEGORIES[item.category])}</span><span class="art__brand">JINWON JOURNAL</span></p><h1 class="art__title">${esc(item.title)}</h1><p class="art__deck">${esc(item.excerpt)}</p><p class="art__meta"><span>${item.author === NAME ? '<a href="/#members">' + NAME + '</a>' : esc(item.author)}</span><time datetime="${esc(item.publishedAt)}">발행 ${esc(date(item.publishedAt))}</time>${modifiedAt !== item.publishedAt ? `<time datetime="${esc(modifiedAt)}">수정 ${esc(date(modifiedAt))}</time>` : ''}</p>${guides.opening(item, rendered.headings)}</header><div class="art__grid"><aside class="toc" aria-label="이 글에서 살펴볼 내용"><p class="toc__title">이 글에서 살펴볼 내용</p><ol class="toc__list">${headings.map((heading, i) => `<li><a href="#${heading.id}" data-toc="${heading.id}"><b>${String(i + 1).padStart(2, '0')}</b><span>${heading.title}</span></a></li>`).join('')}</ol></aside><div class="prose">${extra}${rendered.html}</div></div>${tools.people(options.review, reading)}${relatedCase(item.slug)}<div class="artcta reveal"><div><h2 class="artcta__title">당신의 상황에는,<br>당신만의 답이 필요합니다.</h2><p>이 글은 일반적인 법률 정보이며 개별 사건의 결과를 보장하지 않습니다. 구체적인 사실관계와 적용 법령에 따라 판단이 달라질 수 있습니다.</p></div><a class="btn btn--primary" href="#consult">내 사건 상담하기</a></div></div></article>`;
  const title = (item.seoTitle || item.title) + ' | ' + NAME;
  return pageFrom(template, content, { title, description: item.seoDescription || item.excerpt || item.title, path: route,
    article: { ...item, modifiedAt }, sources, photos, reading, review: options.review,
    image: route + '/card.png?v=' + encodeURIComponent(tools.version(item)),
    breadcrumbs: [{ name: '홈', path: '/' }, { name: '진원 칼럼', path: '/columns' }, { name: item.title, path: route }] }, options);
}
// Use the existing category response. Include a neighbouring edition so older
// columns keep incoming links instead of every article pointing to the same pair.
function relatedColumns(article, items) {
  const same = items.filter(row => row.category === article.category);
  const i = same.findIndex(row => row.slug === article.slug);
  const others = same.filter(row => row.slug !== article.slug);
  const adjacent = i < 0 ? others.at(-1) : same[i + 1] || same[i - 1];
  // Prioritize the next practical question using only live, same-category cards.
  const choices = {
    'traffic-mixer-truck-pedestrian-death': ['traffic-crosswalk-criminal-settlement','traffic-injury-insurance-direct-claim'],
    'traffic-fatal-accident-settlement': ['traffic-mixer-truck-pedestrian-death','traffic-crosswalk-criminal-settlement'],
    'brain-hemorrhage-fall-injury-insurance': ['insurance-nonpayment-meaning','insurance-claim-denial-review'],
    'brain-hemorrhage-hemiplegia-disability': ['brain-hemorrhage-fall-injury-insurance','cerebral-hemorrhage-diagnosis-benefit'],
    'cerebral-hemorrhage-diagnosis-benefit': ['brain-hemorrhage-fall-injury-insurance','brain-hemorrhage-hemiplegia-disability'],
    'traffic-school-zone-child-accident': ['traffic-crosswalk-criminal-settlement','traffic-signal-violation-accident'],
    'traffic-crosswalk-criminal-settlement': ['traffic-school-zone-child-accident','traffic-gross-negligence-criminal-settlement','traffic-driver-settlement-out-of-pocket'],
    'industrial-semiconductor-fatal-accident': ['industrial-fatal-accident-family-response','forklift-fatal-accident-evidence'],
    'industrial-fatal-accident-family-response': ['industrial-semiconductor-fatal-accident','industrial-death-survivor-pension'],
    'traffic-signal-violation-accident': ['traffic-crosswalk-criminal-settlement'],
    'traffic-gross-negligence-criminal-settlement': ['traffic-crosswalk-criminal-settlement'],
    'traffic-gross-negligence-police-investigation': ['traffic-crosswalk-criminal-settlement'],
  };
  const selected = Object.hasOwn(choices, article.slug) ? choices[article.slug].map(slug=>others.find(x=>x.slug===slug)) : [];
  const ordered = [...new Set([...selected, adjacent, ...others].filter(Boolean))];
  const inline = new Set([...article.body.matchAll(/\]\(\/columns\/([a-z0-9-]+)[)#?]/g)].map(m => m[1]));
  return ordered.filter(row => !inline.has(row.slug)).slice(0, 2);
}
function practiceColumns(html, items, manifest = []) {
  const selected = {
    traffic: 'traffic-gross-negligence-police-investigation',
    industrial: 'industrial-accident-denial-appeal',
    insurance: 'insurance-claim-denial-review'
  };
  return html.replace(/<!-- PRACTICE-COLUMNS:(traffic|industrial|insurance) -->/g, (_, category) => {
    const rows = items.filter(row => row.category === category).slice(0, 2);
    const article = manifest.find(row => row.slug === selected[category]);
    const question = article && guides.forEdition(article)?.question;
    if (question && !rows.some(row => row.slug === article.slug)) {
      rows.push({ slug: article.slug, title: question });
    }
    for (const entry of manifest) {
      const tool = tools.material(entry);
      if (tool?.category === category && !rows.some(row => row.slug === entry.slug)) {
        rows.push({ slug: entry.slug, title: tool.short });
      }
    }
    if (!rows.length) return '';
    const links = rows.map(row => `<li><a href="/columns/${esc(row.slug)}">${esc(row.title)}</a></li>`).join('');
    return `<nav aria-label="${esc(CATEGORIES[category])} 관련 칼럼"><ul class="srcs">${links}</ul></nav>`;
  });
}
function homepage(template, items, options, meta, manifest = []) {
  template = template.replace('<div class="journal__more">', () => tools.featured(manifest) + '<div class="journal__more">');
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
  const base = origin(env), mostRecent = manifest.map(guides.effectiveDate).reduce((a, b) => a > b ? a : b, '');
  const urls = Object.entries(pages).filter(([route, value]) => !value.meta.noindex && route !== '/columns').map(([route,{meta}]) => {
    const updated = meta.updated ? `<lastmod>${esc(meta.updated)}</lastmod>` : '';
    const image = meta.image?.startsWith('/images/cases/cards/') ? `<image:image><image:loc>${esc(base + meta.image)}</image:loc></image:image>` : '';
    return `<url><loc>${esc(base + route)}</loc>${updated}${image}</url>`;
  });
  urls.push(`<url><loc>${base}/columns</loc>${mostRecent ? `<lastmod>${esc(mostRecent)}</lastmod>` : ''}</url>`);
  for (const item of manifest) urls.push(`<url><loc>${base}/columns/${esc(item.slug)}</loc><lastmod>${esc(guides.effectiveDate(item))}</lastmod>${tools.material(item) ? `<image:image><image:loc>${base}${tools.imagePath(tools.material(item))}</image:loc></image:image>` : ''}<image:image><image:loc>${base}/columns/${esc(item.slug)}/card.png?v=${esc(encodeURIComponent(tools.version(item)))}</image:loc></image:image></url>`);
  if (urls.length > 50000) throw new Error('SITEMAP_SPLIT_REQUIRED');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join('')}</urlset>`;
}
async function rss(articles, pathname, env) {
  const base = origin(env), updated = articles.map(guides.effectiveDate).reduce((a, b) => a > b ? a : b, '');
  const items = [];
  for (const article of articles) {
    const url = base + '/columns/' + article.slug, html = (await renderMarkdown(article, { env, absolute: true })).html;
    items.push(`<item><title>${esc(article.title)}</title><link>${esc(url)}</link><guid isPermaLink="true">${esc(url)}</guid><description>${esc(article.excerpt)}</description><category>${esc(CATEGORIES[article.category])}</category><dc:creator>${esc(article.author)}</dc:creator><pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate><atom:updated>${esc(guides.effectiveDate(article))}</atom:updated><content:encoded>${esc(`<p>${esc(article.excerpt)}</p>${guides.opening(article, [], true)}${tools.worksheet(tools.material(article), base)}${html}`)}</content:encoded></item>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>진원 칼럼 | 법률사무소 진원</title><link>${base}/columns</link><description>교통사고·산재·보험금 분쟁에 관한 법률사무소 진원의 최신 칼럼</description><language>ko-KR</language><atom:link href="${base + pathname}" rel="self" type="application/rss+xml"/>${updated ? `<lastBuildDate>${new Date(updated).toUTCString()}</lastBuildDate>` : ''}${items.join('')}</channel></rss>`;
  if (Buffer.byteLength(xml) >= 9.5 * 1024 * 1024) throw new Error('RSS_TOO_LARGE');
  return xml;
}
module.exports = { card, listing, article, relatedColumns, practiceColumns, homepage, updateAi, sitemap, rss };
