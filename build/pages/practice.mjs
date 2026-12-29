// 업무분야 페이지 — 홈과 같은 문구·그래픽을 여섯 분야 모두 펼쳐 보여 준다
// 문구 출처: 기존 사이트 업무분야 페이지. 이혼·가사, 상속은 뺐고 형사일반 + 성범죄는 '형사사건'으로 묶었다.
import { esc, ico, fico, delay, pageHead } from '../lib.mjs';
import { fields } from '../data/property.mjs';
import { propertyDeck } from './property-cards.mjs';
import { propertyEntry } from './property.mjs';

const VIZ = {
  ratio: () => `<div class="vz vz-ratio">
        <div class="vz-ratio__row"><span>당초</span><div class="vz-bar"><i class="a">80</i><i class="b">20</i></div></div>
        <div class="vz-ratio__row vz-ratio__row--after"><span>항소심</span><div class="vz-bar"><i class="a">20</i><i class="b">80</i></div></div>
      </div>`,
  grade: (from, to, chip) => `<div class="vz vz-grade"><span class="vz-grade__from">${from}</span>${ico('arrow')}<span class="vz-grade__to">${to}</span>${chip ? `<span class="vz-grade__chip">${chip}</span>` : ''}</div>`,
  track: (a, b) => `<div class="vz vz-track"><div class="vz-track__lane"><i></i><span>${a}</span></div><div class="vz-track__lane"><i></i><span>${b}</span></div><b class="vz-track__join">병행</b></div>`,
  stamp: (no, ok) => `<div class="vz vz-stamp"><div class="vz-stamp__paper"><i></i><i></i><i></i><span class="vz-stamp__no">${no}</span></div><span class="vz-stamp__ok">${ok}</span></div>`,
  gap: (a, b) => `<div class="vz vz-gap"><div class="vz-gap__col"><em>차이</em><i style="--h:40%"></i><span>${a}</span></div><div class="vz-gap__col vz-gap__col--full"><i style="--h:78%"></i><span>${b}</span></div></div>`,
  stack: (base, top, sub) => `<div class="vz vz-stack"><div class="vz-stack__top"><b>${top}</b><span>${sub}</span></div><div class="vz-stack__base">${base}</div></div>`,
  shield: () => `<div class="vz vz-shield"><span class="vz-shield__core">${ico('shield')}</span></div>`,
  multi: (a, b, x, wa, wb) => `<div class="vz vz-multi"><div class="vz-multi__row"><span>${a}</span><i style="--w:${wa}%"></i></div><div class="vz-multi__row vz-multi__row--on"><span>${b}</span><i style="--w:${wb}%"><b>${x}</b></i></div></div>`,
};

