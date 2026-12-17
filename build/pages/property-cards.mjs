import { esc, ico, delay } from '../lib.mjs';
import { propertyFile } from '../data/property.mjs';

// Shared by the home selector and the permanent practice overview. Each
// question opens the relevant part of the service page, including without JS.
const decks = {
  redevelopment: {
    number: '05', label: '재개발 · 재건축',
    title: '분양신청부터 현금청산, 이주까지',
    intro: '진원은 재개발 보상금과 재건축 매도청구, 조합 총회 결의 분쟁을 다룹니다. 세입자의 보증금 반환 일정과 주거이전비 요건도 함께 살핍니다.',
    photo: '기존 주택과 신축 아파트가 맞닿은 재개발 지역 예시',
    cards: [
      ['photo', '분양신청과 현금청산', '분양신청 기간을 놓쳤다면, 지금 어떤 선택지가 남아 있을까요?', 'allocation', '분양신청 내역 확인'],
      ['sky', '감정평가와 보상금', '내 집의 면적과 이용 현황이 평가에 제대로 반영됐을까요?', 'valuation', '평가 기준 살펴보기'],
      ['grey', '세입자 이주와 보증금', '이사 날짜를 정하기 전, 보증금과 이주 비용을 따로 확인하세요.', 'tenant', '세입자 준비자료 보기'],
      ['dark', '조합 총회와 결의 분쟁', '총회에서 결정한 내용이 처음 받은 안건과 다르다면 어떻게 할까요?', 'assembly', '총회 자료 검토'],
    ],
    checklist: [['home', '임대차보증금', '반환 일정'], ['users', '주거이전비', '거주 요건'], ['layers', '이사비', '산정 자료']],
    focal: '이주 안내문을 받으셨나요?',
    sub: '조합원·소유자와 세입자에게 필요한 자료를 나누어 확인하세요.',
    action: '입주민 안내 보기', anchor: 'residents',
  },
  eviction: {
    number: '06', label: '명도 · 가처분',
    title: '명도소송과 점유이전금지가처분',
    intro: '진원은 소장을 받은 입주민의 답변 기한과 보증금 반환 조건을 살핍니다. 건물 인도를 청구할 때는 실제 점유자 확인부터 강제집행까지 필요한 절차를 안내합니다.',
    photo: '이삿짐이 놓인 주택과 현관을 보여주는 건물 인도 예시',
    cards: [
      ['photo', '명도소송 대응', '법원에서 소장을 받았다면, 어디부터 살펴봐야 할까요?', 'complaint', '소장과 답변 기한 확인'],
      ['sky', '점유이전금지가처분', '가처분 결정이 내려지면 살고 있는 집을 바로 비워야 할까요?', 'injunction', '결정문 읽는 법'],
      ['grey', '계약 종료와 보증금', '이사 날짜와 보증금을 돌려받는 날이 다르다면 무엇을 확인할까요?', 'deposit', '인도 조건 살펴보기'],
      ['dark', '부동산 인도와 강제집행', '인도 판결을 받았는데도 건물을 돌려받지 못하고 계신가요?', 'enforcement', '집행 준비 절차 보기'],
    ],
    checklist: [['doc', '임대차계약서', '갱신 여부'], ['chat', '해지 통지', '도달일'], ['home', '보증금 정산', '반환 조건']],
    focal: '인도를 요구받은 입주민이라면',
    sub: '이주 안내문, 명도소송 소장, 가처분 결정문을 구분해 보세요.',
    action: '서류별 대응 보기', anchor: 'response',
  },
};

// Illustrative parcel boundaries and floor plan. No actual site or unit data.
const parcel = `<svg class="work-map" viewBox="0 0 380 180" aria-hidden="true" fill="none">
  <g transform="rotate(-13 190 90)" stroke="#a4c7ec" stroke-width="1.3" stroke-linejoin="round">
    <path d="M-4 -38H86V62H-4zM-4 75h90v110H-4zM96-34h114v59H96zM96 39h49v93H96zM96 146h165v70H96zM225-34h80v59h-80zM276 39h106v93H276zM276 146h107v75H276z" fill="#f9fcff"/>
    <path d="M48-20v82M-4 17h90M36 75v110M36 106h50M96 90h49M96 113h49M146-20v45M184-20v45M157 146v60M207 146v60M257-24v49M276 81h106M327 39v93M342 146v80M96 168h165"/>
    <path d="M5 2h17v9H5zM56 28h20v20H56zM52 116h18v39H52zM106 53h24v21h-24zM292 53h23v18h-23zM288 96h29v28h-29zM341 49h26v17h-26zM341 94h23v20h-23zM109 154h37v11h-37zM292 153h20v20h-20z" fill="#e1eefd"/>
    <path d="M154 39h107v93H154z" fill="#bad9fc" stroke="#2872e2" stroke-width="2.4" class="work-trace" pathLength="1"/>
    <path d="M169 58h43v13h28v42h-71z" fill="#75adfa" stroke="#3981eb" stroke-width="1.5"/>
  </g>
  <g class="work-pin"><ellipse cx="205" cy="91" rx="18" ry="5" fill="#164fbb" opacity=".23"/>
    <path d="M205 92s-22-22-22-37a22 22 0 1 1 44 0c0 15-22 37-22 37Z" fill="#226be1" stroke="white" stroke-width="3"/>
    <circle cx="205" cy="55" r="8" fill="white"/>
  </g>
</svg>`;

