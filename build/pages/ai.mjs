// AI 진원 — 안내 화면(ai.html) · 분야별 공개 문답(ai/<분야>.html) · 처리 안내(ai/privacy.html)
// 문구는 기존 사이트의 AI 진원 페이지 그대로. 공개 문답은 build/data/qna.json.
// 공식 도메인은 기존 HQ 답변 서비스와 연결하며, 장애/시안에서는 공개 자료를 안내한다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc, ico, delay, pageHead, crumbs, CATS, AREA_SHORT } from '../lib.mjs';
import { columns } from './columns.mjs';

const qna = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/data/qna.json'), 'utf8'));
const group = (key) => qna.find((g) => g.key === key);

/* 대화 창의 분야 탭 · 바로 물어볼 수 있는 질문 (ref = 답으로 보여 줄 자료) */
const TOPICS = [
  {
    key: 'traffic', label: '교통사고',
    desc: '사고 직후의 대응부터 과실비율과 합의까지, 확인할 내용을 차근차근 정리합니다.',
    presets: [
      ['신호위반 사고', '신호위반 사고, 합의 전에 무엇을 확인해야 하나요?', 'column:traffic-signal-violation-accident'],
      ['과실비율', '보험사가 설명한 과실비율에 동의하지 않으면 어떻게 하나요?', 'qna:fault-disagreement'],
      ['사고 직후', '교통사고가 나면 무엇을 먼저 해야 하나요?', 'qna:first-response'],
    ],
  },
  {
    key: 'industrial', label: '산재',
    desc: '회사 동의와 산재 신청, 필요한 기록과 치료 절차를 함께 살펴봅니다.',
    presets: [
      ['회사 동의', '회사가 동의하지 않아도 산재 신청을 할 수 있나요?', 'qna:employer-consent'],
      ['신청 자료', '산재 신청 전에 어떤 자료를 정리하면 좋을까요?', 'qna:application-records'],
      ['치료와 신청', '치료 중인 병원에서 산재 신청을 도와줄 수 있나요?', 'qna:hospital-application'],
    ],
  },
  {
    key: 'insurance', label: '질병·진단금',
    desc: '진단서와 보험약관, 보험금 청구와 지급거절의 쟁점을 함께 확인합니다.',
    presets: [
      ['지급거절', '보험금 지급을 거절당했다면 무엇부터 확인하나요?', 'column:insurance-claim-denial-review'],
      ['진단금', '진단서가 있으면 진단금이 반드시 지급되나요?', 'qna:diagnosis-coverage'],
      ['청구 서류', '보험금 청구 서류는 무엇부터 준비하나요?', 'qna:claim-documents'],
    ],
  },
];

/* ref → 주소 (프로젝트 기준 상대 경로) */
const hrefOf = (ref) => {
  const [kind, id] = ref.split(':');
  if (kind === 'column') {
    if (!columns.some((c) => c.slug === id)) throw new Error(`없는 칼럼: ${id}`);
    return `columns/${id}.html`;
  }
  const g = qna.find((x) => x.items.some((it) => it.id === id));
  if (!g) throw new Error(`없는 문답: ${id}`);
  return `ai/${g.key}.html#${id}`;
};

const presetHTML = ([label, q, ref]) => `<a class="preset" href="{{root}}${hrefOf(ref)}" data-ref="${ref}" data-q="${esc(q)}"><b>${esc(label)}</b><span>${esc(q)}</span>${ico('arrow')}</a>`;

/* 분야 카드: 사진 없이 밝은 카드에 그 분야의 질문을 그대로 보여 준다 */
const topicCard = (g, i = 0) => `<a class="topic tone--${CATS[g.key].tone} reveal"${delay(i)} href="{{root}}ai/${g.key}.html">
          <p class="topic__eyebrow">${esc(g.eyebrow)}</p>
          <h3 class="topic__title">${esc(CATS[g.key].label)}</h3>
          <p class="topic__text">${esc(g.lead)}</p>
          <ul class="topic__qs">
            ${g.items.map((it) => `<li><b>Q</b><span>${esc(it.q)}</span></li>`).join('\n            ')}
          </ul>
          <span class="topic__go">문답 ${g.items.length}개 보기${ico('chev')}</span>
        </a>`;

const FINE = '본 답변은 인공지능이 생성한 일반 정보로, 사실과 다르거나 최신 기준과 차이가 있을 수 있습니다. 법적 효력이 없으며, 정확한 판단은 전문가와의 개별 상담을 통해 확인해 주세요.';
const ORDER = ['industrial', 'traffic', 'insurance'];   // 기존 사이트의 문답 순서

