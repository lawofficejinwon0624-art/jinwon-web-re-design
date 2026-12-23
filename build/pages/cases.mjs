import { cases, laws, counsel } from '../data/cases.mjs';
import { notes } from '../data/case-notes.mjs';
import { esc, ico, crumbs } from '../lib.mjs';

const money = n => n.toLocaleString('ko-KR') + '만 원';
const verdict = c => c.fine ? '벌금 ' + money(c.fine) : '금고 ' + c.term + ' · 집행유예 ' + c.stay + '년';
const extra = c => [c.service && '사회봉사 ' + c.service + '시간', c.course && '준법운전강의 ' + c.course + '시간'].filter(Boolean).join(' · ');
const charge = c => '교통사고처리특례법위반' + (c.unspecified ? '' : '(치사)');
const photo = c => 'images/cases/judgments/' + c.slug + '.png';
const link = c => 'cases/' + c.slug + '.html';
const heading = '진원 실제 사례';
const description = '법률사무소 진원이 맡은 교통사고 형사사건의 판결문을 공개합니다. 사망사고 벌금형과 집행유예, 형사합의금, 항소심 원심파기 사례를 찾아 두 판결의 차이를 비교해 보세요.';
const date = c => c.modified || c.published;
const latest = cases.map(date).sort().at(-1);
const published = d => '<time datetime="' + d + '">' + d.split('-').map(Number).join('. ') + '.</time>';
const topics = {
  insurance: ['traffic-driver-insurance-benefits', '운전자보험에서 확인할 형사비용과 서류'],
  settlement: ['traffic-gross-negligence-criminal-settlement', '12대 중과실 사고에서 형사합의금을 정할 때 확인할 자료'],
  police: ['traffic-gross-negligence-police-investigation', '교통사고 경찰 조사에 필요한 기록']
};
const row = (k,v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
const scope = '같은 혐의라도 사고 경위와 적용 법령에 따라 결과가 달라집니다.';
const tags = c => [c.fine ? 'fine' : 'stay', c.appeal && 'appeal', c.service && 'order', !c.unspecified && 'fatal'].filter(Boolean);
const kind = c => c.unspecified ? '교통사고' : '교통사고 사망사고';
const source = '판결문 익명화·편집본';
const order = c => c.fine ? '벌금 ' + money(c.fine) : '금고 ' + c.term;
const law = key => `<a href="${esc(laws[key][1])}" target="_blank" rel="noopener noreferrer">${esc(laws[key][0])} ${ico('arrow-ur')}</a>`;
const formatNo = i => String(i+1).padStart(2,'0');
const comparisonFields = ['쟁점', '사건명', '선고형', '집행유예', '추가 명령', '미납 시 환산', '전액 미납 가정'];
const compareValues = c => [
  c.short, charge(c), order(c), c.stay ? '확정일부터 ' + c.stay + '년' : '해당 없음',
  extra(c) || (c.advance ? '벌금 상당액 가납' : '발췌문에 기재 없음'),
  c.fine ? '1일 ' + money(c.daily) : '해당 없음',
  c.fine ? c.fine / c.daily + '일' : '해당 없음'
];

function comparison() {
  const pair = ['appeal-fine-conversion','fatal-crash-fine-daily-rate'].map(slug=>cases.find(c=>c.slug===slug));
  const options = (selected, i) => `<label>${i===0?'첫 번째 판결':'두 번째 판결'}
    <select>${cases.map((c,k)=>`<option value="${esc(c.slug)}"${c===selected?' selected':''}>${formatNo(k)} · ${esc(c.short)}</option>`).join('')}</select></label>`;
  return `<section class="jc-contrast" id="compare" aria-labelledby="compare-title">
    <h2 id="compare-title">판결문 두 건 비교하기</h2>
    <p>같은 벌금 1,000만 원도 판결에 따라 하루 환산액이 달라집니다. 아래 표에서 선고형과 추가 명령을 나란히 확인하세요.</p>
    <div class="jc-pickers" hidden>${pair.map(options).join('')}</div>
    <table class="jc-table"><caption>판결 주문 비교</caption>
      <thead><tr><th scope="col">구분</th>${pair.map(c=>`<th scope="col"><a href="{{root}}${link(c)}">사례 ${formatNo(cases.indexOf(c))} 보기 ${ico('arrow-ur')}</a></th>`).join('')}</tr></thead>
      <tbody>${comparisonFields.map((key,j)=>`<tr><th scope="row">${key}</th>${pair.map(c=>`<td>${esc(compareValues(c)[j])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <small>판결문에 적힌 조건을 비교한 자료입니다. 환산 일수는 계산 예시이며 실제 집행 여부는 알 수 없습니다.</small>
  </section>`;
}

function card(c, i) {
  const match = [charge(c), c.unspecified?'':'교통사망사고 사망 교통사고 교통사고 치사', c.fine?'벌금형':'금고형',
    extra(c), c.course && '수강명령 운전교육', c.advance && '가납명령', c.title, c.short, c.question].filter(Boolean);
  return `<a class="jc-item" data-tags="${tags(c).join(' ')}" data-search="${esc(match.join(' '))}" data-case="${esc(c.slug)}" data-facts="${esc(JSON.stringify(compareValues(c)))}" href="{{root}}${link(c)}">
  <div class="jc-paper" aria-hidden="true"><img src="{{root}}${photo(c)}" loading="lazy" decoding="async" alt="${esc(c.short)} · 판결문 익명화·편집본"></div>
  <div class="jc-item-info"><span class="jc-label">${kind(c)}${c.appeal ? ' · 항소심 원심파기' : ''}</span>
  <h3>${esc(c.lead)}</h3><p>${verdict(c)}</p><span class="jc-action">판결과 해설 보기 ${ico('arrow')}</span></div>
  <span class="jc-no" aria-hidden="true">${formatNo(i)}</span></a>`;
}

export function homeCases() {
  return `<section class="jc-home" data-nav="light" aria-labelledby="cases-home"><div class="container">
  <div class="jc-home-head"><h2 class="h-lg" id="cases-home">진원 실제 사례</h2>
  <a class="textlink" href="cases.html">전체 사례 보기${ico('chev')}</a></div>
  <div class="jc-home-rows">${cases.slice(0,3).map(c=>`<a href="${link(c)}"><span>${c.appeal ? '사망사고 항소심' : kind(c)}</span><strong>${esc(c.lead)}</strong><span>${verdict(c)}</span>${ico('arrow-ur')}</a>`).join('')}</div>
  <p>법률사무소 진원이 맡은 교통사고 형사사건을 익명화한 판결문과 함께 소개합니다.</p>
</div></section>`;
}

function summary() {
  const fatal = cases.filter(c=>!c.unspecified);
  const fined = fatal.filter(c=>c.fine).length;
  return `공개한 교통사고 사망사건 ${fatal.length}건 중 ${fined}건은 벌금형, ${fatal.length-fined}건은 금고형에 집행유예가 선고됐습니다. 피해 결과가 명시되지 않은 항소심 사례는 별도로 소개합니다.`;
}

function listing() {
  const filters = [['all','전체'],['fatal','사망사고'],['fine','벌금형'],['stay','집행유예'],['appeal','항소심 원심파기'],['order','사회봉사·수강명령']];
  return `<section class="jc-hero" data-nav="dark"><div class="container">
    <div class="jc-intro"><span>JINWON　 /　 CASES</span>
    <h1>진원 실제 사례</h1>
    <p>법률사무소 진원이 맡은 교통사고 형사사건을<br>판결문과 함께 살펴보세요.</p>
    <div class="jc-links"><a href="#compare">판결 2건 비교하기 ${ico('arrow')}</a><a href="{{root}}members/kwon-jinwon.html">${counsel} 대표변호사 프로필 ${ico('arrow-ur')}</a></div></div>
    <div class="jc-stack" aria-hidden="true"><img src="{{root}}${photo(cases[0])}" alt="법률사무소 진원 교통사고 판결문 익명화·편집본" fetchpriority="high"></div>
  </div></section>
  <section class="jc-board container" data-nav="light" aria-labelledby="case-index">
    <header><h2 id="case-index">교통사고 형사사건 <span aria-live="polite" data-jc-total>${cases.length}건</span></h2>
    <label class="jc-search" hidden>${ico('search')}<input type="search" aria-label="사례 검색" placeholder="사망사고, 합의금, 집행유예" maxlength="80"></label></header>
    <p class="jc-overview">${summary()}</p>
    <div class="jc-tabs" role="group" aria-label="결과와 절차별 사례 보기" hidden>${filters.map(([id,t])=>`<button type="button" data-filter="${id}" aria-pressed="${id==='all'}">${t}</button>`).join('')}</div>
    <div class="jc-grid">${cases.map(card).join('')}</div>
    <p class="jc-empty" hidden>일치하는 사례가 없습니다. <button type="button">전체 사례 보기</button></p>
    <p class="jc-note">판결문 이미지는 개인정보를 가린 편집본입니다. ${scope}</p>
    ${comparison()}
  </section>`;
}

function detail(c) {
  const original = '{{root}}' + photo(c);
  const [slug,more] = topics[c.topic];
  const note = notes[c.slug];
  const similar = cases.find(x=>x.slug===note.compare);
  const others = cases.filter(x=>x!==similar && x!==c);
  const first = others.find(x=>c.appeal ? x.appeal : !!x.fine===!!c.fine && !x.unspecified);
  const related = [first, others.find(x=>x!==first && !!x.fine!==!!c.fine && !x.unspecified)];
  const { sheet } = note;
  const ref = c.refs.map(law).join('');
  const rows = [row('사건명',charge(c)), c.appeal && row('항소심 판단','원심판결 파기'),
    row('선고형', order(c)),
    c.stay && row('집행유예','판결 확정일부터 '+c.stay+'년'),
    c.service && row('추가 명령',extra(c)), c.fine && row('미납 시 환산',money(c.daily)+'당 노역장 유치 1일'),
    c.advance && row('가납명령','벌금 상당액'), row('변호인',counsel+' 변호사')].filter(Boolean).join('');
  return `<article class="jc-detail container" data-nav="light">
    ${crumbs([{label:'홈',href:'{{root}}index.html'},{label:heading,href:'{{root}}cases.html'},{label:c.short}])}
    <header><span class="jc-label">${kind(c)}${c.appeal?'　 /　 항소심':''}</span>
    <h1>${esc(c.title)}</h1><p class="jc-byline"><span>법률사무소 진원</span><span>게시 ${published(c.published)}</span>${c.modified ? `<span>수정 ${published(c.modified)}</span>` : ''}</p></header>
    <div class="jc-body">
      <section class="jc-answer"><span class="jc-kicker">판결 핵심 요약</span><h2>${esc(c.question)}</h2><p>${esc(c.answer)}</p><dl>${rows}</dl></section>
      <figure class="jc-evidence"><a href="${original}" data-enlarge aria-label="판결문 익명화·편집본 확대">
        <img src="${original}" alt="${esc(charge(c)+' 판결문 익명화·편집본. '+(c.appeal?'원심파기, ':'')+verdict(c)+(extra(c)?', '+extra(c):''))}" fetchpriority="high">
        <span>${ico('search')} 크게 보기</span></a>
        <figcaption>${source} · 주문 발췌</figcaption>
      </figure>
      <div class="jc-explain">
        <nav class="jc-toc" aria-label="사례 목차"><strong>이 글에서 확인할 내용</strong>
          <ol>${[['judgment',note.heading],['issue',note.guideTitle],['sheet',sheet.caption],['faq','자주 묻는 질문'],['sources','법령과 참고 자료']].map(([id,label],i)=>`<li><a href="#${id}"><b>${formatNo(i)}</b>${esc(label)}</a></li>`).join('')}</ol>
        </nav>
        <h2 id="judgment">${esc(note.heading)}</h2><p>${esc(note.opening)}</p>
        <div class="jc-point"><strong>진원의 판결문 해설</strong><p>${esc(c.focus)}</p></div>
        <h2 id="issue">${esc(note.guideTitle)}</h2><p>${esc(note.guide)}</p>
        <div class="jc-source">${law(note.source)}</div>
        <h2 id="sheet">${esc(sheet.caption)}</h2><p>${esc(note.practice)}</p>
        <table class="jc-table" aria-labelledby="sheet">
          <thead><tr>${sheet.columns.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead>
          <tbody>${sheet.rows.map(row=>`<tr>${row.map((v,i)=>i ? `<td>${esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody>
        </table>
        <h2>상담 전에 준비할 자료</h2><p>${esc(c.action)}</p>
        <fieldset><legend>진원 확인표</legend>${c.checklist.map(t=>`<label><input type="checkbox">${esc(t)}</label>`).join('')}</fieldset>
        <div class="jc-compare"><span>함께 비교할 판결</span><p>${esc(note.compareText)}</p>
          <a href="{{root}}${link(similar)}">${esc(similar.title)} ${ico('arrow-ur')}</a>
        </div>
        <h2 id="faq">자주 묻는 질문</h2>
        ${note.faq.map(([q,a])=>`<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
        <h2 id="sources">법령과 참고 자료</h2><div class="jc-laws">${ref}</div>
        <p class="jc-note">사건의 결과는 위 판결문 주문을 토대로 정리했습니다. 참고 자료는 현재 법률과 절차를 이해하기 위한 것으로, 사건 당시의 적용 기준은 법령 연혁과 판결 이유에서 확인할 수 있습니다.</p>
      </div>
      <aside class="jc-aside" aria-label="담당 변호사와 관련 안내">
        <a class="jc-person" href="{{root}}members/kwon-jinwon.html"><img src="{{root}}images/members/cut/kwon-jinwon-960.webp" alt="권진원 대표변호사" loading="lazy">
        <span><small>이 사건의 변호인</small><b>권진원 대표변호사</b>프로필 보기 ${ico('arrow-ur')}</span></a>
        <a href="{{root}}practice.html#traffic">교통사고 업무분야 ${ico('chev')}</a>
        <a href="{{root}}ai/traffic.html">교통사고 공개 문답 ${ico('chev')}</a>
        <a href="{{root}}columns/${slug}.html">${esc(more)} ${ico('chev')}</a>
        <a href="#consult" class="btn btn--primary">교통사고 상담 신청</a>
      </aside>
    </div>
    <p class="jc-note">개인정보 보호를 위해 판결문 일부를 익명화해 편집했습니다. 게시일은 홈페이지에 소개한 날짜입니다. ${scope}</p>
    <section class="jc-related"><h2>다른 교통사고 판결</h2>${related.map(x=>`<a href="{{root}}${link(x)}">${esc(x.title)} ${ico('arrow')}</a>`).join('')}
      <a href="{{root}}cases.html">${ico('chev-l')} 전체 사례로 돌아가기</a>
    </section>
    <dialog class="jc-zoom" aria-label="판결문 확대"><div><strong>${source}</strong><button type="button" data-size>더 크게</button><form method="dialog"><button type="submit" autofocus>닫기</button></form></div><section></section></dialog>
  </article>`;
}

export function casePages() {
  const common = {navKey:'cases',area:'교통사고',bodyClass:'cases-page'};
  const home = {name:'홈',path:'/'}, index = {name:heading,path:'/cases'};
  const card = c => '/images/cases/cards/' + (c?.slug || 'index') + '.png';
  return [
    {...common,file:'cases.html',title:'교통사고 사망사고 벌금형·집행유예 판결 비교 | 진원 실제 사례',desc:description, content:listing(),
     meta:{breadcrumbs:[home,index],image:card(),imageAlt:heading,updated:latest,
       items:cases.map(c=>({title:c.title,path:'/cases/'+c.slug}))}},
    ...cases.map(c=>({...common,file:link(c),title:c.title,desc:c.answer,content:detail(c),
      meta:{breadcrumbs:[home,index,{name:c.title,path:'/cases/'+c.slug}],image:card(c),imageAlt:kind(c)+' · '+c.short+' · '+verdict(c),
        updated:date(c),sources:c.refs.map(k=>laws[k][1]),
        article:{title:c.title,section:heading,subject:kind(c),counsel:{name:counsel,path:'/members/kwon-jinwon'},excerpt:c.answer,publishedAt:c.published,modifiedAt:date(c),author:'법률사무소 진원'}}}))
  ];
}

export const covers = [{name:'index',title:heading,subtitle:'교통사고 사망사고 벌금형과 집행유예 비교'},
  ...cases.map(c=>({name:c.slug,title:c.short,subtitle:kind(c)+'  /  '+verdict(c)}))];
