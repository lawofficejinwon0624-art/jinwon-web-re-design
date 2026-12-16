// 진원의 활동 페이지 — 활동 8건을 한 건씩, 사진과 함께
// 사진은 원래 비율 그대로 한 줄에 맞춰 놓는다(--ar = 가로 ÷ 세로). 누르면 크게 보기(js/sub.js)
import { esc, ico, pageHead, imgSize } from '../lib.mjs';
import { activitiesHead as head, activities } from '../data/activities.mjs';

const shot = (a, cap, n) => {
  const rel = `images/activities/${a.prefix}-${n}.webp`;
  const s = imgSize(rel);
  return `<figure class="shot" style="--ar:${(s.w / s.h).toFixed(3)}">
              <a class="shot__img" href="{{root}}${rel}" data-shot data-cap="${esc(cap)}" aria-label="${esc(cap)} — 사진 크게 보기">
                <img src="{{root}}${rel}" alt="${esc(cap)}" width="${s.w}" height="${s.h}" loading="lazy" decoding="async">
              </a>
              <figcaption>${esc(cap)}</figcaption>
            </figure>`;
};

/* 사진 비율이 섞여 있어 기준 높이(292px)로는 한 장만 다음 줄로 밀리는 활동:
   한 줄에 다 들어가는 높이가 220px 이상이면 그 높이로 맞춰 한 줄에 놓는다. (본문 폭 920px, 사진 사이 12px — css/pages.css 의 .shots 와 같은 값) */
const fit = (a) => {
  const n = a.photos.length;
  const gaps = 12 * (n - 1);
  const sum = a.photos.reduce((s, cap, i) => { const z = imgSize(`images/activities/${a.prefix}-${i + 1}.webp`); return s + z.w / z.h; }, 0);
  if (sum * 292 + gaps <= 920 || (920 - gaps) / sum < 220) return '';
  return ` style="--fit:min(292px, calc((min(100vw, 1065px) - ${145 + gaps}px) / ${sum.toFixed(3)} - 1px))"`;
};

const story = (a) => `<article class="story reveal" id="${a.id}" data-kind="${a.kind}">
          <header class="story__head">
            <p class="story__meta"><span class="tag">${esc(a.kindLabel)}</span>${a.badge ? `<span class="tag tag--blue">${esc(a.badge)}</span>` : ''}<span class="story__year">${esc(a.year)}</span></p>
            <h2 class="story__title">${esc(a.title)}</h2>
            <p class="story__desc">${esc(a.desc)}</p>
            ${a.link ? `<a class="textlink story__link" href="${esc(a.link.url)}" target="_blank" rel="noopener">${esc(a.link.label)}${ico('arrow-ur')}</a>` : ''}
          </header>
          <div class="shots" data-shots${fit(a)}>
            ${a.photos.map((cap, i) => shot(a, cap, i + 1)).join('\n            ')}
          </div>
        </article>`;

export default function activityPages() {
  const count = (k) => activities.filter((a) => a.kind === k).length;
  const content = `${pageHead({ eyebrow: head.eyebrow, title: head.title, lead: head.lead })}

  <section class="stories" data-nav="light">
    <div class="container">
      <div class="pfilter reveal">
        <div class="seg" id="storyFilter" role="group" aria-label="활동 구분">
          <button type="button" data-kind="all" aria-pressed="true">전체<b>${activities.length}</b></button>
          <button type="button" data-kind="field" aria-pressed="false">현장활동<b>${count('field')}</b></button>
          <button type="button" data-kind="mou" aria-pressed="false">협약·공익<b>${count('mou')}</b></button>
        </div>
        <p class="pfilter__hint">사진을 누르면 크게 볼 수 있습니다.</p>
      </div>
      <div class="stories__list">
        ${activities.map(story).join('\n\n        ')}
      </div>
      <p class="disclaimer disclaimer--left">${esc(head.fine)}</p>
    </div>
  </section>`;

  return [{
    file: 'activities.html',
    title: '진원의 활동',
    desc: `${head.lead} 법률사무소 진원의 현장 활동과 협약·공익 활동.`,
    navKey: 'activities',
    content,
  }];
}