const AREAS = [
  {
    id: 'traffic', kind: 'core', no: '01', name: '교통사고 사망 · 중상해', short: '교통사고 사망·중상해',
    title: '현장확인 즉시 대응',
    desc: '사고 직후의 현장 증거가 배상액을 결정합니다. 블랙박스·CCTV 확보, 과실비율 재산정, 후유장해 평가까지 21년 경력 손해사정사와 변호사가 한 팀으로 움직입니다.',
    /* 교통사고는 피해자·가해자 양쪽 모두를 다룬다 (홈 '주력 분야' 카드와 같은 문구) */
    sides: {
      title: '한 번의 사고로 누구든 가해자도, 피해자도 될 수 있습니다',
      text: '어느 쪽에 서게 되든 전문적인 대응이 필요합니다. 피해자에게는 과실비율과 손해배상을, 가해자에게는 수사 대응과 형사합의를 처음부터 함께 준비합니다.',
      guide: {
        question: '진단서에 적힌 치료 기간만으로 중상해 여부를 알 수 있을까요?',
        href: 'columns/traffic-serious-injury-criminal-liability.html#section-1',
        label: '교통사고 중상해 판단 기준표 보기',
      },
      cols: [
        { who: '피해자', title: '과실 · 손해배상 검토', rows: [['cam', '#3182f6', '블랙박스 · CCTV', '확보'], ['pie', '#fe9800', '과실비율', '재산정'], ['plus', '#03b26c', '후유장해', '평가'], ['cash', '#8b5cf6', '손해배상', '산정']] },
        { who: '가해자', title: '수사 · 합의 대응', rows: [['shield', '#3182f6', '경찰 · 검찰 조사', '대응'], ['people', '#fe9800', '형사합의', '진행'], ['doc', '#18a5a5', '보험 처리', '확인'], ['court', '#8b5cf6', '재판', '대응']] },
      ],
    },
    cards: [
      { tone: 'photo', img: 'images/activities/yesan-field-1.webp', alt: '예산 사고 지점 및 주변 시야 확인', title: '사고현장 즉시 출동 · 증거보전', quote: '사고 직후의 현장 증거가 배상액을 결정합니다.' },
      { tone: 'grey', title: '과실비율 이의 및 재산정', quote: '80:20이 20:80이 된 것은 우연이 아닙니다.', viz: ['ratio'] },
      { tone: 'sky', title: '후유장해 · 일실수입 정밀 산정', quote: '상해급수 7급 → 5급 인정', viz: ['grade', '7급', '5급'] },
      { tone: 'grey', title: '형사합의 및 민사 손해배상 병행', quote: '21년 경력 손해사정사와 변호사가 한 팀으로 움직입니다.', viz: ['track', '형사합의', '민사 손해배상'] },
    ],
    result: { label: '진원이 만든 결과', count: '4.2', unit: '배', text: '보험사 제시액 대비 확정 배상액', note: '2026 항소심 승소사례', cta: '교통사고 상담 신청' },
    more: { cat: 'traffic', catLabel: '교통사고 칼럼', qnaLabel: '교통사고 공개 문답' },
  },
  {
    id: 'industrial', kind: 'core', no: '02', name: '산재 · 근재', short: '산재·근재',
    title: '산재보험 위에, 근재보험까지',
    desc: '산재 승인만으로는 손해가 다 메워지지 않습니다. 산재보험이 보전하지 않는 위자료와 일실수입 차액은 사업주의 근로자재해보상책임보험(근재)에서 따로 청구해야 합니다. 21년 경력 손해사정사와 변호사가 두 절차를 함께 설계합니다.',
    cards: [
      { tone: 'grey', title: '산재 신청 · 불승인 재심 대응', quote: '산재 불승인 처분 취소 · 요양 승인', viz: ['stamp', '불승인', '요양 승인'] },
      { tone: 'sky', title: '장해등급 판정 이의 및 재평가', quote: '산재급여와 실제 손해의 차이, 후유장해와 위자료까지 검토가 필요합니다.', viz: ['gap', '산재급여', '실제 손해'] },
      { tone: 'dark', title: '근재보험 초과손해 청구', quote: '근재보험 초과손해 1.2억 원 추가 청구 인용', viz: ['stack', '산재보험', '+1.2억 원', '근재보험 초과손해'] },
      { tone: 'photo', img: 'images/industrial-scene.webp', alt: '산업재해 발생 현장 예시', title: '사업주 상대 손해배상 병행', quote: '산재 승인만으로는 손해가 다 메워지지 않습니다.' },
    ],
    result: { label: '진원의 대응 범위', big: '산재 · 근재', text: '산재 신청부터 추가 손해 검토까지', cta: '산재·근재 상담 신청' },
    more: { cat: 'industrial', catLabel: '산재사고 칼럼', qnaLabel: '산재사고 공개 문답' },
  },
  {
    id: 'insurance', kind: 'core', no: '03', name: '보험분쟁 · 손해사정', short: '보험분쟁·손해사정',
    title: '보험사의 계산식을 역산합니다',
    desc: '보험금 부지급과 일방적 삭감, 채무부존재 소송에 맞서 계약자의 권리를 지킵니다. 21년 경력 손해사정사가 후유장해 평가와 손해액 산정을 소송 전 단계부터 함께 설계합니다.',
    cards: [
      { tone: 'grey', title: '보험금 청구 소송 · 지급거절 대응', quote: '지급 거절 → 약관 재검토 후 보험금 전액 인정', viz: ['stamp', '지급 거절', '전액 지급'] },
      { tone: 'dark', title: '채무부존재확인 소송 방어', quote: '보험금 부지급과 일방적 삭감, 채무부존재 소송에 맞서 계약자의 권리를 지킵니다.', viz: ['shield'] },
      { tone: 'sky', title: '후유장해 등급 평가 · 재산정', quote: '후유장해 12급 → 9급 상향', viz: ['grade', '12급', '9급', '합의금 2.8배'] },
      { tone: 'grey', title: '일실수입 · 위자료 정밀 산정', quote: '일실수입 재산정 · 보험사 제시액 2.1배 합의', viz: ['multi', '보험사 제시액', '합의', '2.1배', 38, 80] },
    ],
    result: { label: '진원이 만든 결과', big: '전액 지급', text: '지급 거절 → 약관 재검토 후 보험금 전액 인정', note: '2026 보험금 분쟁 사례', cta: '보험분쟁 상담 신청' },
    more: { cat: 'insurance', catLabel: '질병·진단금 칼럼', qnaLabel: '질병·진단금 공개 문답' },
  },
  {
    id: 'criminal', kind: 'support', name: '형사사건', short: '형사사건',
    title: '수사부터 재판까지 전 과정 동행',
    desc: '고소·고발, 경찰·검찰 조사 동석, 구속영장 대응, 공판 변론까지 형사절차 전반을 수행합니다. 성범죄 사건은 무고한 피의자의 방어와 피해자의 권리 보호, 양쪽 모두에서 절차의 첫 단계부터 동행합니다.',
    items: ['조사 동석 · 의견서 제출', '구속영장 실질심사 대응', '공판 변론 · 양형자료', '수사 초기 진술 전략', '디지털 증거 분석', '피해자 국선 대리'],
    icons: ['users', 'shield', 'doc', 'chat', 'search', 'shield'],
  },
];