/* ------------------------------------------------------------------ AI 진원 (ai.html) */
const mainPage = () => {
  const first = TOPICS[0];
  const cards = ORDER.flatMap((key) => group(key).items.map((it) => ({ key, it })));
  const data = {
    topics: TOPICS.map((t) => ({ key: t.key, label: t.label, desc: t.desc, presets: t.presets.map(([label, q, ref]) => ({ label, q, ref, href: hrefOf(ref) })) })),
    qna: qna.flatMap((g) => g.items.map((it) => ({
      id: it.id, topic: g.key, cat: CATS[g.key].label, page: g.title, q: it.q, summary: it.summary, detail: it.detail,
      checks: it.checks, sources: it.sources, checked: it.checked, href: `ai/${g.key}.html#${it.id}`,
    }))),
    columns: columns.map((c) => ({ slug: c.slug, topic: c.cat, cat: c.catLabel, title: c.title, label: c.label, summary: c.summary, date: c.date, href: `columns/${c.slug}.html` })),
  };
  const content = `${pageHead({
    eyebrow: 'AI 진원',
    title: '당신의 질문에서,\n다음 단계로.',
    lead: '공식 자료에 근거한 공개 문답과 진원 칼럼을 참고합니다. 자료가 부족하면 확인이 필요하다고 안내합니다.',
    extra: `<a class="textlink phead__link reveal" style="--d:.18s" href="#qna">공개 문답과 칼럼 보기${ico('chev-d')}</a>`,
  })}

  <section class="aisec" data-nav="light">
    <div class="container aiwrap">
      <div class="aichat reveal" id="aiChat">
        <div class="aichat__top">
          <p class="aichat__name"><span class="aichat__logo" aria-hidden="true">${ico('spark')}</span>AI 진원 법률 안내</p>
          <button type="button" class="aichat__new" id="aiNew">＋ 새 대화</button>
        </div>
        <p class="aichat__status" id="aiStatus" role="status">답변 서비스 연결을 확인하고 있습니다. 공개 문답과 칼럼은 바로 확인하실 수 있습니다.</p>
        <div class="seg aichat__tabs" id="aiTabs" role="group" aria-label="질문 분야">
          ${TOPICS.map((t, i) => `<button type="button" data-topic="${t.key}" aria-pressed="${i === 0}">${esc(t.label)}</button>`).join('\n          ')}
        </div>
        <div class="aichat__intro" id="aiIntro">
          <h2 class="aichat__ask" id="aiAsk">${esc(first.label)}, 무엇이 궁금하신가요?</h2>
          <p class="aichat__desc" id="aiDesc">${esc(first.desc)}</p>
          <div class="aichat__presets" id="aiPresets">
            ${first.presets.map(presetHTML).join('\n            ')}
          </div>
        </div>
        <div class="aichat__log" id="aiLog" aria-live="polite"></div>
        <form class="aichat__form" id="aiForm" novalidate data-nodock>
          <div class="aichat__box">
            <label class="sr-only" for="aiInput">질문 입력</label>
            <textarea id="aiInput" rows="2" maxlength="1000" placeholder="${esc(first.label)}에 관해 편하게 물어보세요. 개인정보는 제외해 주세요."></textarea>
            <div class="aichat__bar">
              <span class="aichat__count" id="aiCount">0 / 1,000</span>
              <button type="submit" class="aichat__send">질문 보내기</button>
            </div>
          </div>
          <label class="aichat__agree"><input type="checkbox" id="aiAgree"><span>AI 이용 안내와 질문 처리 방식을 확인했습니다.</span></label>
          <p class="aichat__msg" id="aiMsg" role="status" aria-live="polite"></p>
        </form>
        <p class="aichat__fine">${FINE}</p>
        <p class="aichat__links"><a href="{{root}}ai/privacy.html">AI 이용 안내</a><a href="#qna">공개 문답 찾기</a><span>개인정보 입력을 삼가 주세요. 대화는 이 화면에서만 유지됩니다.</span></p>
      </div>

      <aside class="aiside">
        <div class="aiside__card aiside__card--blue reveal">
          <p class="aiside__eyebrow">JINWON, BY YOUR SIDE</p>
          <h2 class="aiside__title">답을 찾는 순간부터,<br>당신의 편에서.</h2>
          <p class="aiside__text">AI 안내로 정리하기 어려운 이야기는 진원이 직접 듣겠습니다.</p>
          <a class="btn btn--white" href="#consult">상담 안내</a>
        </div>
        <div class="aiside__card reveal" style="--d:.07s">
          <h2 class="aiside__label">자료와 함께 더 자세히</h2>
          ${TOPICS.map((t) => `<a class="aiside__link" href="{{root}}ai/${t.key}.html">${esc(t.label)} 공개 문답${ico('chev')}</a>`).join('\n          ')}
          <a class="aiside__link" href="{{root}}columns.html">진원 칼럼${ico('chev')}</a>
        </div>
      </aside>
    </div>
    <script type="application/json" id="aiData">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
  </section>

  <section class="gsec gsec--grey" id="qna" data-nav="light">
    <div class="container">
      <div class="gsec__head">
        <p class="eyebrow reveal">공개 문답 검색</p>
        <h2 class="h-lg reveal" style="--d:.06s">어떤 점이 궁금하신가요?</h2>
      </div>
      <form class="qsearch reveal" id="qSearch" role="search" novalidate>
        <div class="qsearch__field">
          ${ico('search')}
          <label class="sr-only" for="qInput">공개 문답 검색어</label>
          <input id="qInput" type="search" placeholder="궁금한 주제나 핵심 단어" autocomplete="off" enterkeyhint="search">
          <button type="submit">찾아보기</button>
        </div>
        <p class="qsearch__hint"><span>이런 질문부터</span>${['회사 동의', '과실비율', '진단금'].map((w) => `<button type="button" data-word="${w}">${w}</button>`).join('')}</p>
        <p class="qsearch__fine">미리 작성한 문답에서 핵심 단어를 찾습니다. 검색어는 저장하거나 AI에 전송하지 않습니다.</p>
      </form>
      <div class="qbar reveal">
        <div class="seg" id="qFilter" role="group" aria-label="문답 분야">
          <button type="button" data-cat="all" aria-pressed="true">전체</button>
          ${ORDER.map((k) => `<button type="button" data-cat="${k}" aria-pressed="false">${esc(CATS[k].label)}</button>`).join('\n          ')}
        </div>
        <p class="qbar__count" id="qCount" aria-live="polite">문답 ${cards.length}개</p>
      </div>
      <div class="qgrid" id="qGrid">
        ${cards.map(({ key, it }, i) => `<a class="qcard tone--${CATS[key].tone} reveal"${delay(i % 3)} href="{{root}}ai/${key}.html#${it.id}" data-cat="${key}" data-text="${esc(`${it.q} ${it.summary} ${it.detail} ${it.checks.join(' ')}`)}">
          <span class="ttag">${esc(CATS[key].label)}</span>
          <h3 class="qcard__q">${esc(it.q)}</h3>
          <p class="qcard__sum">${esc(it.summary)}</p>
          <span class="qcard__go">답변과 출처 보기${ico('chev')}</span>
        </a>`).join('\n        ')}
      </div>
      <p class="qgrid__empty" id="qEmpty" hidden></p>
    </div>
  </section>

  <section class="gsec" data-nav="light">
    <div class="container">
      <div class="gsec__head">
        <p class="eyebrow reveal">분야별 공개 문답</p>
        <h2 class="h-lg reveal" style="--d:.06s">상황에 맞게, 한 분야씩.</h2>
        <p class="lead reveal" style="--d:.12s">분야별 문답과 준비할 내용을 함께 읽어보세요.</p>
      </div>
      <div class="topics">
        ${ORDER.map((k, i) => topicCard(group(k), i)).join('\n        ')}
      </div>
      <div class="parea__more reveal">
        <a class="golink" href="{{root}}columns.html"><span class="golink__ico">${ico('book')}</span><span><b>진원 칼럼 보기</b><small>사건의 쟁점부터 놓치기 쉬운 권리까지</small></span>${ico('chev')}</a>
        <a class="golink" href="{{root}}ai/privacy.html"><span class="golink__ico">${ico('shield')}</span><span><b>AI 진원 처리 안내</b><small>답변에 쓰는 자료와 질문의 처리 방식</small></span>${ico('chev')}</a>
      </div>
      <div class="basis reveal">
        <h2 class="basis__title">안내의 기준</h2>
        <p>공식 자료에 근거해 작성한 일반적인 법률 정보입니다. 개별 사건의 결론이나 보상액을 보장하지 않으며, 구체적인 판단에는 사실관계와 자료 검토가 필요합니다. 각 문답에서 참고 출처와 확인일을 확인하실 수 있습니다.</p>
      </div>
    </div>
  </section>

  <section class="parea parea--cta" data-nav="light">
    <div class="container">
      <a class="card card--wide card--cta reveal" href="#consult">
        <div>
          <h2 class="card__title">문답으로 다 담지 못한 이야기,<br>진원이 직접 듣겠습니다.</h2>
          <p class="card__quote">24시간 · 연중무휴 — 야간·주말에도 상담 가능합니다.</p>
        </div>
        <span class="result__cta result__cta--blue">빠른 상담신청 ${ico('arrow')}</span>
      </a>
    </div>
  </section>`;
  return {
    file: 'ai.html',
    title: 'AI 진원',
    desc: '당신의 질문에서, 다음 단계로. 교통사고·산재·질병 및 보험금에 관한 일반적인 법률 정보를 공식 자료에 근거한 공개 문답과 진원 칼럼으로 안내합니다.',
    navKey: 'ai',
    content,
  };
};

