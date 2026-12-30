'use strict';
const seo = require('./seo.cjs');
const { secure } = require('./security.cjs');
const { createContent, validSlug } = require('./content.cjs');
const render = require('./render.cjs');
const guides = require('./column-guides.cjs');
const tools = require('./column-tools.cjs');

function createSiteHandler({ env = process.env, content = createContent({ env }), pages = require('./generated/pages.json') } = {}) {
  return async function site(req, res) {
    secure(res);
    const canIndex = seo.indexable(req, env);
    const options = { env, canIndex };
    const send = (status, body, type = 'text/html; charset=utf-8', { cache = true, noindex = false } = {}) => {
      res.statusCode = status;
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', status === 200 && cache && canIndex ? 'public, max-age=0, s-maxage=60, must-revalidate' : 'no-store');
      res.setHeader('X-Robots-Tag', canIndex && status === 200 && !noindex ? 'index, follow, max-image-preview:large' : 'noindex, follow');
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const errorPage = (status, title, text) => send(status, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${seo.esc(title)} | 법률사무소 진원</title><link rel="stylesheet" href="/css/style.css"></head><body><main class="container" style="padding:100px 24px"><h1>${seo.esc(title)}</h1><p>${seo.esc(text)}</p><p><a href="/columns">진원 칼럼</a> · <a href="/">홈으로</a> · <a href="tel:15514308">1551-4308</a></p></main></body></html>`);
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); return send(405, 'Method not allowed', 'text/plain; charset=utf-8'); }
    if ((req.url || '').length > 2048) return errorPage(414, '주소가 너무 깁니다', '올바른 주소로 다시 접속해 주세요.');
    try {
      let rawPath;
      try { rawPath = decodeURIComponent(req.url.split('?')[0]); } catch { return errorPage(400, '잘못된 요청입니다', '주소를 확인해 주세요.'); }
      if (/(?:^|\/)\.\.(?:\/|$)/.test(rawPath)) return errorPage(404, '페이지를 찾을 수 없습니다', '주소를 확인해 주세요.');
      const url = new URL(req.url, 'https://local.invalid');
      const route = url.searchParams.get('route') || url.pathname;
      if (!route.startsWith('/') || route.startsWith('//') || /[\u0000-\u0020\u007f\\?#]/.test(route) || /(?:^|\/)\.\.(?:\/|$)/.test(route) || url.searchParams.getAll('route').length > 1) return errorPage(400, '잘못된 요청입니다', '주소를 확인해 주세요.');
      const redirect = destination => {
        if (!destination.startsWith('/') || destination.startsWith('//') || /[\u0000-\u001f\u007f\\]/.test(destination)) return errorPage(400, '잘못된 요청입니다', '주소를 확인해 주세요.');
        res.statusCode = 308; res.setHeader('Location', destination); res.setHeader('Cache-Control', 'no-store'); res.end();
      };
      const externalParams = new URLSearchParams(url.searchParams); externalParams.delete('route');
      const search = externalParams.size ? '?' + externalParams.toString() : '';
      if (route.endsWith('.html')) return redirect((route === '/index.html' ? '/' : route.slice(0, -5)) + search);
      if (route.length > 1 && route.endsWith('/')) return redirect(route.slice(0, -1) + search);
      const aliases = { '/members': '/#members', '/location': '/#location', '/consult': '/#consult' };
      if (aliases[route]) return redirect(aliases[route].replace('/#', '/' + search + '#'));
      if (route === '/api/ai/knowledge') {
        const data = JSON.parse(pages['/ai'].html.match(/<script[^>]+id="aiData"[^>]*>(.*?)<\/script>/s)[1]);
        const knowledge = data.qna.map(q => ({ id: 'question-' + q.id, title: q.q, url: seo.origin(env) + '/' + q.href.replace(/\.html(?=#|$)/, ''), topic: q.topic,
          text: [q.summary, q.detail, ...q.checks].join('\n'), keywords: [], verifiedAt: (q.checked.match(/\d+/g) || []).join('-'),
          references: q.sources.map(s => ({ title: s.label, url: s.url })) }));
        return send(200, seo.json(knowledge), 'application/json; charset=utf-8', { noindex: true });
      }
      if (route === '/robots.txt') {
        const directives = "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /review/\nDisallow: /build/\nDisallow: /server/\nDisallow: /docs/\n\nUser-agent: Yeti\nAllow: /\nDisallow: /api/\nDisallow: /review/\nDisallow: /build/\nDisallow: /server/\nDisallow: /docs/\n";
        return send(200, directives + (canIndex ? `\nSitemap: ${seo.origin(env)}/sitemap.xml\n` : '\n# Preview: HTML responses carry noindex.\n'), 'text/plain; charset=utf-8', { noindex: true });
      }
      if (route === '/sitemap.xml') return send(200, render.sitemap(pages, await content.manifest(), env), 'application/xml; charset=utf-8', { noindex: true });
      if (route === '/rss.xml' || route === '/columns/feed.xml') return send(200, await render.rss(await content.feed(50), route, env), 'application/rss+xml; charset=utf-8', { noindex: true });
      if (route === '/columns') {
        const category = url.searchParams.get('category') || url.searchParams.get('cat') || '';
        const rawPage = url.searchParams.get('page') || '1';
        if ((category && !Object.hasOwn(seo.CATEGORIES, category)) || !/^[1-9]\d{0,3}$/.test(rawPage) || Number(rawPage) > 5000) return errorPage(404, '칼럼 목록을 찾을 수 없습니다', '분야와 페이지를 확인해 주세요.');
        const result = await content.list(Number(rawPage), category);
        if (result.page > 1 && !result.items.length) return errorPage(404, '칼럼 목록을 찾을 수 없습니다', '마지막 페이지를 넘어선 주소입니다.');
        const topics = !category && result.page === 1 ? await guides.topicRows(content, result) : [];
        return send(200, render.listing(pages['/columns'].html, result, category, options, topics), undefined, { noindex: Boolean(category) || result.total === 0 });
      }
      if (route.startsWith('/columns/')) {
        const match = route.match(/^\/columns\/([^/]+)(\/card\.png)?$/);
        if (!match || !validSlug(match[1])) return errorPage(404, '칼럼을 찾을 수 없습니다', '주소가 변경되었거나 공개가 종료된 글입니다.');
        const article = await content.detail(match[1]);
        if (!article) return errorPage(404, '칼럼을 찾을 수 없습니다', '주소가 변경되었거나 공개가 종료된 글입니다.');
        if (match[2]) return send(200, require('./card.cjs').renderCard(article, undefined, url.searchParams.get('layout') === 'square'), 'image/png');
        let related = [];
        try { related = render.relatedColumns(article, (await content.list(1, article.category, 1200)).items); } catch { /* Optional cards must not delay the available article for the full upstream timeout. */ }
        return send(200, await render.article(pages['/columns'].html, article, related, { ...options, review: tools.review(article, pages) }));
      }
      const page = pages[route];
      if (!page) return errorPage(404, '페이지를 찾을 수 없습니다', '주소를 확인해 주세요.');
      let html = page.html;
      if (route === '/') {
        // A backend outage may leave the homepage available, but never returns stale article bodies as current.
        try {
          const [recent, manifest] = await Promise.allSettled([content.list(), content.manifest?.(1200)]);
          if (!recent.value) throw recent.reason;
          html = render.homepage(html, recent.value.items, options, page.meta, manifest.value || []);
        }
        catch { html = seo.replaceHead(html, page.meta, options); }
      } else {
        if (tools.teamSlugs.some(slug => route === '/members/' + slug)) {
          // Link only confirmed published editions. Profile rendering must
          // stay available even if the optional list cannot be reached.
          try {
            const links = tools.featured(await content.manifest(1100));
            if (links) html = html.replace('<section class="mothers"', () => `<div class="container">${links}</div><section class="mothers"`);
          } catch { /* Keep the unmodified profile. */ }
        }
        if (route === '/legal') {
          // Only the checked edition has the section and table described by this link.
          const slug = 'traffic-ten-vs-twelve-major-violations';
          let guide = '';
          try {
            const row = (await content.manifest(1100)).find(item => item.slug === slug);
            if (row && tools.material(row)) {
              guide = `<p>신호위반이 쟁점이라면 영상에서 신호가 바뀐 순간과 차량이 정지선을 지난 순간을 따로 표시해 보세요.</p>
                <p><a class="textlink" href="/columns/${slug}#section-1">12대중과실 유형별 확인 자료 보기 →</a></p>`;
            }
          } catch { /* The original guide must remain available without HQ. */ }
          html = html.replace('<!-- LEGAL-EVIDENCE -->', guide);
        }
        if (route === '/practice') {
          // A missing optional response must not suppress the other links.
          const [recent, published] = await Promise.allSettled([
            content.list(1, '', 1200), content.manifest?.(1200)
          ]);
          html = render.practiceColumns(html, recent.value?.items || [], published.value || []);
        }
        if (route === '/ai') {
          const latest = (await content.latest(60)).items;
          const aiData = JSON.parse(html.match(/<script[^>]+id="aiData"[^>]*>(.*?)<\/script>/s)[1]);
          const pins = [...new Set(aiData.topics.flatMap(t => t.presets).map(p => p.ref).filter(ref => ref.startsWith('column:')).map(ref => ref.slice(7)))].filter(slug => !latest.some(c => c.slug === slug));
          const pinned = await Promise.all(pins.map(slug => content.detail(slug)));
          html = render.updateAi(html, [...latest, ...pinned.filter(Boolean)]);
        }
        const category = route.match(/^\/ai\/(traffic|industrial|insurance)$/)?.[1];
        if (category) {
          try {
            const { total, items } = await content.list(1, category);
            html = html.replace(/(<small data-column-count="[^"]+">)[^<]*(<\/small>)/, (_, start, end) => `${start}${seo.esc(seo.CATEGORIES[category])} 칼럼 ${total}편${end}`);
            const related = items.filter((item, i) => i < 2 || tools.material(item)).map(item => `<li><a href="/columns/${seo.esc(item.slug)}">${seo.esc(item.title)}</a></li>`).join('');
            html = html.replace(/<!-- TOPIC-COLUMNS:START -->[\s\S]*?<!-- TOPIC-COLUMNS:END -->/, () => related ? `<section class="qa__box"><h2 class="qa__q">함께 읽을 ${seo.esc(seo.CATEGORIES[category])} 칼럼</h2><ul class="srcs">${related}</ul></section>` : '');
          }
          catch { /* Public Q&A remains readable when the optional count is unavailable. */ }
        }
        html = seo.replaceHead(html, page.meta, options);
      }
      return send(200, html, undefined, { noindex: page.meta.noindex });
    } catch {
      res.setHeader('Retry-After', '60');
      return errorPage(503, '잠시 후 다시 확인해 주세요', '현재 자료를 불러오지 못했습니다. 상담이 필요하시면 전화로 문의해 주세요.');
    }
  };
}
module.exports = { createSiteHandler };
