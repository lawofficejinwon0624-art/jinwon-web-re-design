import { crumbs, esc, ico } from '../lib.mjs';
import { overview, fields, roles, propertyPages, propertyFile } from '../data/property.mjs';
import { propertyDeck } from './property-cards.mjs';

const href = item => '{{root}}' + propertyFile(item);
const heading = item => item.headline.map(esc).join('<br>');
const art = item => `<img src="{{root}}images/property/${item.id}.svg" width="520" height="360" alt="${esc(item.art)}" decoding="async">`;
const files = item => `<ul class="property-docs">${item.docs.map(doc => `<li>${ico('check')}${esc(doc)}</li>`).join('')}</ul>`;

// Both links and introductory text are available without running the selector JS.
export function homeFields() {
  return fields.map(item => `        <article class="field-preview bento__panel" id="preview-${item.id}" hidden>
          ${propertyDeck(item)}
        </article>`).join('\n');
}

export const propertyEntry = () => `<section class="property-entry" data-nav="light">
    <div class="container">
      <div class="property-entry__box">
        <div>
          <p>부동산·도시정비</p>
          <h2><a href="${href(overview)}">정비사업과 명도, 입장별로 살펴보기 ${ico('arrow')}</a></h2>
          <div class="property-actions">${fields.map(item => `<a href="${href(item)}">${item.name} ${ico('chev')}</a>`).join('')}</div>
        </div>
        ${art(overview)}
      </div>
    </div>
  </section>`;

function hero(item) {
  const landing = item === overview;
  const trail = [{ label: '홈', href: '{{root}}index.html' }, { label: '업무분야', href: '{{root}}practice.html' }];
  if (!landing) trail.push({ label: overview.name, href: href(overview) });
  return `<section class="property-hero" data-nav="light">
    <div class="container">
      ${crumbs([...trail, { label: item.name }])}
      <div class="property-hero__body">
        <div class="property-hero__copy">
          <h1><span class="property-kicker">${item.kicker || item.name}</span>${heading(item)}</h1>
          <p class="property-lead">${esc(item.lead)}</p>
          <div class="property-actions">${landing
            ? fields.map(field => `<a href="${href(field)}">${field.name} ${ico('chev')}</a>`).join('')
            : `<a href="#consult">상담 신청 ${ico('arrow')}</a>${item.id === 'redevelopment'
              ? `<a href="#residents">입주민 안내 ${ico('chev-d')}</a>`
              : `<a href="#response">받은 서류 확인 ${ico('chev-d')}</a>`}`}
          </div>
        </div>
        ${art(item)}
      </div>
    </div>
  </section>`;
}

function clients() {
  return `<section class="property-section property-clients" data-nav="light" aria-labelledby="role-heading">
    <div class="container">
      <h2 id="role-heading">어떤 입장에서 상담을 원하시나요?</h2>
      <div class="property-tabs" aria-label="의뢰인 유형" hidden>${roles.map(role =>
        `<button type="button" id="tab-${role.id}" aria-controls="case-${role.id}">${role.name}</button>`).join('')}</div>
      ${roles.map(role => `<div class="property-client" id="case-${role.id}">
        <h3>${role.name}</h3>
        <ol>${role.points.map(([name, text], i) =>
          `<li><span aria-hidden="true">0${i + 1}</span><h4>${esc(name)}</h4><p>${esc(text)}</p></li>`).join('')}</ol>
      </div>`).join('\n      ')}
      <a class="property-resident-link" href="{{root}}practice/redevelopment.html#residents">이주 안내문을 받은 입주민이라면 ${ico('arrow')}</a>
    </div>
  </section>`;
}

