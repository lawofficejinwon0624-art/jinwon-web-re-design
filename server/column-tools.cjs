'use strict';
// These worksheets belong to specific, published HQ editions. Never match a
// new draft by keyword, substitute for a withdrawn article or infer reviews.
const { esc, origin } = require('./seo.cjs');
const originals = require('./column-reviews.json');
const guides = require('./column-guides.json');
const revised = '2026-12-18T09:42:32.000Z';
const materials = {
  'work-injury-compensation-application': {
    category: 'industrial', file: 'work-claim', short: '산재 신청 진행표', accent: '#AE4D1F',
    title: '산재 처리 방법, 회사에 알린 뒤 접수까지 확인할 3단계',
    excerpt: '일하다 다쳐 회사에 사고를 알렸다면 신청서가 어디까지 갔는지 확인해 보세요. 사고 기록부터 요양급여 신청, 근로복지공단 접수 확인까지 한 장에 정리할 수 있습니다.',
    seoDescription: '산재 처리 방법을 사고 기록, 요양급여 신청, 공단 접수 확인 순서로 설명합니다. 산재 신청서에 쓸 사고 경위 예시와 준비서류 점검표를 제공합니다.',
    cardTitle: '산재 처리 방법', cardSubtitle: '사고 보고부터 공단 접수 확인까지 3단계',
    question: '회사에 사고를 알리면 산재 신청도 접수된 건가요?',
    answer: '회사에 사고를 알린 것만으로는 근로복지공단 접수 여부를 알 수 없습니다. 먼저 치료를 받고 사고 경위를 기록한 뒤, 요양급여 신청서와 의학적 소견을 준비하세요. 병원이 대신 신청했다면 제출일과 접수번호를 확인하세요.',
    law: ['산업재해보상보험법 제41조', 'https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032022607'],
    judgment: ['대법원 1999. 12. 10. 선고 99두10360', 'https://www.law.go.kr/LSW/precInfoP.do?precSeq=190362'],
    note: '기존 질환이 있던 근로자의 업무상 사고를 다룬 판결입니다. 법원은 사고로 기존 질환이 악화되거나 증상이 나타난 경위도 살폈습니다. 사고 전 상태와 사고 직후의 변화를 날짜별로 적어 두세요.',
    sample: '사고 경위 한 문장 쓰기',
    examples: [['처음 적은 내용', '일하다 허리를 다쳤습니다.'], ['상황을 보완한 기록', '오전 10시경 창고에서 동료와 상자를 들어 올리다 발이 미끄러진 직후 허리에 통증을 느꼈습니다.']],
    tip: '누가 직접 봤는지, 누구에게 나중에 알렸는지 구분하세요. 기억나지 않는 시각은 추정임을 표시하세요.',
    rows: [['사고 기록', '언제, 어디에서 어떤 일을 했나요?', '사고 시각 · 작업 내용 · 첫 진료일'], ['신청 준비', '요양급여 신청 자료를 누가 제출하나요?', '제출자 · 의학적 소견 · 빠진 자료'], ['접수 확인', '공단에 접수한 기록이 있나요?', '접수일 · 접수번호 · 보완할 내용']]
  },
  'insurance-nonpayment-meaning': {
    category: 'insurance', file: 'insurance-letter', short: '보험금 통지서 확인표', accent: '#007963',
    title: '보험금 부지급 뜻과 면책의 차이, 통지서 두 장으로 확인하기',
    excerpt: '보험사에서 온 문자에 ‘추가 자료 요청’과 ‘지급 대상 제외’가 함께 적혀 있다면 어느 담보에 대한 안내인지부터 확인하세요. 가상 통지서 두 장을 나란히 읽어 봅니다.',
    seoDescription: '보험금 부지급 뜻과 면책·지급보류·감액의 차이를 설명합니다. 두 통지서 예시와 담보별 확인표로 결정 사유와 약관 조항, 추가 요청 자료를 확인하세요.',
    cardTitle: '보험금 부지급 뜻', cardSubtitle: '면책과 심사 보류를 구분하는 통지서 읽는 법',
    question: '보험금 부지급과 면책은 같은 뜻인가요?',
    answer: '부지급은 보험사가 해당 청구에 보험금을 지급하지 않겠다고 알린 결과입니다. 면책은 지급 책임이 없다고 보는 이유 중 하나입니다. 서류를 더 내라는 안내만 있다면 해당 담보의 지급 여부가 결정됐는지부터 확인하세요.',
    law: ['상법 제638조의3', 'https://www.law.go.kr/LSW/lsLawLinkInfo.do?chrClsCd=010202&lsJoLnkSeq=1000737694'],
    judgment: ['대법원 2024. 7. 25. 선고 2020다289743', 'https://www.law.go.kr/LSW/precInfoP.do?mode=0&precSeq=599779'],
    note: '보험약관의 중요한 내용을 설명할 의무와 예외가 쟁점이 된 판결입니다. 설명을 들은 기억만으로 결론을 내리기보다 당시 받은 약관·상품설명서와 청약 기록을 함께 대조하세요.',
    sample: '어느 문장이 지급 결정을 뜻할까요?',
    examples: [['통지서 A · 진단비', '검사 결과지를 보내 주시면 진단비 심사를 계속하겠습니다.'], ['통지서 B · 입원일당', '해당 특약의 보상하지 않는 사유에 해당하여 입원일당을 지급하지 않습니다.']],
    tip: 'A에는 필요한 자료와 제출 방법을, B에는 적용한 약관 조항과 판단 근거를 물어보세요. 담보가 다르면 각각 따로 기록합니다.',
    rows: [['담보 확인', '어떤 담보의 어떤 청구에 대한 안내인가요?', '보험 상품 · 특약명 · 통지일'], ['결정과 근거', '지급 여부와 이유가 구체적으로 적혀 있나요?', '결정 문구 · 인용된 약관 조항'], ['다음 질문', '보험사에 더 확인할 내용은 무엇인가요?', '요청 자료 · 담당 부서 · 회신 예정일']]
  },
  'traffic-fatal-accident-settlement': {
    category: 'traffic', file: 'settlement-offers', short: '사망사고 제안서 대조표', accent: '#1957B6',
    title: '교통사고 사망 합의금, 보험사와 운전자 측 제안서 비교법',
    excerpt: '보험사 산정서와 운전자 측 형사합의서가 함께 왔다면 두 문서의 지급 명목부터 나눠 보세요. 유족이 금액과 서명 범위를 대조할 수 있는 한 장짜리 확인표를 준비했습니다.',
    seoDescription: '교통사고 사망 합의금 제안서에서 장례비·일실수입·위자료와 과실·공제 내역을 확인하는 법을 설명합니다. 보험사 산정서와 형사합의서 비교표를 제공합니다.',
    cardTitle: '교통사고 사망 합의금', cardSubtitle: '보험사와 운전자 측 제안서, 어디부터 볼까요?',
    question: '보험사 제시액과 형사합의금을 그대로 더해도 될까요?',
    answer: '두 금액을 합치기 전에 지급 명목과 공제 내역을 확인해야 합니다. 운전자 측이 지급한 금액의 성격과 합의 문구에 따라 민사상 손해배상에 반영될 수 있습니다. 보험사에는 이미 지급한 금액을 어느 항목에 반영했는지 물어보세요.',
    law: ['민법 제750조·제751조', 'https://www.law.go.kr/LSW/lsLinkProc.do?joNo=075000000%5E075100000&lsId=001706&mode=2'],
    judgment: ['대법원 1999. 1. 15. 선고 98다43922', 'https://www.law.go.kr/LSW/precInfoP.do?precSeq=211125'],
    note: '대법원은 형사절차 중 지급한 돈의 성격을 판단하면서 지급 경위와 명목을 살폈습니다. 이 사건에서는 유족이 받은 공탁금의 위자료 성격이 인정됐습니다. 개별 합의의 효과는 문구와 지급 경위에 따라 달라집니다.',
    sample: '같은 금액이 두 번 반영되지 않았는지 보는 법',
    examples: [['보험사 · 손해액 산정서', '과실을 반영한 금액에서 기지급금 1,000만 원을 뺀 뒤 잔액을 지급합니다.'], ['운전자 측 · 형사합의서 초안', '운전자 측은 유족에게 1,000만 원을 지급할 예정입니다.']],
    tip: '금액이 같아도 ‘이미 지급한 돈’과 ‘지급할 예정인 돈’이 같은 돈인지는 알 수 없습니다. 지급자와 입금일, 산정서의 공제 근거를 맞춰 보세요.',
    rows: [['보험사 제안', '항목별 금액과 과실을 확인했나요?', '장례비 · 일실수입 · 위자료 · 과실비율'], ['운전자 측 제안', '누가 어떤 명목으로 언제 지급하나요?', '지급자 · 지급일 · 명목 · 입금 내역'], ['두 문서 대조', '공제한 금액과 합의 범위가 분명한가요?', '공제 근거 · 서명 당사자 · 남은 청구']]
  },
  ...require('./column-worksheets.json')
};