const card = (c, i) => `<div class="card card--${c.tone} reveal"${delay(i % 2)}>
            ${c.img ? `<img class="card__bg" src="{{root}}${c.img}" alt="${esc(c.alt)}" loading="lazy" decoding="async">` : ''}
            <h3 class="card__title">${esc(c.title)}</h3>
            <p class="card__quote">${esc(c.quote)}</p>
            ${c.viz ? `<div class="card__viz">${VIZ[c.viz[0]](...c.viz.slice(1))}</div>` : ''}
          </div>`;

const sides = (s) => `<div class="sides reveal">
          <div class="sides__text">
            <h3 class="sides__title">${esc(s.title)}</h3>
            <p class="sides__desc">${esc(s.text)}</p>${s.guide ? `
            <p class="sides__desc">${esc(s.guide.question)} <a class="textlink" href="{{root}}${esc(s.guide.href)}">${esc(s.guide.label)}</a></p>` : ''}
          </div>
          <div class="sides__grid">
            ${s.cols.map((c) => `<div class="side">
              <p class="side__who">${esc(c.who)}</p>
              <p class="side__title">${esc(c.title)}</p>
              <ul class="side__rows">
                ${c.rows.map(([icon, color, label, tag]) => `<li style="--c:${color}">${fico(icon, 'side__ico')}<span>${esc(label)}</span><b>${esc(tag)}</b></li>`).join('\n                ')}
              </ul>
            </div>`).join('\n            ')}
          </div>
        </div>`;

const core = (a) => {
  const r = a.result;
  const big = r.count
    ? `<p class="result__big"><span data-count="${r.count}" data-decimals="1">${r.count}</span><small>${r.unit}</small></p>`
    : `<p class="result__big result__big--text">${esc(r.big)}</p>`;
  return `<section class="parea" id="${a.id}" data-nav="light" data-spy>
      <div class="container">
        <div class="bento__head">
          <p class="eyebrow reveal">${a.no} · ${esc(a.name)}</p>
          <h2 class="h-xl reveal" style="--d:.05s">${esc(a.title)}</h2>
          <p class="lead reveal" style="--d:.1s">${esc(a.desc)}</p>
        </div>
        ${a.sides ? sides(a.sides) : ''}
        <div class="bento__grid">
          ${a.cards.map(card).join('\n          ')}
          <a class="card card--wide card--blue reveal" href="#consult" data-consult-area="${esc(a.short)}">
            <div>
              <p class="result__label">${esc(r.label)}</p>
              ${big}
              <p class="result__text">${esc(r.text)}</p>
              ${r.note ? `<p class="result__note">${esc(r.note)}</p>` : ''}
            </div>
            <span class="result__cta">${esc(r.cta)} ${ico('arrow')}</span>
          </a>
        </div>
        <p class="bento__fine">* 사건 결과는 개별 사안의 사실관계에 따른 것으로 동일한 결과를 보장하지 않습니다.</p>
        <div class="parea__more reveal">
          <a class="golink" href="{{root}}columns.html?cat=${a.more.cat}"><span class="golink__ico">${ico('book')}</span><span><b>${esc(a.more.catLabel)}</b><small>사건의 쟁점부터 놓치기 쉬운 권리까지</small></span>${ico('chev')}</a>
          <a class="golink" href="{{root}}ai/${a.more.cat}.html"><span class="golink__ico">${ico('spark')}</span><span><b>${esc(a.more.qnaLabel)}</b><small>공식 자료에 근거해 정리한 문답</small></span>${ico('chev')}</a>
        </div>
        ${a.more.cat === 'traffic' ? `<a class="textlink" href="{{root}}cases.html">교통사고 사망사고 벌금형과 집행유예 실제 사례${ico('chev')}</a>
        ` : ''}<!-- PRACTICE-COLUMNS:${a.more.cat} -->
      </div>
    </section>`;
};

