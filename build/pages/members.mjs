// 구성원 프로필 페이지 (9명) — members/<slug>.html
import { esc, ico, delay } from '../lib.mjs';
import { members } from '../data/members.mjs';

const photoStyle = (p) => `--w:${p.w}%;--t:${p.t}%;--l:${p.l}%`;
const srcset = (slug) => `{{root}}images/members/cut/${slug}-960.webp 960w, {{root}}images/members/cut/${slug}-1600.webp 1600w`;

/* 프로필 상단의 큰 사진: 화면에서 사진 칸은 최대 420px, 그 안에서 사진 폭은 --w % */
const bigPhoto = (m) => {
  const k = m.photo.w / 100;
  return `<div class="mphoto" style="${photoStyle(m.photo)}">
            <img src="{{root}}images/members/cut/${m.slug}-960.webp" srcset="${srcset(m.slug)}" sizes="(max-width: 860px) calc(${k.toFixed(2)} * (100vw - 48px)), ${Math.round(k * 420)}px" alt="${esc(m.name)} ${esc(m.role)}" width="${m.photo.width}" height="${m.photo.height}" decoding="async">
          </div>`;
};

const otherCard = (m, i) => {
  const k = m.photo.w / 100;
  return `<a class="member reveal"${delay(i % 4, 0.06)} href="{{root}}members/${m.slug}.html">
            <div class="mphoto" style="${photoStyle(m.photo)}">
              <img src="{{root}}images/members/cut/${m.slug}-960.webp" srcset="${srcset(m.slug)}" sizes="(max-width: 860px) calc(${(k * 0.5).toFixed(2)} * (100vw - 60px)), ${Math.round(k * 235)}px" alt="${esc(m.name)} ${esc(m.role)}" aria-hidden="true" width="${m.photo.width}" height="${m.photo.height}" loading="lazy" decoding="async">
            </div>
            <p class="member__name"><strong>${esc(m.name)}</strong>${esc(m.role)}</p>
            <p class="member__field">${esc(m.field)}</p>
          </a>`;
};

const list = (title, items) => (items.length ? `<section class="icard reveal">
            <h2 class="icard__title">${esc(title)}</h2>
            <ul class="icard__list">
              ${items.map((t) => `<li>${esc(t)}</li>`).join('\n              ')}
            </ul>
          </section>` : '');

export default function memberPages() {
  return members.map((m) => {
    const others = members.filter((o) => o.slug !== m.slug);
    const content = `<section class="mpro" data-nav="light">
    <div class="container">
      <a class="backlink reveal" href="{{root}}index.html#members">${ico('chev-l')}구성원 소개</a>
      <div class="mpro__grid">
        <div class="mpro__photo reveal">
          ${bigPhoto(m)}
        </div>
        <div class="mpro__body">
          <p class="mpro__role reveal">${esc(m.role)}</p>
          <h1 class="mpro__name reveal" style="--d:.05s">${esc(m.name)}</h1>
          <p class="mpro__field reveal" style="--d:.08s">${esc(m.field)}</p>
          <blockquote class="mpro__quote reveal" style="--d:.12s">“${esc(m.quote)}”</blockquote>
          <div class="mpro__bio reveal" style="--d:.16s">
            ${m.bio.map((p) => `<p>${esc(p)}</p>`).join('\n            ')}
          </div>
          <ul class="mpro__tags reveal" style="--d:.2s" aria-label="전문분야">
            ${m.tags.map((t) => `<li>${esc(t)}</li>`).join('')}
          </ul>
          ${list('주요 경력', m.career)}
          ${list('자격 · 이력', m.creds)}
          ${m.slug === 'kwon-jinwon' ? `<a class="textlink" href="{{root}}cases.html">담당한 교통사고 형사사건 판결 보기${ico('chev')}</a>
          ` : ''}<div class="mpro__cta reveal">
            <a class="btn btn--primary" href="#consult">빠른 상담신청</a>
            <a class="btn btn--soft" href="tel:15514308">${ico('phone')}전화상담 1551-4308</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="mothers" data-nav="light">
    <div class="container">
      <div class="mothers__head">
        <h2 class="h-lg reveal">함께하는 구성원</h2>
        <a class="textlink reveal" href="{{root}}index.html#members">구성원 전체 보기${ico('chev')}</a>
      </div>
      <div class="members__grid">
        ${others.map(otherCard).join('\n        ')}
      </div>
    </div>
  </section>`;
    return {
      file: `members/${m.slug}.html`,
      title: `${m.name} ${m.role}`,
      desc: `${m.name} ${m.role} — ${m.field}. ${m.quote}`,
      navKey: 'members',
      content,
    };
  });
}
