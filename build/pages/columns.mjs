// 진원 칼럼 — 목록(columns.html) + 글 24편(columns/<slug>.html)
// 글 본문은 기존 사이트의 칼럼을 그대로 옮긴 것(build/data/columns.json)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc, br, ico, delay, pageHead, crumbs, CATS, AREA_SHORT } from '../lib.mjs';

export const columns = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/data/columns.json'), 'utf8'));
const bySlug = new Map(columns.map((c) => [c.slug, c]));

/* 글 카드 (목록 · 함께 읽으면 좋은 이야기) */
export const columnCard = (c, i = 0) => `<a class="post post--text tone--${CATS[c.cat].tone} reveal"${delay(i % 3)} href="{{root}}columns/${c.slug}.html" data-cat="${c.cat}">
            <div class="post__body">
              <span class="ttag">${esc(c.catLabel)}</span>
              <h3 class="post__title">${esc(c.title)}</h3>
              <p class="post__sum">${esc(c.summary)}</p>
              <p class="post__date">${esc(c.date)}</p>
            </div>
          </a>`;

const listPage = () => {
  /* 글이 있는 분야만 고르기 버튼으로 만든다 (법률 이야기는 글이 생기면 자동으로 나타난다) */
  const cats = Object.keys(CATS).filter((k) => columns.some((c) => c.cat === k));
  const content = `${pageHead({
    eyebrow: '진원 칼럼',
    title: '일상 속 질문에,\n법률의 답을 더합니다.',
    lead: '막막한 순간에 필요한 이야기. 사건의 쟁점부터 놓치기 쉬운 권리까지, 진원이 차분히 짚어드립니다.',
  })}

  <section class="clist" data-nav="light">
    <div class="container">
      <div class="cfilter reveal" id="colFilter" role="group" aria-label="칼럼 분야 고르기">
        <button type="button" class="fchip" data-cat="all" aria-pressed="true">전체<b>${columns.length}</b></button>
        ${cats.map((k) => `<button type="button" class="fchip" data-cat="${k}" aria-pressed="false">${esc(CATS[k].label)}<b>${columns.filter((c) => c.cat === k).length}</b></button>`).join('\n        ')}
      </div>
      <div class="journal__grid" id="colGrid">
        ${columns.map((c, i) => columnCard(c, i)).join('\n        ')}
      </div>
      <div class="clist__more" id="colMoreWrap" hidden>
        <button type="button" class="btn btn--soft" id="colMore">칼럼 더 보기</button>
      </div>
    </div>
  </section>`;
  return {
    file: 'columns.html',
    title: '진원 칼럼',
    desc: '교통사고, 산재사고, 질병·진단금 — 사건의 쟁점부터 놓치기 쉬운 권리까지, 법률사무소 진원이 차분히 짚어드리는 법률 칼럼.',
    navKey: 'columns',
    content,
  };
};

const articlePage = (c) => {
  const cat = CATS[c.cat];
  const related = c.related.map((s) => bySlug.get(s)).filter(Boolean);
  const content = `<article class="art" data-nav="light">
    <div class="container">
      ${crumbs([
    { label: '홈', href: '{{root}}index.html' },
    { label: '진원 칼럼', href: '{{root}}columns.html' },
    { label: c.catLabel, href: `{{root}}columns.html?cat=${c.cat}` },
  ])}
      <header class="art__head">
        <p class="art__cat tone--${cat.tone}"><span class="ttag">${esc(c.catLabel)}</span><span class="art__brand">JINWON JOURNAL</span></p>
        <h1 class="art__title">${esc(c.title)}</h1>
        <p class="art__deck">${esc(c.deck)}</p>
        <p class="art__meta"><span>법률사무소 진원</span><span>발행 ${esc(c.date)}</span></p>
      </header>
      <div class="art__grid">
        <aside class="toc" aria-label="이 글에서 살펴볼 내용">
          <p class="toc__title">이 글에서 살펴볼 내용</p>
          <ol class="toc__list">
            ${c.toc.map((t) => `<li><a href="#${t.id}" data-toc="${t.id}"><b>${t.no}</b><span>${esc(t.title)}</span></a></li>`).join('\n            ')}
          </ol>
        </aside>
        <div class="prose">
          ${c.body}
        </div>
      </div>
      <div class="artcta reveal">
        <div>
          <h2 class="artcta__title">${br(c.note.title)}</h2>
          <p>${esc(c.note.text)}</p>
        </div>
        <a class="btn btn--primary" href="#consult">내 사건 상담하기</a>
      </div>
      ${related.length ? `<section class="related" aria-label="함께 읽으면 좋은 이야기">
        <div class="related__head">
          <h2 class="h-lg reveal">함께 읽으면 좋은 이야기</h2>
          <a class="textlink reveal" href="{{root}}columns.html">칼럼 목록으로${ico('chev')}</a>
        </div>
        <div class="journal__grid journal__grid--2">
          ${related.map((r, i) => columnCard(r, i)).join('\n          ')}
        </div>
      </section>` : ''}
    </div>
  </article>`;
  return {
    file: `columns/${c.slug}.html`,
    title: c.title,
    desc: c.summary,
    navKey: 'columns',
    area: AREA_SHORT[cat.practice] || '',
    content,
  };
};

export default function columnPages() {
  return [listPage(), ...columns.map(articlePage)];
}