function material(row) {
  if (!Object.hasOwn(materials, row.slug)) return null;
  const info = materials[row.slug];
  if (row.category && row.category !== info.category) return null;
  return guides[row.slug]?.edition === row.modifiedAt ? info : null;
}
function present(item) {
  const m = material(item);
  if (!m) return item;
  const { title, excerpt, seoDescription, cardTitle, cardSubtitle } = m;
  const result = { ...item, title, excerpt, seoTitle: title, seoDescription, cardTitle, cardSubtitle };
  if (m.category === 'traffic' && typeof item.body === 'string') {
    result.body = item.body.replace('교통사고 사망사고 합의금에는', '교통사고 사망 합의금에는');
  }
  return result;
}
function version(row) {
  const m = material(row);
  // Each new supplement has its own editorial date. Keep the first set's
  // original timestamp when further worksheets are published.
  return m ? (m.revised || revised) : row.modifiedAt;
}
const teamSlugs = ['kwon-jinwon', 'jung-jooyoung', 'lee-youngchan'];
function review(item, pages) {
  const team = teamSlugs.flatMap(slug => {
    const path = '/members/' + slug;
    const meta = pages[path]?.meta;
    return meta?.profile && meta.image ? [{ ...meta.profile, path, image: meta.image }] : [];
  });
  const confirmed = team.length === teamSlugs.length && Object.hasOwn(originals, item.slug)
    && originals[item.slug] === item.publishedAt;
  // Use the verified first publication in Seoul, not a later site update or build time.
  const day = confirmed ? new Date(Date.parse(item.publishedAt) + 9 * 3600000).toISOString().slice(0, 10) : '';
  return { team, day };
}
// One set of links for the visible cards and their structured data.
function guideCover(item) {
  return '/columns/' + encodeURIComponent(item.slug) + '/card.png?layout=square&v=' + encodeURIComponent(version(item));
}
function readingList({team = [], day} = {}, related = []) {
  const people = team.map(p => ({ type:'Person', name:p.name + ' ' + p.role, path:p.path,
    image:p.image, detail:p.field, label:day ? '최초 발행본 검토' : '상담팀' }));
  const articles = related.map(a => ({ type:'Article', name:a.title, path:'/columns/' + a.slug,
    image:guideCover(a), detail:'발행 ' + new Date(a.publishedAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}), label:'관련 칼럼' }));
  const seen = new Set(), images = new Set();
  return [articles[0], ...people, ...articles.slice(1)].filter(row=>{
    if (!row || seen.has(row.path) || images.has(row.image)) return false;
    seen.add(row.path); images.add(row.image);
    return true;
  });
}
function people({ day } = {}, list = []) {
  if (!list.length) return '';
  const time = day ? `<time datetime="${day}">최초 발행본 검토일 ${day.replaceAll('-', '. ')}.</time>` : '';
  const heading = list.every(x=>x.type==='Article') ? '함께 읽는 칼럼' :
    (day ? '검토진' : '상담팀') + (list.some(x=>x.type==='Article') ? '과 관련 칼럼' : ' 소개');
  const links = list.map(p=>{
    const person=p.type==='Person';
    return `<li><a class="column-pick${person?' column-pick--profile':''}" href="${esc(p.path)}">
      <img src="${esc(p.image)}" width="600" height="600" loading="lazy" decoding="async" alt="${esc(p.name)} ${person?'프로필 사진':'칼럼 표지'}">
      <span class="column-pick__label">${p.label} <span aria-hidden="true">↗</span></span>
      <strong>${esc(p.name)}</strong><span class="column-pick__sub">${esc(p.detail)}</span>
    </a></li>`;
  }).join('');
  return `<section id="reading-list" class="column-team" aria-labelledby="column-team-title">
    <div><h2 id="column-team-title">${heading}</h2>${time}</div>
    <ul class="column-team__list">${links}</ul>
    <a class="column-all" href="/columns">칼럼 전체 보기 <span aria-hidden="true">→</span></a>
  </section>`;
}
function imagePath(m) { return '/images/columns/tools/' + m.file + '.png'; }
function sourceLink([name, url]) { return `<a href="${esc(url)}" rel="noopener noreferrer">${esc(name)}</a>`; }
function worksheet(m, feedBase = '') {
  if (!m) return '';
  const pic = imagePath(m);
  const items = m.rows.map(([name, ask, hints], i) => {
    const id = 'worksheet-item-' + i;
    const question = `<strong>${esc(ask)}</strong><br><span>${esc(hints)}</span>`;
    return feedBase ? `<p>${esc(name)} · ${question}</p>`
      : `<div><input type="checkbox" id="${id}"><p><label for="${id}">${question}</label></p></div>`;
  }).join('');
  return `<section class="column-sheet" aria-labelledby="worksheet"><h2 id="worksheet">${esc(m.short)}</h2>
  <p class="column-sheet__kicker">진원 실무 자료 · 이해를 돕기 위한 가상 예시</p>
  <h3>${esc(m.sample)}</h3>
  <div class="column-sheet__examples">${m.examples.map(([label, sample])=>`<div><b>${esc(label)}</b><p>“${esc(sample)}”</p></div>`).join('')}</div>
  <p>${esc(m.tip)}</p><div class="column-sheet__proof"><p>${esc(m.note)}</p><p>${sourceLink(m.judgment)} · ${sourceLink(m.law)}</p></div>
  <div class="column-sheet__paper"><a href="${feedBase + pic}"><img width="1588" height="2246" loading="lazy" decoding="async" src="${feedBase + pic}" alt="${esc(m.short)} 양식 크게 보기 — ${esc(m.rows.map(r=>r[0]).join(', '))}"></a>
  <div><h3>서류를 보며 확인할 세 가지</h3>${items}<a class="column-sheet__download" href="${feedBase + pic}" download>${esc(m.short)} 내려받기 <span>PNG</span></a></div></div></section>`;
}
function featured(items) {
  const links = items.flatMap(row=>{
    const tool = material(row);
    return tool ? [`<a href="/columns/${esc(row.slug)}">${esc(tool.short)} <span aria-hidden="true">→</span></a>`] : [];
  });
  return links.length ? `<nav class="column-tools" aria-label="진원 실무 자료"><strong>진원 실무 자료</strong>${links.join('')}</nav>` : '';
}
module.exports = { materials, material, present, version, review, guideCover, readingList, people, worksheet, featured, sourceLink, imagePath, teamSlugs };
