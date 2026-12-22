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
const description = '권진원 변호사가 변호한 교통사고 형사사건을 벌금형, 집행유예, 항소심 원심파기별로 찾아보세요. 익명화한 판결문과 함께 가납, 사회봉사, 수강명령의 의미를 설명합니다.';
const date = c => c.modified || c.published;
const latest = cases.map(date).sort().at(-1);
const published = d => '<time datetime="' + d + '">' + d.split('-').map(Number).join('. ') + '.</time>';
const topics = {
  insurance: ['traffic-driver-insurance-benefits', '운전자보험으로 보장받을 수 있는 비용'],
  settlement: ['traffic-gross-negligence-criminal-settlement', '형사합의에서 확인할 금액과 범위'],
  police: ['traffic-gross-negligence-police-investigation', '경찰 조사에 앞서 정리할 사고 기록'],
  appeal: ['traffic-serious-injury-criminal-liability', '교통사고 중상해와 형사책임의 판단 기준']
};
const row = (k,v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
const scope = '사례마다 사실관계와 적용 법령이 다릅니다. 같은 혐의라도 재판 결과는 달라질 수 있습니다.';
const tags = c => [c.fine ? 'fine' : 'stay', c.appeal && 'appeal', c.service && 'order'].filter(Boolean);
const kind = c => c.unspecified ? '교통사고' : '교통사고 치사';
const source = '판결문 익명화·편집본';
const card = (c, i) => `<a class="jc-item" data-tags="${tags(c).join(' ')}" data-search="${esc([charge(c),c.unspecified?'':'사망사고',extra(c),c.advance?'가납명령':'',c.question].join(' '))}" href="{{root}}${link(c)}">
  <div class="jc-paper" aria-hidden="true"><img src="{{root}}${photo(c)}" loading="lazy" decoding="async" alt="${esc(c.short)} · 판결문 익명화·편집본"></div>
  <div class="jc-item-info"><span class="jc-label">${kind(c)}${c.appeal ? '　/　항소심 원심파기' : ''}</span>
  <h3>${verdict(c)}</h3><p>${esc(c.short)}</p><span class="jc-action">사례 보기 ${ico('arrow')}</span></div>
  <span class="jc-no" aria-hidden="true">${String(i+1).padStart(2,'0')}</span></a>`;

export function homeCases() {
  return `<section class="jc-home" data-nav="light" aria-labelledby="cases-home"><div class="container">
  <div class="jc-home-head"><h2 class="h-lg" id="cases-home">진원 실제 사례</h2>
  <a class="textlink" href="cases.html">전체 사례 보기${ico('chev')}</a></div>
  <div class="jc-home-rows">${cases.slice(0,3).map(c=>`<a href="${link(c)}"><span>${c.appeal ? '항소심 원심파기' : kind(c)}</span><strong>${verdict(c)}</strong><span>${esc(c.short)}</span>${ico('arrow-ur')}</a>`).join('')}</div>
  <p>권진원 변호사의 교통사고 형사사건 판결문을 익명화해 소개합니다.</p>
</div></section>`;
}

function listing() {
  const filters = [['all','전체'],['fine','벌금형'],['stay','집행유예'],['appeal','항소심 원심파기'],['order','사회봉사·수강명령']];
  return `<section class="jc-hero" data-nav="dark"><div class="container">
    <div class="jc-intro"><span>JINWON　 /　 CASES</span>
    <h1>진원 실제 사례</h1>
    <p>권진원 변호사가 맡은 교통사고 형사사건을<br>판결문과 함께 살펴보세요.</p>
    <a href="{{root}}members/kwon-jinwon.html">${counsel} 대표변호사 프로필 ${ico('arrow-ur')}</a></div>
    <div class="jc-stack" aria-hidden="true"><img src="{{root}}${photo(cases[0])}" alt="권진원 변호사 담당 교통사고 판결문 익명화·편집본" fetchpriority="high"></div>
  </div></section>
  <section class="jc-board container" data-nav="light" aria-labelledby="case-index">
    <header><h2 id="case-index">교통사고 형사사건 <span aria-live="polite" data-jc-total>${cases.length}건</span></h2>
    <label class="jc-search" hidden>${ico('search')}<input type="search" aria-label="사례 검색" placeholder="형량 또는 키워드 검색" maxlength="80"></label></header>
    <div class="jc-tabs" role="group" aria-label="결과와 절차별 사례 보기" hidden>${filters.map(([id,t])=>`<button type="button" data-filter="${id}" aria-pressed="${id==='all'}">${t}</button>`).join('')}</div>
    <div class="jc-grid">${cases.map(card).join('')}</div>
    <p class="jc-empty" hidden>일치하는 사례가 없습니다. <button type="button">전체 사례 보기</button></p>
    <p class="jc-note">판결문 이미지는 개인정보를 가린 편집본입니다. ${scope}</p>
  </section>`;
}

function detail(c) {
  const original = '{{root}}' + photo(c);
  const [slug,more] = topics[c.topic];
  const note = notes[c.slug];
  const similar = cases.find(x=>x.slug===note.compare);
  const different = cases.find(x=>x!==similar && x!==c && !!x.fine!==!!c.fine);
  const ref = c.refs.map(k=>laws[k]).map(([name,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ${ico('arrow-ur')}</a>`).join('');
  const rows = [row('사건명',charge(c)), c.appeal && row('항소심 판단','원심판결 파기'),
    row('선고형', c.fine ? '벌금 '+money(c.fine) : '금고 '+c.term),
    c.stay && row('집행유예','판결 확정일부터 '+c.stay+'년'),
    c.service && row('추가 명령',extra(c)), c.fine && row('미납 시 환산',money(c.daily)+'당 노역장 유치 1일'),
    c.advance && row('가납명령','벌금 상당액'), row('변호인',counsel+' 변호사')].filter(Boolean).join('');
  return `<article class="jc-detail container" data-nav="light">
    ${crumbs([{label:'홈',href:'{{root}}index.html'},{label:heading,href:'{{root}}cases.html'},{label:kind(c)}])}
    <header><span class="jc-label">교통사고 형사사건${c.appeal?'　 /　 항소심':''}</span>
    <h1>${esc(c.title)}</h1><p>법률사무소 진원　·　게시 ${published(c.published)}</p></header>
    <div class="jc-body">
      <section class="jc-answer"><h2>${esc(c.question)}</h2><p>${esc(c.answer)}</p><dl>${rows}</dl></section>
      <figure class="jc-evidence"><a href="${original}" data-enlarge aria-label="판결문 익명화·편집본 확대">
        <img src="${original}" alt="${esc(charge(c)+' 판결문 익명화·편집본. '+(c.appeal?'원심파기, ':'')+verdict(c)+(extra(c)?', '+extra(c):''))}" fetchpriority="high">
        <span>${ico('search')} 크게 보기</span></a>
        <figcaption>${source} · 주문 발췌</figcaption>
      </figure>
      <div class="jc-explain">
        <h2>${esc(note.heading)}</h2><p>${esc(note.opening)}</p>
        <h2>${esc(c.point)}</h2><p>${esc(c.reading)}</p>
        <p>${esc(note.practice)}</p>
        <a class="jc-compare" href="{{root}}${link(similar)}"><span>비교해 볼 판결</span>${esc(similar.title)} ${ico('arrow-ur')}</a>
        <h2>내 사건에서 확인할 자료</h2><p>${esc(c.action)}</p>
        <fieldset><legend>진원 확인표</legend>${c.checklist.map(t=>`<label><input type="checkbox">${esc(t)}</label>`).join('')}</fieldset>
        <h2>자주 묻는 질문</h2>
        ${note.faq.map(([q,a])=>`<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
        <h2>관련 법령</h2><div class="jc-laws">${ref}</div>
        <p class="jc-note">법령은 주문을 이해하기 위한 참고 자료입니다. 사건 당시 조문은 국가법령정보센터의 연혁에서 확인하세요.</p>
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
    <section class="jc-related"><h2>함께 볼 실제 사례</h2>${[similar,different].map(x=>`<a href="{{root}}${link(x)}">${esc(x.title)} ${ico('arrow')}</a>`).join('')}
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
    {...common,file:'cases.html',title:'진원 실제 사례 | 교통사고 형사판결',desc:description, content:listing(),
     meta:{breadcrumbs:[home,index],image:card(),imageAlt:heading,updated:latest,
       items:cases.map(c=>({title:c.title,path:'/cases/'+c.slug}))}},
    ...cases.map(c=>({...common,file:link(c),title:c.title,desc:c.answer,content:detail(c),
      meta:{breadcrumbs:[home,index,{name:c.title,path:'/cases/'+c.slug}],image:card(c),imageAlt:c.short+' · '+verdict(c),
        updated:date(c),sources:c.refs.map(k=>laws[k][1]),
        article:{title:c.title,section:heading,excerpt:c.answer,publishedAt:c.published,modifiedAt:date(c),author:'법률사무소 진원'}}}))
  ];
}

export const covers = [{name:'index',title:heading,subtitle:'교통사고 형사사건과 판결 주문 해설'},
  ...cases.map(c=>({name:c.slug,title:verdict(c),subtitle:kind(c)+'  /  '+c.short}))];