const guideCards = () => `<section class="property-section property-section--soft" data-nav="light">
    <div class="container">
      <h2>분야별 업무와 상담 준비자료</h2>
      <div class="property-guides">${fields.map(item => `<a href="${href(item)}">
        <h3>${item.name} ${ico('arrow')}</h3>
        <ul>${item.services.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </a>`).join('')}</div>
    </div>
  </section>`;

function residents() {
  return `<section id="residents" class="property-section" data-nav="light">
    <div class="container">
      <p class="eyebrow">재개발·재건축 입주민 안내</p>
      <h2>이주 안내문을 받으셨나요?</h2>
      <p>보낸 곳과 받은 날짜부터 확인하세요. 서류에 적힌 회신 기한과 이주 예정일은 따로 표시해 두면 좋습니다.</p>
      <div class="resident-letters">
        <div><h3>조합원·소유자라면</h3>
          <p>분양신청서와 접수 기록을 찾아 관리처분계획에 반영된 내용을 확인하세요. 평가액에 이견이 있다면 평가 대상과 기준일을 함께 살핍니다.</p>
          <a href="#procedure">현금청산과 이주 절차 보기 ${ico('chev')}</a>
        </div>
        <div id="tenant"><h3>세입자라면</h3>
          <p>계약 만료일과 보증금 반환 약속을 정리하세요. 실제 입주일을 확인할 계약서와 거주 기록, 주거이전비·이사비 안내문을 준비하면 항목별 요건과 지급 일정을 살펴볼 수 있습니다.</p>
          <a href="#questions">주거이전비 관련 질문 보기 ${ico('chev')}</a>
        </div>
      </div>
      <div class="resident-notice"><h3>이주 요청과 함께 법원 서류도 받았다면</h3>
        <p>이주 안내에 적힌 일정과 법원에 답변할 기한을 따로 확인하세요. 소장과 가처분 결정문은 각각 다른 절차의 서류입니다.</p>
        <a href="{{root}}practice/eviction.html#response">소장·가처분 결정문 확인하기 ${ico('chev')}</a>
      </div>
      <a class="property-resident-link" href="#documents">상담 준비자료 확인하기 ${ico('chev-d')}</a>
    </div>
  </section>`;
}

function response() {
  return `<section id="response" class="property-section" data-nav="light">
    <div class="container">
      <p class="eyebrow">명도·가처분 입주민 안내</p>
      <h2>어떤 서류를 받으셨나요?</h2>
      <p>보낸 곳, 서류 제목, 실제로 받은 날을 먼저 확인하세요. 같은 주소에 관한 문서라도 확인해야 할 사항이 다릅니다.</p>
      <div class="resident-letters">
        <div id="complaint"><h3>건물 인도 소장</h3>
          <p>소장의 ‘청구취지’에서 비워 달라는 공간을, ‘청구원인’에서 상대방이 내세운 이유를 확인합니다. 청구를 다투려면 소장 부본을 송달받은 날과 법원 안내를 기준으로 답변서 제출 기한부터 살펴야 합니다.</p>
          <a href="#documents">계약서와 통지 내역 준비하기 ${ico('chev-d')}</a>
        </div>
        <div id="injunction"><h3>점유이전금지가처분 결정문</h3>
          <p>점유이전금지가처분은 점유 상태가 달라지는 것을 막아 인도 청구를 보전하는 절차입니다. 이 결정만으로 바로 퇴거해야 하는 것은 아닙니다. 결정문의 ‘주문’과 별지에서 금지된 행위와 대상 공간을 확인합니다.</p>
          <a href="#questions">가처분과 인도 집행의 차이 ${ico('chev-d')}</a>
        </div>
      </div>
      <div class="resident-notice"><h3>조합이나 임대인이 보낸 이주 안내문</h3>
        <p>요청한 이주일, 임대차 종료 시점과 보증금 반환 약속을 나란히 확인하세요. 재개발 구역이라면 보상 협의가 어디까지 진행됐는지도 함께 살핍니다.</p>
        <a href="{{root}}practice/redevelopment.html#residents">재개발·재건축 입주민 안내 ${ico('chev')}</a>
      </div>
    </div>
  </section>`;
}

function guide(item) {
  return `${item.id === 'redevelopment' ? residents() : response()}<section id="procedure" class="property-section" data-nav="light">
    <div class="container property-guide">
      <div><p class="eyebrow">${item.name}</p><h2>${item.guide}</h2></div>
      <ol>${item.points.map(([title,text],i) => `<li id="${item.pointIds[i]}">
        <span aria-hidden="true">0${i+1}</span>
        <div><h3>${esc(item.services[i])}</h3><strong>${esc(title)}</strong><p>${esc(text)}</p></div>
      </li>`).join('')}</ol>
    </div>
  </section>
  <section class="property-section property-section--soft" id="documents" data-nav="light">
    <div class="container property-prep">
      <div><h2>상담 전 준비자료</h2><p>${esc(item.note)}</p></div>
      ${files(item)}
    </div>
  </section>
  <section class="property-section" id="questions" data-nav="light">
    <div class="container">
      <h2>${item.name} 자주 묻는 질문</h2>
      <div class="property-faq">${item.questions.map(([q,a],i) => `<details${i ? '' : ' open'}>
        <summary>${esc(q)} ${ico('chev-d')}</summary><p>${esc(a)}</p>
      </details>`).join('')}</div>
      <div class="property-sources"><h3>관련 법령</h3>${item.sources.map(([name,url]) =>
        `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)} ${ico('chev')}</a>`).join('')}</div>
      <p class="disclaimer disclaimer--left">일반적인 법률 안내입니다. 개별 사실관계와 적용 법령에 따라 판단이 달라질 수 있습니다.</p>
    </div>
  </section>`;
}

export function property() {
  return propertyPages.map(item => ({
    file: propertyFile(item), title: item.title, desc: item.description, navKey: 'practice',
    bodyClass: 'property-page', area: item.name,
    content: `${hero(item)}
  ${item === overview ? clients() + guideCards() : guide(item)}
  <nav class="property-next container" data-nav="light" aria-label="관련 안내">
    ${item === overview ? `<a href="#consult">부동산 상담 신청 ${ico('arrow')}</a>` :
      propertyPages.filter(p => p !== item).map(p => `<a href="${href(p)}">${p.name} ${ico('chev')}</a>`).join('')}
    <a href="{{root}}columns.html?category=property">부동산 칼럼 ${ico('chev')}</a>
  </nav>`,
  }));
}
