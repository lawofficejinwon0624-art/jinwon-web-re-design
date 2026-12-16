'use strict';
const sanitizeHtml = require('./generated/sanitize.cjs');
const { esc, origin } = require('./seo.cjs');
const IMAGES = {
  '/images/columns/industrial-worker.webp': '안전모를 착용한 근로자가 작업 현장을 살펴보는 모습',
  '/images/columns/consultation-documents.webp': '상담 테이블에서 사건 관련 자료를 함께 정리하는 모습',
  '/images/columns/traffic-road.webp': '비가 내린 도심 도로와 횡단보도 옆의 자동차',
  '/images/columns/medical-records.webp': '진료실 책상에 놓인 자료와 청진기',
};
function cover(article) {
  if (Object.hasOwn(IMAGES, article.coverImage)) return article.coverImage;
  return '/images/columns/' + ({ traffic: 'traffic-road', industrial: 'industrial-worker', insurance: 'medical-records', general: 'consultation-documents' }[article.category] || 'consultation-documents') + '.webp';
}
function link(value, env) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f\\]/.test(value)) return '';
  try {
    const base = origin(env), u = new URL(value, base);
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol) || u.username || u.password) return '';
    if (u.origin === base || ['jinwonlaw.co.kr', 'www.jinwonlaw.co.kr'].includes(u.hostname)) return u.pathname.replace(/\.html$/, '') + u.search + u.hash;
    return u.href;
  } catch { return ''; }
}
async function renderMarkdown(article, { env = process.env, absolute = false } = {}) {
  const { Marked } = await import('marked');
  let headingNumber = 0;
  const headings = [];
  const sources = new Set(), images = new Set();
  const photos = article.bodyImages?.length ? article.bodyImages : [1, 3].map(n => ({ afterHeading: n, src: cover(article), caption: '이해를 돕기 위해 제작한 이미지입니다.' }));
  const parser = new Marked({ gfm: true, breaks: false, renderer: {
    html() { return ''; },
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens);
      const level = Math.max(2, depth);
      if (level !== 2) return `<h${level}>${inner}</h${level}>`;
      const n = ++headingNumber, id = 'section-' + n;
      headings.push({ id, title: sanitizeHtml(inner, { allowedTags: [], allowedAttributes: {} }) });
      const photo = photos.find(p => p.afterHeading === n && Object.hasOwn(IMAGES, p.src));
      const figure = photo ? `<figure class="artphoto"><img src="${esc(photo.src)}" width="1600" height="900" loading="lazy" decoding="async" alt="${esc(photo.alt?.trim() || IMAGES[photo.src] || article.title)}"><figcaption>${esc(photo.caption?.trim() || '이해를 돕기 위해 제작한 이미지입니다.')}</figcaption></figure>` : '';
      return `<h2 id="${id}">${inner}</h2>${figure}`;
    },
    image({ href, text }) {
      if (!Object.hasOwn(IMAGES, href)) return '';
      return `<img src="${esc(href)}" alt="${esc(text?.trim() || IMAGES[href] || article.title)}" width="1600" height="900" loading="lazy" decoding="async">`;
    },
  } });
  const raw = parser.parse(article.body);
  const html = sanitizeHtml(raw, {
    allowedTags: ['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'strong', 'em', 'del', 'blockquote', 'pre', 'code', 'br', 'hr', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'img'],
    allowedAttributes: { a: ['href', 'rel'], h2: ['id'], ol: ['start'], th: ['align'], td: ['align'], figure: ['class'], img: ['src', 'alt', 'width', 'height', 'loading', 'decoding'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'], allowProtocolRelative: false,
    transformTags: {
      a(tagName, attributes) {
        let href = link(attributes.href, env);
        // Only identify public primary sources actually linked in the article.
        if (href.startsWith('https://')) {
          const url = new URL(href);
          if (/(?:^|\.)go\.kr$/.test(url.hostname) && url.pathname !== '/') sources.add(href);
        }
        if (absolute && href) href = new URL(href, origin(env) + '/columns/' + article.slug).href;
        return { tagName, attribs: href ? { href, rel: 'noopener noreferrer' } : {} };
      },
      img(tagName, attributes) {
        const src = Object.hasOwn(IMAGES, attributes.src) ? attributes.src : '';
        if (src) images.add(src);
        return { tagName, attribs: { ...attributes, src: absolute && src ? origin(env) + src : src, alt: attributes.alt?.trim() || IMAGES[src] || article.title } };
      },
    },
  }).replace(/<table>/g, '<div class="tablewrap"><table>').replace(/<\/table>/g, '</table></div>');
  return { html, headings, sources: [...sources], images: [...images] };
}
module.exports = { IMAGES, cover, link, renderMarkdown };
