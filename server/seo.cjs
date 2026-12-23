'use strict';

const DEFAULT_ORIGIN = 'https://www.jinwonlaw.co.kr';
const NAME = '법률사무소 진원';
const CATEGORIES = { traffic: '교통사고', industrial: '산재사고', insurance: '질병·진단금', property: '부동산·도시정비', general: '법률 이야기' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
function origin(env = process.env) {
  const url = new URL(env.SITE_URL || DEFAULT_ORIGIN);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('INVALID_SITE_URL');
  return url.origin;
}
function indexable(req, env = process.env) {
  return env.SITE_INDEXABLE === 'true' && String(req.headers.host || '').toLowerCase() === new URL(origin(env)).host;
}
function canonicalPath(file) { return file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, ''); }
function organization(base) {
  return { '@type': 'LegalService', '@id': base + '/#organization', name: NAME, url: base + '/',
    logo: { '@type': 'ImageObject', url: base + '/images/logo-emblem.webp' }, image: base + '/videos/hero-desktop.jpg',
    telephone: '+82-1551-4308', email: 'attorneyjinwon@gmail.com',
    address: { '@type': 'PostalAddress', streetAddress: '영동대로 607, 랜드마크빌딩 6층', addressLocality: '강남구', addressRegion: '서울특별시', postalCode: '06087', addressCountry: 'KR' },
    sameAs: ['https://blog.naver.com/tele4n', 'https://www.instagram.com/jinwon_lawfirm/', 'https://www.youtube.com/@법률사무소진원'] };
}
function structured({ title, description, path = '/', article, image, breadcrumbs, items, profile, service, review, reading, areas, updated, sources = [], photos = [] }, base) {
  const url = base + path;
  const graph = [organization(base), { '@type': 'WebSite', '@id': base + '/#website', name: NAME, url: base + '/', inLanguage: 'ko-KR', publisher: { '@id': base + '/#organization' } },
    { '@type': profile ? 'ProfilePage' : items ? 'CollectionPage' : 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: 'ko-KR', isPartOf: { '@id': base + '/#website' }, publisher: { '@id': base + '/#organization' },
      ...(breadcrumbs?.length ? { breadcrumb: { '@id': url + '#breadcrumb' } } : {}),
      ...(profile || article || items?.length || service ? { mainEntity: { '@id': url + (profile ? '#person' : article ? '#article' : service ? '#service' : '#list') } } : {}) }];
  const page = graph[2];
  if (updated && (path === '/cases' || path.startsWith('/cases/'))) {
    page.dateModified = updated;
    page.primaryImageOfPage = { '@type': 'ImageObject', url: image, width: 1200, height: 630 };
  }
  if (article && reading?.length >= 3) {
    page.mentions = { '@id': url + '#reading-list' };
    page.primaryImageOfPage = { '@type':'ImageObject', url:image, width:1200, height:630 };
  }
  if (article && review?.day) {
    page.lastReviewed = review.day;
    page.reviewedBy = review.team.map(person => ({
      '@type': 'Person', '@id': base + person.path + '#person', name: person.name,
      jobTitle: person.role, description: person.field, url: base + person.path, image: base + person.image
    }));
  }
  if (areas?.length) {
    page.mainEntity = { '@id': url + '#practice-list' };
    graph.push({ '@type': 'ItemList', '@id': page.mainEntity['@id'], name: '업무분야', numberOfItems: areas.length,
      itemListElement: areas.map(({id, name}, i) => ({ '@type': 'ListItem', position: i + 1, name, url: url + '#' + id })) });
  }
  if (service) graph.push({ '@type': 'Service', '@id': url + '#service', url, name: service.name, serviceType: service.types,
    description, image, provider: { '@id': base + '/#organization' }, mainEntityOfPage: { '@id': url + '#webpage' } });
  if (profile) graph.push({ '@type': 'Person', '@id': url + '#person', name: profile.name, jobTitle: profile.role,
    description: profile.field, url, image, mainEntityOfPage: { '@id': url + '#webpage' } });
  if (article) graph.push({ '@type': 'Article', '@id': url + '#article', url, headline: article.title, description,
    ...(article.subject ? { about: { '@type': 'Thing', name: article.subject } } : {}),
    ...(article.counsel ? { mentions: { '@type': 'Person', '@id': base + article.counsel.path + '#person',
      name: article.counsel.name, jobTitle: '대표변호사', url: base + article.counsel.path } } : {}),
    ...(article.excerpt ? { abstract: article.excerpt } : {}),
    ...(sources.length ? { citation: sources.map(url => ({ '@type': 'CreativeWork', url })) } : {}),
    image: [image, ...photos.map(src => base + src)], datePublished: article.publishedAt, dateModified: article.modifiedAt,
    author: article.author === NAME ? { '@id': base + '/#organization' } : { '@type': 'Person', name: article.author },
    publisher: { '@id': base + '/#organization' }, mainEntityOfPage: { '@id': url + '#webpage' }, inLanguage: 'ko-KR', articleSection: article.section || CATEGORIES[article.category] });
  if (breadcrumbs?.length) graph.push({ '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: breadcrumbs.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: base + item.path })) });
  if (items?.length) graph.push({ '@type': 'ItemList', '@id': url + '#list', numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.title, ...(item.image ? {image:base + item.image} : {}), url: base + (item.path || '/columns/' + encodeURIComponent(item.slug)) })) });
  return { '@context': 'https://schema.org', '@graph': graph };
}
// Keep a single explicit JSON-LD ItemList for Naver. The main Article and
// BreadcrumbList stay in the original graph, linked by the page URL.
function readingSchema({ article, reading, path }, base) {
  if (!article || !reading || reading.length < 3) return '';
  const list = { '@context':'https://schema.org', '@type':'ItemList', '@id':base + path + '#reading-list',
    name:'관련 칼럼과 진원 구성원', numberOfItems:reading.length,
    itemListElement:reading.map((r,i)=>({
      '@type':'ListItem', position:i+1,
      item:{ '@type':r.type, name:r.name, image:base + r.image, url:base + r.path }
    })) };
  return `<script type="application/ld+json" id="column-reading-list">${json(list)}</script>`;
}
function head(meta, { env = process.env, canIndex = false } = {}) {
  const base = origin(env), path = meta.path || '/', title = meta.title, description = meta.description;
  const image = meta.image ? new URL(meta.image, base).href : base + '/videos/hero-desktop.jpg';
  const robots = canIndex && !meta.noindex ? 'index, follow, max-image-preview:large' : 'noindex, follow';
  const verify = [['naver-site-verification', env.NAVER_SITE_VERIFICATION], ['google-site-verification', env.GOOGLE_SITE_VERIFICATION]].filter(([, value]) => value?.trim());
  return `<title>${esc(title)}</title>\n<meta name="description" content="${esc(description)}">\n<meta name="robots" content="${robots}">\n<link rel="canonical" href="${esc(base + path)}">\n<link rel="alternate" type="application/rss+xml" title="진원 칼럼" href="${esc(base + '/rss.xml')}">\n<meta property="og:type" content="${meta.article ? 'article' : 'website'}">\n<meta property="og:site_name" content="${NAME}">\n<meta property="og:locale" content="ko_KR">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(description)}">\n<meta property="og:url" content="${esc(base + path)}">\n<meta property="og:image" content="${esc(image)}">\n<meta property="og:image:alt" content="${esc(meta.imageAlt || meta.article?.cardTitle || title)}">${meta.article || meta.service || path === '/cases' ? `\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">` : ''}${meta.article?.section ? `\n<meta property="article:section" content="${esc(meta.article.section)}">` : ''}${meta.article ? `\n<meta property="article:published_time" content="${esc(meta.article.publishedAt)}">\n<meta property="article:modified_time" content="${esc(meta.article.modifiedAt)}">` : ''}\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${esc(title)}">\n<meta name="twitter:description" content="${esc(description)}">\n<meta name="twitter:image" content="${esc(image)}">\n${verify.map(([name, value]) => `<meta name="${name}" content="${esc(value.trim())}">`).join('\n')}\n<script type="application/ld+json">${json(structured({ ...meta, image }, base))}</script>${readingSchema(meta,base)}`;
}
function replaceHead(html, meta, options) {
  return html.replace(/<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/, () => `<!-- SEO:START -->\n${head(meta, options)}\n<!-- SEO:END -->`);
}
function date(value) { return new Date(value).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }); }
module.exports = { NAME, CATEGORIES, esc, json, origin, indexable, canonicalPath, organization, structured, head, replaceHead, date };
