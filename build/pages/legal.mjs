// 법률가이드 페이지 — 사건 진행 절차 · 법률 상식 · 최신 법률 동향 · 언론 보도 · 자주 묻는 질문
import { esc, ico, delay, pageHead } from '../lib.mjs';
import { legalHead, process as flow, tips, updates, press, faq } from '../data/legal.mjs';

const SECTIONS = [
  ['flow', '사건 진행 절차'],
  ['tips', '법률 상식'],
  ['updates', '최신 법률 동향'],
  ['press', '언론 보도'],
  ['faq', '자주 묻는 질문'],
];

const step = (s, i) => {
  const guide = s.evidenceGuide ? '<!-- LEGAL-EVIDENCE -->' : '';
  return `<li class="reveal"><b>${String(i + 1).padStart(2, '0')}</b><div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${guide}</div></li>`;
};

const tip = (t, i) => `<a class="tip tone--${t.tone} reveal"${delay(i % 3)} href="${t.href}">
          <span class="ttag">${esc(t.cat)}</span>
          <h3 class="tip__title">${esc(t.title)}</h3>
          <p class="tip__text">${esc(t.text)}</p>
          <span class="tip__go">${esc(t.go)}${ico('chev')}</span>
        </a>`;

const update = (u) => `<li class="row reveal">
          <span class="row__date">${esc(u.date)}</span>
          <div class="row__main">
            <p class="row__meta"><span class="ttag">${esc(u.kind)}</span></p>
            <p class="row__title">${esc(u.title)}</p>
            <span class="row__hash">${esc(u.tag)}</span>
          </div>
        </li>`;

const pressRow = (p) => {
  const inner = `<span class="row__date">${esc(p.date)}</span>
          <div class="row__main">
            <p class="row__meta"><span class="ttag${p.kind === '언론보도' ? ' tone--blue' : ''}">${esc(p.kind)}</span><span>${esc(p.outlet)}</span></p>
            <p class="row__title">${esc(p.title)}</p>
          </div>`;
  return p.url
    ? `<li class="reveal"><a class="row row--link" href="${esc(p.url)}" target="_blank" rel="noopener">
          ${inner}
          <span class="row__go" aria-hidden="true">${ico('arrow-ur')}</span>
        </a></li>`
    : `<li class="row reveal">
          ${inner}
        </li>`;
};

const qa = (f) => `<details class="faq__item reveal" name="faq">
            <summary><span class="faq__q" aria-hidden="true">Q</span><span class="faq__title">${esc(f.q)}</span>${ico('chev-d')}</summary>
            <div class="faq__a">
              ${f.a.map((p) => `<p>${esc(p)}</p>`).join('\n              ')}
            </div>
          </details>`;

export default function legalPages() {
  const content = `${pageHead(legalHead)}

  <div class="subnav" id="subnav">
    <div class="container">
      <nav class="subnav__in" aria-label="법률가이드 바로가기">
        ${SECTIONS.map(([id, label], i) => `<a href="#${id}" data-spy-link="${id}"${i === 0 ? ' aria-current="true"' : ''}>${esc(label)}</a>`).join('\n        ')}
      </nav>
    </div>
  </div>

  <section class="gsec" id="flow" data-nav="light" data-spy>
    <div class="container split">
      <div class="split__head">
        <h2 class="h-lg reveal">${esc(flow.title)}</h2>
        <p class="lead reveal" style="--d:.06s">상담부터 판결까지, 각 단계에서 진원이 하는 일입니다.</p>
      </div>
      <ol class="vsteps">
        ${flow.steps.map(step).join('\n        ')}
      </ol>
    </div>
  </section>

  <section class="gsec gsec--grey" id="tips" data-nav="light" data-spy>
    <div class="container">
      <div class="gsec__head">
        <h2 class="h-lg reveal">${esc(tips.title)}</h2>
        <p class="lead reveal" style="--d:.06s">${esc(tips.lead)}</p>
      </div>
      <div class="tips">
        ${tips.items.map(tip).join('\n        ')}
      </div>
    </div>
  </section>

  <section class="gsec" id="updates" data-nav="light" data-spy>
    <div class="container">
      <div class="gsec__head gsec__head--row">
        <h2 class="h-lg reveal">${esc(updates.title)}</h2>
        <span class="stamp reveal">${esc(updates.stamp)}</span>
      </div>
      <ul class="rows">
        ${updates.items.map(update).join('\n        ')}
      </ul>
    </div>
  </section>

  <section class="gsec gsec--grey" id="press" data-nav="light" data-spy>
    <div class="container">
      <div class="gsec__head">
        <h2 class="h-lg reveal">${esc(press.title)}</h2>
      </div>
      <ul class="rows">
        ${press.items.map(pressRow).join('\n        ')}
      </ul>
    </div>
  </section>

  <section class="gsec" id="faq" data-nav="light" data-spy>
    <div class="container split">
      <div class="split__head">
        <h2 class="h-lg reveal">${esc(faq.title)}</h2>
        <p class="lead reveal" style="--d:.06s">${esc(faq.lead)}</p>
        <a class="btn btn--primary split__btn reveal" style="--d:.12s" href="#consult">빠른 상담신청</a>
      </div>
      <div class="faq">
        ${faq.items.map(qa).join('\n        ')}
      </div>
    </div>
    <div class="container">
      <p class="disclaimer disclaimer--left">* 이 페이지는 일반적인 법률 정보를 제공하며 개별 사건의 결론을 보장하지 않습니다. 구체적인 사실관계와 적용 법령에 따라 판단이 달라질 수 있습니다.</p>
    </div>
  </section>`;

  return [{
    file: 'legal.html',
    title: '법률가이드',
    desc: `${legalHead.lead} 사건 진행 절차, 꼭 알아야 할 법률 상식, 최신 법률 동향, 자주 묻는 질문.`,
    navKey: 'legal',
    content,
  }];
}