/* ------------------------------------------------------------------ 분야별 공개 문답 (ai/<분야>.html) */
const answer = (it, i) => `<section class="qa__item" id="${it.id}">
            <p class="qa__no">QUESTION ${String(i + 1).padStart(2, '0')}</p>
            <h2 class="qa__q">${esc(it.q)}</h2>
            <p class="qa__sum">${esc(it.summary)}</p>
            <p class="qa__detail">${esc(it.detail)}</p>
            <div class="qa__box">
              <h3>함께 확인해 보세요</h3>
              <ul class="checks">
                ${it.checks.map((c) => `<li>${ico('check')}<span>${esc(c)}</span></li>`).join('\n                ')}
              </ul>
            </div>
            <div class="qa__box qa__box--src">
              <h3>참고한 공식 자료</h3>
              <ul class="srcs">
                ${it.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}${ico('arrow-ur')}</a></li>`).join('\n                ')}
              </ul>
            </div>
            <p class="qa__date">자료 확인일 ${esc(it.checked)} · 이후 법령·제도와 약관은 달라질 수 있습니다.</p>
          </section>`;

const topicPage = (g) => {
  const cat = CATS[g.key];
  const others = ORDER.filter((k) => k !== g.key).map(group);
  const content = `<article class="art" data-nav="light">
    <div class="container">
      ${crumbs([
    { label: 'AI 진원', href: '{{root}}ai.html' },
    { label: '공개 문답', href: '{{root}}ai.html#qna' },
    { label: cat.label },
  ])}
      <header class="art__head">
        <p class="art__cat"><span class="art__brand">${esc(g.eyebrow)}</span></p>
        <h1 class="art__title">${esc(g.title)}</h1>
        <p class="art__deck">${esc(g.lead)}</p>
        <p class="art__meta"><span>법률사무소 진원</span><span>공식 자료 확인 ${esc(g.date)}</span><span>문답 ${g.items.length}개</span></p>
      </header>
      <div class="art__grid">
        <aside class="toc" aria-label="이 페이지의 질문">
          <p class="toc__title">이 페이지의 질문</p>
          <ol class="toc__list">
            ${g.items.map((it, i) => `<li><a href="#${it.id}" data-toc="${it.id}"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(it.q)}</span></a></li>`).join('\n            ')}
          </ol>
        </aside>
        <div class="qa">
          <div class="notice">
            <b>읽기 전에</b>
            <p>공개 문답은 일반적인 법률 정보이며 개별 사건의 결론을 대신하지 않습니다. 실제 대응은 사건 경위, 가입 약관, 진료와 증빙 자료를 함께 확인한 뒤 결정해야 합니다.</p>
          </div>
          ${g.items.map(answer).join('\n          ')}
          ${g.key === 'traffic' ? `<a class="textlink" href="{{root}}cases.html#compare">교통사고 판결문 두 건 비교하기${ico('chev')}</a>
          ` : ''}<!-- TOPIC-COLUMNS:START --><!-- TOPIC-COLUMNS:END -->
        </div>
      </div>
      <div class="parea__more reveal">
        <a class="golink" href="{{root}}columns.html?category=${g.key}"><span class="golink__ico">${ico('book')}</span><span><b>관련 칼럼 보기</b><small data-column-count="${g.key}">${esc(cat.label)} 공개 칼럼을 확인하세요</small></span>${ico('chev')}</a>
        <a class="golink" href="{{root}}ai.html"><span class="golink__ico">${ico('spark')}</span><span><b>AI 진원에게 물어보기</b><small>질문을 남기면 맞는 자료를 찾아 안내합니다</small></span>${ico('chev')}</a>
      </div>
      <section class="related" aria-label="다른 분야 공개 문답">
        <div class="related__head">
          <h2 class="h-lg reveal">다른 분야도 살펴보세요</h2>
          <a class="textlink reveal" href="{{root}}ai.html#qna">공개 문답 전체 보기${ico('chev')}</a>
        </div>
        <div class="topics topics--2">
          ${others.map((o, i) => topicCard(o, i)).join('\n          ')}
        </div>
      </section>
      <a class="card card--wide card--cta qa__cta reveal" href="#consult">
        <div>
          <h2 class="card__title">당신의 상황에 맞는 답,<br>함께 살펴보겠습니다.</h2>
          <p class="card__quote">24시간 · 연중무휴 — 야간·주말에도 상담 가능합니다.</p>
        </div>
        <span class="result__cta result__cta--blue">빠른 상담신청 ${ico('arrow')}</span>
      </a>
    </div>
  </article>`;
  return {
    file: `ai/${g.key}.html`,
    title: g.title,
    desc: `${g.lead} 공식 자료에 근거해 정리한 ${cat.label} 공개 문답 ${g.items.length}개.`,
    navKey: 'ai',
    area: AREA_SHORT[cat.practice] || '',
    content,
  };
};

/* ------------------------------------------------------------------ AI 진원 처리 안내 (ai/privacy.html) */
const privacyPage = () => {
  const content = `<article class="art art--doc" data-nav="light">
    <div class="container container--narrow">
      <a class="backlink" href="{{root}}ai.html">${ico('chev-l')}AI 진원으로 돌아가기</a>
      <header class="art__head">
        <h1 class="art__title">AI 진원 처리 안내</h1>
        <p class="art__deck">AI 진원은 산재·교통사고·질병 및 보험금에 관한 일반적인 정보를 안내합니다. 전문가와의 상담이나 개별 사건에 대한 판단을 대신하지 않습니다.</p>
      </header>
      <div class="prose prose--doc">
        <h2>답변에 사용하는 자료</h2>
        <p>진원의 공개 문답과 발행된 칼럼을 찾아 답변의 근거로 제공합니다. 답변 아래에서 해당 자료와 연결된 공식 출처를 확인할 수 있습니다. 실시간으로 모든 법령·판례를 검색하는 서비스는 아니며, 자료 확인일 이후의 변경이나 개별 사건의 사실관계는 별도로 확인해야 합니다.</p>
        <h2>질문과 대화의 처리</h2>
        <ul>
          <li>질문을 보내면 해당 질문과 같은 분야의 앞선 대화가 진원의 답변 서버를 거쳐 AI 제공자에게 전송됩니다. 이용 안내를 확인한 뒤 질문을 보낼 수 있습니다.</li>
          <li>이름·연락처·주민등록번호·계좌번호, 타인의 정보, 진료기록이나 사건 서류 원문은 입력하지 마세요.</li>
          <li>질문과 답변은 현재 화면의 메모리에서만 유지되며 새로고침하거나 새 대화를 시작하면 사라집니다. 서버 데이터베이스나 브라우저 저장소에 대화 본문을 보관하지 않습니다.</li>
          <li>상담 신청 폼을 따로 제출하는 경우에는 그 폼에 안내된 개인정보 수집·이용 기준이 적용됩니다.</li>
        </ul>
        <h2>AI 제공자의 처리</h2>
        <p>기존 AI 진원과 동일하게 OpenAI API를 이용하며 응답 저장 기능을 끄고 사용합니다. 이 설정과 별개로 제공자의 안전성 점검 기록 등에는 별도 보관 정책이 적용됩니다. API 데이터는 기본적으로 모델 학습에 사용되지 않습니다. 상세 사항은 <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noopener noreferrer">AI 제공자의 데이터 처리 안내</a>에서 확인하실 수 있습니다.</p>
        <p>서비스 이용 한도·오류 점검을 위해 요청 식별자, 처리 상태, 토큰 수·사용량과 참고 자료 식별자를 기록하며 대화 본문은 이 운영 기록에 저장하지 않습니다. 연결이 어렵거나 한도에 도달하면 공개 자료 안내를 제공합니다.</p>
        <h2>이용 한도와 상담</h2>
        <p>한 대화에서 최대 10개 질문을 안내하며, 새 대화를 시작하거나 공개 문답과 칼럼을 직접 확인할 수 있습니다. 답변이 부족하거나 중요한 기한·손해·책임 판단이 필요한 경우 <a href="#consult">진원 상담</a>을 이용해 주세요.</p>
        <p class="art__note">안내 기준: 2026년 12월 8일</p>
      </div>
    </div>
  </article>`;
  return {
    file: 'ai/privacy.html',
    title: 'AI 진원 처리 안내',
    desc: 'AI 진원이 답변에 사용하는 자료와 질문·대화의 처리 방식, 이용 한도를 안내합니다.',
    navKey: 'ai',
    content,
  };
};

export default function aiPages() {
  return [mainPage(), ...ORDER.map((k) => topicPage(group(k))), privacyPage()];
}