const support = (a) => `<section class="parea" id="${a.id}" data-nav="light" data-spy>
      <div class="container">
        <div class="bento__head">
          <p class="eyebrow reveal">04 · ${esc(a.name)}</p>
          <h2 class="h-xl reveal" style="--d:.05s">${esc(a.title)}</h2>
          <p class="lead reveal" style="--d:.1s">${esc(a.desc)}</p>
        </div>
        <div class="bento__grid bento__grid--3">
          ${a.items.map((t, i) => `<div class="mini reveal"${delay(i % 3)}><span class="mini__ico">${ico(a.icons[i])}</span><h3 class="mini__title">${esc(t)}</h3></div>`).join('\n          ')}
        </div>
        <div class="parea__more reveal">
          <a class="golink" href="#consult" data-consult-area="${esc(a.short)}"><span class="golink__ico">${ico('headset')}</span><span><b>형사사건 상담 신청</b><small>24시간 · 연중무휴 — 야간·주말에도 상담 가능합니다</small></span>${ico('chev')}</a>
        </div>
      </div>
    </section>`;

export default function practicePages() {
  const content = `${pageHead({
    eyebrow: '업무분야',
    title: '내 사건에 맞는 대응을 찾습니다',
    lead: '사고와 보험금 분쟁, 형사사건부터 재개발·재건축과 부동산 명도까지. 분야별로 먼저 확인할 자료와 대응 절차를 안내합니다.',
  })}

  <div class="subnav" id="subnav">
    <div class="container">
      <nav class="subnav__in" aria-label="업무분야 바로가기">
        ${AREAS.map((a, i) => `<a href="#${a.id}" data-spy-link="${a.id}"${i === 0 ? ' aria-current="true"' : ''}>${esc(a.short)}</a>`).join('\n        ')}
        ${fields.map(item => `<a href="#${item.id}" data-spy-link="${item.id}">${item.name}</a>`).join('\n        ')}
      </nav>
    </div>
  </div>

  ${AREAS.map((a) => (a.kind === 'core' ? core(a) : support(a))).join('\n\n  ')}

  ${fields.map(item => `<section class="parea" id="${item.id}" data-nav="light" data-spy>
    <div class="container">${propertyDeck(item, '{{root}}')}</div>
  </section>`).join('\n\n  ')}

  ${propertyEntry()}

  <section class="parea parea--cta" data-nav="light">
    <div class="container">
      <a class="card card--wide card--cta reveal" href="#consult">
        <div>
          <h2 class="card__title">내 사건이 어느 분야인지 모르셔도 됩니다</h2>
          <p class="card__quote">상담을 남겨주시면 사건을 검토해 가장 적합한 구성원과 전략을 먼저 제안드립니다.</p>
        </div>
        <span class="result__cta result__cta--blue">빠른 상담신청 ${ico('arrow')}</span>
      </a>
    </div>
  </section>`;

  return [{
    file: 'practice.html',
    title: '업무분야',
    desc: '법률사무소 진원의 교통사고 사망·중상해, 산재·근재, 보험분쟁·손해사정, 형사사건, 재개발·재건축, 부동산 명도·가처분 업무와 상담 절차를 살펴보세요.',
    navKey: 'practice',
    content,
  }];
}