const floor = `<svg class="work-map" viewBox="0 0 380 180" aria-hidden="true" fill="none">
  <g stroke="#81addf" stroke-width="1">
    <path d="M45 7h285M45 2v12M330 2v12M45 164v12M330 164v12M45 171h285M165 164v12M270 164v12M270 2v12M165 2v12M28 22v134M21 22h14M21 156h14M348 22v134M342 156h14M342 22h14"/>
    <path d="M44 22h286v134H44z" fill="white"/>
    <path d="M165 22H44v134h121zM270 22h60v134h-60z" fill="#e0ecfa"/>
    <path d="M45 88h48m27 0h45M93 88v26a26 26 0 0 0 26-26M270 116h23m21 0h16M293 116V95a21 21 0 0 1 21 21M52 29h50v45H52zM52 41h50m-25-12v12M59 120h32v25H59zM110 143h38v-21h-38zM315 32v40h-35V32z"/>
  </g>
  <g stroke="#3267a8" stroke-width="3"><path d="M194 22H44v134h286V22H225M165 22v58m0 28v48M270 22v60m0 24v50"/></g>
  <path d="M165 22h105v134H165z" fill="#68a4fa" fill-opacity=".35" stroke="#2675ee" stroke-width="2.4" pathLength="1" class="work-trace"/>
  <path d="M194 22v30a30 30 0 0 0 30-30M165 80h28a28 28 0 0 1-28 28M270 82h-25a25 25 0 0 0 25 25" stroke="#3875c9" stroke-width="1.25"/>
  <g class="work-pin"><circle cx="217" cy="92" r="19" fill="#2875ec"/>
    <path d="m207 91 10-9 10 9m-17-2v11h5v-6h4v6h5V89" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  </g>
</svg>`;

function detailCard(item, entry, index, root) {
  const [tone, title, text, anchor, label] = entry;
  const { photo, checklist } = decks[item.id];
  const visuals = {
    photo: `<img class="card__bg" width="1254" height="1254" loading="lazy" decoding="async" src="${root}images/practice/${item.id}.webp" alt="${esc(photo)}"><span class="work-sample">예시 이미지</span>`,
    sky: item.id === 'redevelopment' ? parcel : floor,
    grey: `<ul class="work-list">${checklist.map(([icon,name,check]) =>
      `<li>${ico(icon)}<b>${esc(name)}</b><span>${esc(check)}</span>${ico('check')}</li>`).join('')}</ul>`,
    dark: `<img class="work-drawing" loading="lazy" decoding="async" src="${root}images/property/${item.id}.svg" alt="${esc(item.art)}" width="520" height="360">`,
  };
  return `<a class="card card--${tone} work-card reveal" href="${root}${propertyFile(item)}#${anchor}"${delay(index % 2, .09)}>
          <h3 class="card__title">${esc(title)}</h3>
          <p class="card__quote">${esc(text)}</p>
          <span class="card__more">${esc(label)} ${ico('chev')}</span>
          ${visuals[tone]}
        </a>`;
}

export function propertyDeck(item, root = '') {
  const deck = decks[item.id];
  const path = root + propertyFile(item);
  return `<div class="bento__head">
        <div class="work-heading reveal">
          <p class="eyebrow">${deck.number} · ${deck.label}</p>
          <a href="${path}#${deck.anchor}">${deck.action} ${ico('arrow')}</a>
        </div>
        <h2 class="h-lg reveal" style="--d:.05s">${esc(deck.title)}</h2>
        <p class="lead reveal" style="--d:.1s">${esc(deck.intro)}</p>
      </div>
      <div class="bento__grid">
        ${deck.cards.map((card,i) => detailCard(item, card, i, root)).join('\n        ')}
        <a class="card card--wide card--blue work-action reveal" href="${path}#${deck.anchor}">
          <div>
            <p class="result__label">${esc(item.name)} · 입주민 안내</p>
            <h3 class="result__big result__big--text">${esc(deck.focal)}</h3>
            <p class="result__text">${esc(deck.sub)}</p>
          </div>
          <span class="result__cta">${deck.action} ${ico('arrow')}</span>
        </a>
      </div>
      <div class="work-links">
        <a href="${path}">${item.name} 전체 업무 ${ico('chev')}</a>
        <a href="${path}#documents">상담 준비자료 ${ico('chev')}</a>
        <a href="${path}#consult">${item.name} 상담 신청 ${ico('arrow')}</a>
      </div>`;
}
