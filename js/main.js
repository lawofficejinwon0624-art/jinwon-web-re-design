/* 법률사무소 진원 — 시안 인터랙션 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ico = (id, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

  // Native hash navigation needs the real heights of preceding sections.
  // Materialize them only after the visitor chooses an anchor (or opens a deep link).
  const sheet = $('.sheet');
  const prepareAnchor = (hash) => {
    if (!sheet || !hash || hash === '#') return;
    try { if (document.getElementById(decodeURIComponent(hash.slice(1)))) sheet.classList.add('is-anchor-navigation'); }
    catch { /* An invalid fragment leaves normal browser navigation untouched. */ }
  };
  prepareAnchor(window.location.hash);
  document.addEventListener('click', (event) => {
    const href = event.target.closest('a[href^="#"]')?.getAttribute('href');
    if (href) prepareAnchor(href);
  }, { capture: true });

  /* 스크롤바를 뺀 실제 화면 폭 (가로 레일 정렬용) */
  const setVW = () => root.style.setProperty('--vw', root.clientWidth + 'px');
  setVW();
  window.addEventListener('resize', setVW);

  /* ------------------------------------------------------------------
     스크롤 등장
  ------------------------------------------------------------------ */
  const revealIO = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          revealIO.unobserve(e.target);
        }
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    : null;
  const observeReveals = (scope = document) => {
    $$('.reveal:not(.is-in)', scope).forEach((el) => (revealIO ? revealIO.observe(el) : el.classList.add('is-in')));
  };

  /* 숫자 카운트업 */
  const runCount = (el) => {
    const to = parseFloat(el.dataset.count);
    const dec = Number(el.dataset.decimals || 0);
    if (reduceMotion || !Number.isFinite(to)) { el.textContent = to.toFixed(dec); return; }
    const t0 = performance.now();
    const dur = 1400;
    const tick = (t) => {
      const k = clamp((t - t0) / dur, 0, 1);
      el.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const countIO = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          countIO.unobserve(e.target);
          runCount(e.target);
        }
      }, { threshold: 0.6 })
    : null;
  const observeCounts = (scope = document) => {
    if (countIO) $$('[data-count]', scope).forEach((el) => countIO.observe(el));
  };

  /* 화면에 보일 때만 재생하는 보조 영상 */
  const autoIO = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          const v = e.target;
          if (e.isIntersecting && !reduceMotion) v.play().catch(() => {});
          else v.pause();
        }
      }, { threshold: 0.25 })
    : null;
  const observeVideos = (scope = document) => {
    if (autoIO) $$('video[data-autoplay]', scope).forEach((v) => autoIO.observe(v));
  };

  /* ------------------------------------------------------------------
     히어로 영상 (가로/세로 소스 전환, 일시정지)
  ------------------------------------------------------------------ */
  const hero = $('.hero');
  const video = $('#heroVideo');
  const toggle = $('#heroToggle');
  const mqPortrait = window.matchMedia('(max-width: 768px) and (orientation: portrait), (max-aspect-ratio: 3/4)');
  const connection = navigator.connection;
  const conserveData = Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType || '');
  let userPaused = reduceMotion || conserveData;
  let videoRequested = false;
  let heroCovered = false;

  const syncHeroVideo = () => {
    if (!video) return;
    const shouldPlay = !userPaused && !heroCovered && !document.hidden;
    if (shouldPlay && videoRequested) video.play().catch(() => {});
    else video.pause();
    if (toggle) {
      toggle.innerHTML = ico(userPaused ? 'play' : 'pause', 'ico--fill');
      toggle.setAttribute('aria-label', userPaused ? '배경 영상 재생' : '배경 영상 일시정지');
    }
  };
  const setHeroSource = () => {
    if (!video) return;
    const name = mqPortrait.matches ? 'hero-mobile' : 'hero-desktop';
    if (video.dataset.name === name && (!videoRequested || video.getAttribute('src'))) return;
    video.dataset.name = name;
    if (videoRequested) {
      video.classList.remove('is-playing');
      video.src = `videos/${name}.mp4`;
    }
    syncHeroVideo();
  };
  if (video) {
    setHeroSource();
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    const startVideo = () => {
      if (userPaused || videoRequested) return;
      videoRequested = true;
      setHeroSource();
    };
    // Paint the responsive poster and consultation controls before requesting video.
    const scheduleVideo = () => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(startVideo, { timeout: 1500 });
      else window.setTimeout(startVideo, 200);
    };
    if (document.readyState === 'complete') scheduleVideo();
    else window.addEventListener('load', scheduleVideo, { once: true });
    if (mqPortrait.addEventListener) mqPortrait.addEventListener('change', setHeroSource);
    document.addEventListener('visibilitychange', syncHeroVideo);
    if (toggle) toggle.addEventListener('click', () => {
      userPaused = !userPaused;
      if (!userPaused && !videoRequested) { videoRequested = true; setHeroSource(); }
      syncHeroVideo();
    });
  }

  /* 히어로 문구 속 바뀌는 단어 */
  const rot = $('#rot');
  if (rot) {
    const word = $('.rot__w', rot);
    const words = ['교통사고', '산업재해', '보험금 분쟁', '재개발·재건축', '명도·가처분', '형사사건'];
    let i = 0;
    const fit = () => { rot.style.width = `${word.offsetWidth + 28}px`; };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fit);
    window.addEventListener('resize', fit);
    fit();
    if (!reduceMotion) {
      setInterval(() => {
        if (heroCovered || document.hidden) return;
        word.classList.add('is-out');
        setTimeout(() => {
          i = (i + 1) % words.length;
          word.textContent = words[i];
          word.classList.remove('is-out');
          word.classList.add('is-pre');
          fit();
          void word.offsetWidth;
          word.classList.remove('is-pre');
        }, 380);
      }, 2600);
    }
  }

  /* ------------------------------------------------------------------
     업무분야 데이터 (jinwonlaw.co.kr 업무분야·메인의 실제 문구)
  ------------------------------------------------------------------ */
  const AREAS = {
    traffic: {
      kind: 'core', no: '01', name: '교통사고 사망 · 중상해', short: '교통사고 사망·중상해',
      title: '현장확인 즉시 대응',
      desc: '사고 직후의 현장 증거가 배상액을 결정합니다. 블랙박스·CCTV 확보, 과실비율 재산정, 후유장해 평가까지 21년 경력 손해사정사와 변호사가 한 팀으로 움직입니다.',
      href: 'practice.html#traffic',
      cards: [
        { tone: 'photo', img: 'images/activities/yesan-field-1.webp', alt: '예산 사고 지점 및 주변 시야 확인', title: '사고현장 즉시 출동 · 증거보전', quote: '사고 직후의 현장 증거가 배상액을 결정합니다.' },
        { tone: 'grey', title: '과실비율 이의 및 재산정', quote: '80:20이 20:80이 된 것은 우연이 아닙니다.', viz: ['ratio'] },
        { tone: 'sky', title: '후유장해 · 일실수입 정밀 산정', quote: '상해급수 7급 → 5급 인정', viz: ['grade', '7급', '5급'] },
        { tone: 'grey', title: '형사합의 및 민사 손해배상 병행', quote: '21년 경력 손해사정사와 변호사가 한 팀으로 움직입니다.', viz: ['track', '형사합의', '민사 손해배상'] },
      ],
      result: { label: '진원이 만든 결과', count: '4.2', unit: '배', text: '보험사 제시액 대비 확정 배상액', note: '2026 항소심 승소사례', cta: '교통사고 업무 자세히 보기' },
    },
    industrial: {
      kind: 'core', no: '02', name: '산재 · 근재', short: '산재·근재',
      title: '산재보험 위에, 근재보험까지',
      desc: '산재 승인만으로는 손해가 다 메워지지 않습니다. 산재보험이 보전하지 않는 위자료와 일실수입 차액은 사업주의 근로자재해보상책임보험(근재)에서 따로 청구해야 합니다. 21년 경력 손해사정사와 변호사가 두 절차를 함께 설계합니다.',
      href: 'practice.html#industrial',
      cards: [
        { tone: 'grey', title: '산재 신청 · 불승인 재심 대응', quote: '산재 불승인 처분 취소 · 요양 승인', viz: ['stamp', '불승인', '요양 승인'] },
        { tone: 'sky', title: '장해등급 판정 이의 및 재평가', quote: '산재급여와 실제 손해의 차이, 후유장해와 위자료까지 검토가 필요합니다.', viz: ['gap', '산재급여', '실제 손해'] },
        { tone: 'dark', title: '근재보험 초과손해 청구', quote: '근재보험 초과손해 1.2억 원 추가 청구 인용', viz: ['stack', '산재보험', '+1.2억 원', '근재보험 초과손해'] },
        { tone: 'photo', img: 'images/industrial-scene.webp', alt: '산업재해 발생 현장 예시', title: '사업주 상대 손해배상 병행', quote: '산재 승인만으로는 손해가 다 메워지지 않습니다.' },
      ],
      result: { label: '진원의 대응 범위', big: '산재 · 근재', text: '산재 신청부터 추가 손해 검토까지', cta: '산재·근재 업무 자세히 보기' },
    },
    insurance: {
      kind: 'core', no: '03', name: '보험분쟁 · 손해사정', short: '보험분쟁·손해사정',
      title: '보험사의 계산식을 역산합니다',
      desc: '보험금 부지급과 일방적 삭감, 채무부존재 소송에 맞서 계약자의 권리를 지킵니다. 21년 경력 손해사정사가 후유장해 평가와 손해액 산정을 소송 전 단계부터 함께 설계합니다.',
      href: 'practice.html#insurance',
      cards: [
        { tone: 'grey', title: '보험금 청구 소송 · 지급거절 대응', quote: '지급 거절 → 약관 재검토 후 보험금 전액 인정', viz: ['stamp', '지급 거절', '전액 지급'] },
        { tone: 'dark', title: '채무부존재확인 소송 방어', quote: '보험금 부지급과 일방적 삭감, 채무부존재 소송에 맞서 계약자의 권리를 지킵니다.', viz: ['shield'] },
        { tone: 'sky', title: '후유장해 등급 평가 · 재산정', quote: '후유장해 12급 → 9급 상향', viz: ['grade', '12급', '9급', '합의금 2.8배'] },
        { tone: 'grey', title: '일실수입 · 위자료 정밀 산정', quote: '일실수입 재산정 · 보험사 제시액 2.1배 합의', viz: ['multi', '보험사 제시액', '합의', '2.1배', 38, 80] },
      ],
      result: { label: '진원이 만든 결과', big: '전액 지급', text: '지급 거절 → 약관 재검토 후 보험금 전액 인정', note: '2026 보험금 분쟁 사례', cta: '보험분쟁 업무 자세히 보기' },
    },
    /* 형사사건 = 기존 '형사일반' + '성범죄'를 한 분야로 묶음 (문구는 두 분야의 기존 문구 그대로) */
    criminal: {
      kind: 'support', name: '형사사건', short: '형사사건',
      title: '수사부터 재판까지 전 과정 동행',
      desc: '고소·고발, 경찰·검찰 조사 동석, 구속영장 대응, 공판 변론까지 형사절차 전반을 수행합니다. 성범죄 사건은 무고한 피의자의 방어와 피해자의 권리 보호, 양쪽 모두에서 절차의 첫 단계부터 동행합니다.',
      items: ['조사 동석 · 의견서 제출', '구속영장 실질심사 대응', '공판 변론 · 양형자료', '수사 초기 진술 전략', '디지털 증거 분석', '피해자 국선 대리'],
      icons: ['users', 'shield', 'doc', 'chat', 'search', 'shield'],
    },
    redevelopment: { kind: 'property', name: '재개발·재건축', short: '재개발·재건축', title: '분양신청과 이주 일정 확인' },
    eviction: { kind: 'property', name: '명도·가처분', short: '명도·가처분', title: '점유 현황과 인도 절차 검토' },
    unknown: { kind: 'unknown', name: '잘 모르겠어요', short: '' },
  };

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

  const cardHTML = (c, i, href) => {
    const media = c.video
      ? `<video class="card__bg" muted loop playsinline preload="none" poster="${c.video}.jpg" data-autoplay><source src="${c.video}.mp4" type="video/mp4"></video>`
      : c.img ? `<img class="card__bg" src="${c.img}" alt="${c.alt}" loading="lazy" decoding="async">` : '';
    return `<a class="card card--${c.tone} reveal" style="--d:${(i * 0.07).toFixed(2)}s" href="${href}">
        ${media}
        <h3 class="card__title">${c.title}</h3>
        <p class="card__quote">${c.quote}</p>
        <span class="card__more">자세히 ${ico('chev')}</span>
        ${c.viz ? `<div class="card__viz">${VIZ[c.viz[0]](...c.viz.slice(1))}</div>` : ''}
      </a>`;
  };

  const ctaCardHTML = (delay = 0) => `<a class="card card--wide card--cta reveal" style="--d:${delay}s" href="#consult">
      <div>
        <h3 class="card__title">내 사건이 어느 분야인지 모르셔도 됩니다</h3>
        <p class="card__quote">상담을 남겨주시면 사건을 검토해 가장 적합한 구성원과 전략을 먼저 제안드립니다.</p>
      </div>
      <span class="result__cta result__cta--blue">빠른 상담신청 ${ico('arrow')}</span>
    </a>`;

  const headHTML = (eyebrow, title, desc) => `<div class="bento__head">
      <p class="eyebrow reveal">${eyebrow}</p>
      <h2 class="h-lg reveal" style="--d:.05s">${title}</h2>
      <p class="lead reveal" style="--d:.1s">${desc}</p>
    </div>`;

  const renderers = {
    core(a) {
      const r = a.result;
      const big = r.count
        ? `<p class="result__big"><span data-count="${r.count}" data-decimals="1">${r.count}</span><small>${r.unit}</small></p>`
        : `<p class="result__big result__big--text">${r.big}</p>`;
      return `${headHTML(`${a.no} · ${a.name}`, a.title, a.desc)}
        <div class="bento__grid">
          ${a.cards.map((c, i) => cardHTML(c, i, a.href)).join('')}
          <a class="card card--wide card--blue reveal" href="${a.href}">
            <div>
              <p class="result__label">${r.label}</p>
              ${big}
              <p class="result__text">${r.text}</p>
              ${r.note ? `<p class="result__note">${r.note}</p>` : ''}
            </div>
            <span class="result__cta">${r.cta} ${ico('arrow')}</span>
          </a>
        </div>
        <p class="bento__fine">* 사건 결과는 개별 사안의 사실관계에 따른 것으로 동일한 결과를 보장하지 않습니다.</p>`;
    },
    support(a) {
      return `${headHTML('04 · ' + a.name, a.title, a.desc)}
        <div class="bento__grid bento__grid--3">
          ${a.items.map((t, i) => `<div class="mini reveal" style="--d:${(i * 0.07).toFixed(2)}s"><span class="mini__ico">${ico(a.icons[i])}</span><h3 class="mini__title">${t}</h3></div>`).join('')}
          ${ctaCardHTML(0.2)}
        </div>`;
    },
    unknown() {
      const axes = Object.keys(AREAS).filter(k => k !== 'unknown').map((k, i) => {
        const a = AREAS[k];
        return `<button type="button" class="mini mini--btn reveal" style="--d:${(i * 0.07).toFixed(2)}s" data-area="${k}">
            <span class="mini__no">${String(i + 1).padStart(2, '0')}</span>
            <span><span class="mini__title">${a.name}</span><span class="mini__sub">${a.title}</span></span>
          </button>`;
      }).join('');
      return `${headHTML('잘 모르겠어요', '내 사건이 어느 분야인지 모르셔도 됩니다', '상담을 남겨주시면 사건을 검토해 가장 적합한 구성원과 전략을 먼저 제안드립니다.')}
        <div class="bento__grid bento__grid--3">
          ${axes}
          <a class="card card--wide card--blue reveal" style="--d:.2s" href="#consult">
            <div>
              <p class="result__label">24시간 · 연중무휴</p>
              <p class="result__big result__big--text">지금 물어보세요</p>
              <p class="result__text">전화 한 통, 카톡 한 줄이면 됩니다.</p>
            </div>
            <span class="result__cta">빠른 상담신청 ${ico('arrow')}</span>
          </a>
        </div>`;
    },
  };

  const panel = $('#bentoPanel');
  const consultArea = $('#consultArea');
  const consultDesc = $('.consult__desc');
  const usualDesc = consultDesc?.textContent;
  const fieldSection = $('#practice');
  const dockText = $('#dockText');
  const dockLink = $('.dock__bar');
  const defaultDockLabel = dockLink?.getAttribute('aria-label');
  const showDockArea = (key) => {
    if (!dockText || !dockLink || (dockText.dataset.selected || '') === key) return;
    if (key) {
      dockText.dataset.selected = key;
      dockLink.setAttribute('aria-label', key + ' 신청하기');
    } else {
      delete dockText.dataset.selected;
      dockLink.setAttribute('aria-label', defaultDockLabel);
    }
  };
  const fieldLabel = () => ({ traffic: '교통사고', insurance: '보험분쟁', unknown: '내 사건' }[currentArea] || AREAS[currentArea].short) + ' 상담';
  const previews = $$('.field-preview');
  let currentArea = $('#areaTabs [aria-current]')?.dataset.area || 'traffic';
  let userPicked = false;   /* 방문자가 분야를 직접 골랐는지 (하단 상담 바가 그 선택을 덮어쓰지 않도록) */

  const paintArea = (key) => {
    const a = AREAS[key];
    // The property decks are server-rendered. Reset their animations on exit
    // so revisiting a field behaves like rendering the other practice areas.
    for (const deck of previews) {
      const active = deck.id === 'preview-' + key;
      if (!active && deck.hidden) continue;
      deck.hidden = !active;
      if (active) observeReveals(deck);
      else {
        for (const el of $$('.reveal', deck)) {
          revealIO?.unobserve(el);
          el.classList.remove('is-in');
        }
      }
    }
    panel.hidden = a.kind === 'property';
    if (panel.hidden) return;
    panel.innerHTML = renderers[a.kind](a);
    observeReveals(panel);
    observeCounts(panel);
    observeVideos(panel);
  };
  const setArea = (key, { picked = false } = {}) => {
    const a = AREAS[key];
    if (!a || !panel) return;
    currentArea = key;
    $$('#areaTabs [data-area]').forEach((b) => {
      if (b.dataset.area === key) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    if (picked) {
      if (consultDesc) consultDesc.textContent = a.kind === 'property'
        ? '최근에 받은 통지나 계약 내용, 이주 또는 인도 일정을 간단히 알려주세요.' : usualDesc;
      if (userPicked) showDockArea(fieldLabel());
      if (consultArea) {
        consultArea.hidden = !a.short;
        consultArea.textContent = a.short ? `선택하신 분야 · ${a.short}` : '';
      }
    }
    paintArea(key);
  };

  if (panel) {
    const linkedDeck = () => previews.find(el => '#' + el.id === location.hash);
    const openLinkedDeck = () => {
      const deck = linkedDeck();
      if (!deck) return false;
      userPicked = true;
      setArea(deck.id.slice('preview-'.length), { picked: true });
      // A fragment pointing to a hidden deck needs a scroll after activation.
      deck.scrollIntoView({ behavior: 'instant' });
      return true;
    };
    if (!openLinkedDeck()) paintArea(currentArea);
    window.addEventListener('hashchange', openLinkedDeck);
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-area]');
      if (!b) return;
      // Keep native link navigation for a second click, modifiers and no-JS readers.
      if (b.tagName === 'A') {
        if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.button !== 0 || b.dataset.area === currentArea) return;
        e.preventDefault();
      }
      userPicked = true;
      setArea(b.dataset.area, { picked: true });
      // Restore the selected deck after following a card and coming back.
      if (AREAS[currentArea].kind === 'property' || linkedDeck()) {
        const hash = AREAS[currentArea].kind === 'property' ? '#preview-' + currentArea : '#practice';
        history.replaceState(history.state, '', hash);
      }
      if ($('#fieldPanels').getBoundingClientRect().top > window.innerHeight * .65 || !b.isConnected) {
        $('#pick').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    });
  }

  /* ------------------------------------------------------------------
     결과 마키 (끊김 없이 흐르도록 한 벌 더 복제)
  ------------------------------------------------------------------ */
  const track = $('#resultTrack');
  if (track) {
    $$('.rcard', track).forEach((c) => {
      const copy = c.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.appendChild(copy);
    });
  }

  /* ------------------------------------------------------------------
     스크롤: 내비 테마 · 히어로 덮임 · 고정 바
  ------------------------------------------------------------------ */
  const nav = $('#nav');
  const navSections = $$('[data-nav]');
  const dock = $('#dock');
  const fab = $('#fab');
  const consult = $('#consult');
  const footer = $('.footer');
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    // Read geometry together before changing styles to avoid repeated full-page layout.
    const cover = hero ? clamp(y / (hero.offsetHeight || vh), 0, 1) : 0;
    let theme = 'overlay';
    if (nav) for (const s of navSections) {
      if (s.getBoundingClientRect().top <= 45) theme = s.dataset.nav;
    }
    const cr = dock && consult ? consult.getBoundingClientRect() : null;
    const fieldBox = !userPicked && fieldSection?.getBoundingClientRect();
    const atFooter = cr && footer ? footer.getBoundingClientRect().top < vh - 40 : false;

    if (hero) {
      hero.style.setProperty('--cover', cover.toFixed(3));
      const covered = cover >= 1;
      if (covered !== heroCovered) {
        heroCovered = covered;
        hero.classList.toggle('is-covered', covered);
        syncHeroVideo();
      }
    }

    if (nav) {
      if (nav.dataset.theme !== theme) nav.dataset.theme = theme;
    }

    if (cr) {
      if (fieldBox) showDockArea(fieldBox.top < vh * .5 && fieldBox.bottom > vh * .35 ? fieldLabel() : '');
      const inConsult = cr.top < vh * 0.7 && cr.bottom > vh * 0.35;
      const past = y > vh * 0.6;
      dock.classList.toggle('is-on', past && !inConsult && !atFooter);
      if (fab) fab.classList.toggle('is-on', past);
    }
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ------------------------------------------------------------------
     주력 분야 카드: 카드 속 작은 화면이 '검토 중 → 검토 완료'로 채워짐
     · 화면에 들어오면 한 번 재생하고, 마우스를 올리면 다시 재생
     · 교통사고 카드는 피해자 ↔ 가해자를 번갈아 보여 주다가, 방문자가 고르면 멈춤
  ------------------------------------------------------------------ */
  const focus = $('.focus');
  if (focus) {
    const hasIO = 'IntersectionObserver' in window;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    /* 시간(ms): 검토 중으로 머무는 시간 · 줄 사이 간격 · 마지막 줄 뒤 완료까지 · 카드 사이 시차 · 자동 전환 간격 · 다시 들어온 뒤 전환까지 */
    const T = { start: 560, row: 300, done: 360, card: 260, auto: 5600, resume: 2600 };
    const cards = $$('.fcard', focus);
    const sideBySide = () => cards.length > 1
      && Math.abs(cards[0].getBoundingClientRect().top - cards[cards.length - 1].getBoundingClientRect().top) < 8;

    focus.classList.add('is-js');

    /* 스피너는 섹션이 화면에 있을 때만 돈다 */
    if (hasIO && !reduceMotion) {
      new IntersectionObserver((entries) => {
        for (const e of entries) focus.classList.toggle('is-live', e.isIntersecting);
      }).observe(focus);
    }

    cards.forEach((card, index) => {
      const stage = $('.fcard__stage', card);
      const views = $$('.fview', card);
      if (!stage || !views.length) return;

      const sw = $('.fswitch', card);
      const btns = sw ? $$('button', sw) : [];
      const multi = views.length > 1 && btns.length === views.length;   // 피해자 | 가해자 전환이 있는 카드
      const rowsOf = (view) => $$('.frow:not(.frow--ghost)', view);

      let side = Math.max(0, views.findIndex((v) => !v.hidden));   // 지금 보이는 화면
      let auto = multi && !reduceMotion;   // 스스로 번갈아 보여 주는 중 (방문자가 고르면 끝)
      let seen = false;                    // 한 번이라도 화면에 들어왔는지
      let visible = false;                 // 지금 화면 안에 있는지
      let hovering = false;                // 마우스가 카드 위에 있는지
      let busy = false;                    // 검토 중 → 검토 완료가 진행 중인지
      let timers = [];
      let autoTimer = 0;

      const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
      const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
      const finish = (view) => {
        rowsOf(view).forEach((row) => row.classList.add('is-on'));
        view.classList.add('is-done');
        busy = false;
      };
      const reset = (view) => {
        rowsOf(view).forEach((row) => row.classList.remove('is-on'));
        view.classList.remove('is-done');
      };

      /* 검토 중 → 줄이 하나씩 채워짐 → 검토 완료 */
      const play = (view, delay = 0) => {
        clearTimers();
        if (reduceMotion) { finish(view); return; }
        reset(view);
        busy = true;
        const rows = rowsOf(view);
        rows.forEach((row, i) => later(() => row.classList.add('is-on'), delay + T.start + i * T.row));
        later(() => finish(view), delay + T.start + Math.max(0, rows.length - 1) * T.row + T.done);
      };

      const show = (i, { enter = false, delay = 0 } = {}) => {
        side = i;
        views.forEach((view, n) => { view.hidden = n !== i; });
        if (multi) {
          sw.dataset.side = String(i);
          btns.forEach((btn, n) => btn.setAttribute('aria-pressed', n === i ? 'true' : 'false'));
        }
        const view = views[i];
        if (enter && !reduceMotion) {
          view.classList.remove('is-enter');
          void view.offsetWidth;
          view.classList.add('is-enter');
        }
        play(view, delay);
      };

      /* 자동 전환: 화면 안에 있고, 마우스가 올라와 있지 않고, 방문자가 아직 고르지 않았을 때만 */
      const stopAuto = () => { clearTimeout(autoTimer); autoTimer = 0; };
      const queueAuto = (wait) => {
        stopAuto();
        if (!auto || !visible || hovering || document.hidden) return;
        autoTimer = setTimeout(() => {
          autoTimer = 0;
          if (!auto || !visible || hovering || document.hidden) return;
          show((side + 1) % views.length, { enter: true });
          queueAuto(T.auto);
        }, wait);
      };

      /* 방문자가 직접 고르면 자동 전환을 끝내고, 고른 쪽을 재생 */
      if (multi) {
        btns.forEach((btn, n) => {
          btn.addEventListener('click', () => {
            auto = false;
            stopAuto();
            seen = true;
            show(n, { enter: n !== side });
          });
        });
      }

      if (reduceMotion) {
        /* 움직임 줄이기: 자동 전환 없이 어느 쪽이든 '검토 완료' 상태로 */
        views.forEach(finish);
        return;
      }

      views.forEach(reset);   // '검토 중'으로 대기

      const enterView = () => {
        visible = true;
        if (!seen) {
          seen = true;
          const delay = sideBySide() ? index * T.card : 0;
          show(side, { delay });
          queueAuto(T.auto + delay);
        } else {
          queueAuto(T.resume);
        }
      };
      const leaveView = () => { visible = false; stopAuto(); };

      if (hasIO) {
        new IntersectionObserver((entries) => {
          for (const e of entries) (e.isIntersecting ? enterView() : leaveView());
        }, { threshold: 0.4 }).observe(stage);
      } else {
        enterView();
      }

      const replay = () => { if (seen && !busy && !(multi && auto)) show(side); };
      if (canHover) {
        card.addEventListener('mouseenter', () => { hovering = true; stopAuto(); replay(); });
        card.addEventListener('mouseleave', () => { hovering = false; queueAuto(T.resume); });
      }
      card.addEventListener('focusin', (e) => {
        let byKeyboard = false;
        try { byKeyboard = e.target.matches(':focus-visible'); } catch (err) { byKeyboard = false; }
        if (byKeyboard && !e.target.closest('.fswitch')) replay();
      });
      if (multi) {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) stopAuto();
          else queueAuto(T.resume);
        });
      }
    });
  }

  /* ------------------------------------------------------------------
     하단 상담 바: 주력 분야 문구가 3초마다 아래에서 위로 넘어감
  ------------------------------------------------------------------ */
  const dockLines = dock ? $$('.dock__line', dock) : [];
  let dockIdx = 0;
  if (dockLines.length > 1) {
    window.setInterval(() => {
      if (document.hidden || dockText?.dataset.selected || !dock.classList.contains('is-on')) return;
      const cur = dockLines[dockIdx];
      dockIdx = (dockIdx + 1) % dockLines.length;
      const next = dockLines[dockIdx];
      cur.classList.remove('is-on');
      cur.classList.add('is-out');
      next.classList.add('is-on');
      window.setTimeout(() => {          /* 위로 나간 문구를 소리 없이 다시 아래 대기 위치로 */
        cur.classList.add('is-reset');
        cur.classList.remove('is-out');
        void cur.offsetWidth;
        cur.classList.remove('is-reset');
      }, 650);
    }, 3000);
  }
  if (dockLink) {
    dockLink.addEventListener('click', () => {
      /* 분야를 따로 고르지 않은 방문자는, 누른 순간 보이던 문구의 분야로 상담을 접수 */
      const key = dockText?.dataset.selected ? currentArea : dockLines[dockIdx]?.dataset.key;
      if (!userPicked && key) setArea(key, { picked: true });
    });
  }

  /* ------------------------------------------------------------------
     진원의 활동 레일
  ------------------------------------------------------------------ */
  const rail = $('#actsRail');
  if (rail) {
    /* 레일 아래 가로 스크롤바: 손잡이 너비 = 보이는 비율, 위치 = 넘긴 정도 */
    const bar = $('#actsBar');
    const thumb = bar ? $('.hbar__thumb', bar) : null;
    const maxScroll = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
    let barRaf = 0;
    let railVisible = !('IntersectionObserver' in window);
    const paintBar = () => {
      barRaf = 0;
      if (!bar || !thumb || !railVisible) return;
      const max = maxScroll();
      bar.hidden = max <= 4;
      if (bar.hidden) return;
      const w = clamp(rail.clientWidth / rail.scrollWidth, 0.12, 1);
      const p = clamp(rail.scrollLeft / max, 0, 1);
      thumb.style.width = `${w * 100}%`;
      thumb.style.transform = `translateX(${((p * (1 - w)) / w) * 100}%)`;
      bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    };
    const sync = () => { if (railVisible && !barRaf) barRaf = window.requestAnimationFrame(paintBar); };
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
      railVisible = entry.isIntersecting;
      if (railVisible) sync();
    }, { rootMargin: '300px 0px' }).observe(rail);
    rail.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    window.addEventListener('load', sync);
    if ('ResizeObserver' in window) new ResizeObserver(sync).observe(rail);
    sync();

    /* 끌다가 놓으면 가장 가까운 카드에 부드럽게 맞춘 뒤 스냅을 다시 켠다 */
    let freeTimer = 0;
    const settle = () => {
      const cards = $$('.act:not([hidden])', rail);
      const max = maxScroll();
      let best = rail.scrollLeft;
      if (cards.length) {
        const base = cards[0].offsetLeft;
        let gap = Infinity;
        cards.forEach((c) => {
          const pos = Math.min(c.offsetLeft - base, max);
          const d = Math.abs(pos - rail.scrollLeft);
          if (d < gap) { gap = d; best = pos; }
        });
      }
      rail.scrollTo({ left: best, behavior: reduceMotion ? 'auto' : 'smooth' });
      window.clearTimeout(freeTimer);
      freeTimer = window.setTimeout(() => rail.classList.remove('is-free'), reduceMotion ? 0 : 500);
    };

    if (bar && thumb) {
      let grab = null;
      const seek = (e) => {
        if (!grab) return;
        const span = grab.w - grab.tw;
        const x = clamp(e.clientX - grab.left - grab.off, 0, span);
        rail.scrollLeft = span > 0 ? (x / span) * maxScroll() : 0;
      };
      bar.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const b = bar.getBoundingClientRect();
        const t = thumb.getBoundingClientRect();
        const onThumb = e.clientX >= t.left && e.clientX <= t.right;
        grab = { left: b.left, w: b.width, tw: t.width, off: onThumb ? e.clientX - t.left : t.width / 2 };
        window.clearTimeout(freeTimer);
        rail.classList.add('is-free');
        bar.classList.add('is-drag');
        try { bar.setPointerCapture(e.pointerId); } catch (err) { /* 캡처를 못 해도 끌기는 동작한다 */ }
        seek(e);
        e.preventDefault();
      });
      bar.addEventListener('pointermove', seek);
      const drop = () => {
        if (!grab) return;
        grab = null;
        bar.classList.remove('is-drag');
        settle();
      };
      bar.addEventListener('pointerup', drop);
      bar.addEventListener('pointercancel', drop);
      bar.addEventListener('lostpointercapture', drop);
      bar.addEventListener('keydown', (e) => {
        const page = rail.clientWidth * 0.8;
        const max = maxScroll();
        let to = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = rail.scrollLeft + page / 2;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = rail.scrollLeft - page / 2;
        else if (e.key === 'PageDown') to = rail.scrollLeft + page;
        else if (e.key === 'PageUp') to = rail.scrollLeft - page;
        else if (e.key === 'Home') to = 0;
        else if (e.key === 'End') to = max;
        if (to === null) return;
        e.preventDefault();
        rail.scrollTo({ left: clamp(to, 0, max), behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }

    const filters = $$('#actsFilter button');
    filters.forEach((b) => b.addEventListener('click', () => {
      filters.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const k = b.dataset.kind;
      $$('.act', rail).forEach((a) => { a.hidden = k !== 'all' && a.dataset.kind !== k; });
      rail.scrollTo({ left: 0 });
      paintBar();
    }));

    /* 마우스 드래그로 넘기기 */
    let down = false;
    let moved = false;
    let sx = 0;
    let sl = 0;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; rail.classList.add('is-drag'); }
      if (moved) rail.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      rail.classList.add('is-free');
      window.setTimeout(() => rail.classList.remove('is-drag'), 0);
      settle();
    });
    rail.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
    rail.addEventListener('dragstart', (e) => e.preventDefault());
  }

  /* ------------------------------------------------------------------
     상담 신청 (연락처 남기기)
  ------------------------------------------------------------------ */
  const form = $('#consultForm');
  if (form) {
    const phone = $('#phone');
    const contentInput = $('#consultContent');
    const agree = $('#agree');
    const msg = $('#consultMsg');
    const btn = $('.callback__btn', form);
    const fmt = (v) => {
      const d = v.replace(/\D/g, '').slice(0, 11);
      if (d.length <= 3) return d;
      if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
      if (d.length <= 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
      return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
    };
    const say = (t) => { msg.textContent = t; };
    phone.addEventListener('input', () => { phone.value = fmt(phone.value); say(''); });
    contentInput.addEventListener('input', () => say(''));
    agree.addEventListener('change', () => say(''));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (btn.disabled || form.classList.contains('is-done')) return;
      const digits = phone.value.replace(/\D/g, '');
      if (!/^(010\d{8}|01[16789]\d{7,8})$/.test(digits)) { say('휴대폰 번호를 정확히 입력해 주세요.'); phone.focus(); return; }
      const content = contentInput.value.trim();
      if (!content || content.length > 1000) { say('상담 내용을 1,000자 이내로 간단히 입력해 주세요.'); contentInput.focus(); return; }
      if (!agree.checked) { say('개인정보 수집·이용에 동의해 주세요.'); agree.focus(); return; }
      btn.disabled = true;
      btn.textContent = '접수 중…';
      say('');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch('/api/consult', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: digits, content, consent: true }),
          signal: controller.signal,
        });
        const receipt = await res.json();
        if (!res.ok || receipt.ok !== true) throw new Error('Receipt not confirmed');
        form.classList.add('is-done');
        $('.callback__done', form).focus();
      } catch (err) {
        say('접수 중 문제가 발생했습니다. 1551-4308로 전화 주시면 바로 도와드리겠습니다.');
        btn.disabled = false;
        btn.textContent = '상담 신청';
      } finally {
        clearTimeout(timeout);
      }
    });
  }

  /* ------------------------------------------------------------------
     사진으로 보는 길 안내 (출구 → 건물 → 간판)
     - 화면에 보이는 동안만 자동으로 넘어가고, 사진을 누르고 있는 동안은 멈춘다
     - 진행 막대(CSS 애니메이션)가 끝나는 순간 다음 단계로 넘긴다
  ------------------------------------------------------------------ */
  const wayf = $('#wayf');
  if (wayf) {
    const stage = $('.wayf__stage', wayf);
    const bars = $$('.wayf__bars i', wayf);
    const stepBtns = $$('.wayf__step', wayf);
    const wayfToggle = $('#wayfToggle');
    const total = stepBtns.length;
    let step = 0;
    let inView = !('IntersectionObserver' in window);
    let stopped = reduceMotion; // 멈춤 버튼을 눌렀거나, 움직임 줄이기 설정인 경우
    let holding = false;        // 사진을 누르고 있는 동안
    let keyFocus = false;       // 키보드로 안쪽을 탐색하는 동안
    let pressAt = 0;

    const sync = () => {
      const visible = inView && !document.hidden;
      stage.classList.toggle('is-inview', visible && !reduceMotion);
      stage.classList.toggle('is-live', visible && !stopped && !holding && !keyFocus);
      if (wayfToggle) {
        wayfToggle.innerHTML = ico(stopped ? 'play' : 'pause', 'ico--fill');
        wayfToggle.setAttribute('aria-label', stopped ? '길 안내 자동 넘김 시작' : '길 안내 자동 넘김 멈추기');
      }
    };
    const go = (i, restart = true) => {
      step = ((i % total) + total) % total;
      stage.dataset.step = String(step);
      bars.forEach((b, k) => { b.classList.remove('is-on'); b.classList.toggle('is-done', k < step); });
      if (restart) void stage.offsetWidth; // Only restart an already visible progress animation.
      bars[step].classList.add('is-on');
      stepBtns.forEach((b, k) => { if (k === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    };

    stage.addEventListener('animationend', (e) => { if (e.animationName === 'wayfBar') go(step + 1); });
    stepBtns.forEach((b, k) => b.addEventListener('click', () => go(k)));
    $$('.wayf__hit', wayf).forEach((h) => {
      const release = () => { if (holding) { holding = false; sync(); } };
      h.addEventListener('pointerdown', () => { pressAt = performance.now(); holding = true; sync(); });
      h.addEventListener('pointerup', release);
      h.addEventListener('pointercancel', release);
      h.addEventListener('pointerleave', release);
      h.addEventListener('click', () => {
        if (performance.now() - pressAt > 450) return; // 길게 누른 것은 '멈춤'이지 넘김이 아니다
        go(step + (h.dataset.dir === 'prev' ? -1 : 1));
      });
    });
    wayf.addEventListener('focusin', (e) => {
      try { keyFocus = e.target.matches(':focus-visible'); } catch (err) { keyFocus = false; }
      sync();
    });
    wayf.addEventListener('focusout', (e) => { if (!wayf.contains(e.relatedTarget)) { keyFocus = false; sync(); } });
    if (wayfToggle) wayfToggle.addEventListener('click', () => { stopped = !stopped; sync(); });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0.35 }).observe(stage);
    }
    go(0, false);
    sync();
  }

  /* ------------------------------------------------------------------
     모바일 메뉴
  ------------------------------------------------------------------ */
  const burger = $('#burger');
  const menu = $('#menu');
  if (burger && menu) {
    const setMenu = (open) => {
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      nav.classList.toggle('nav--menu', open);
      root.classList.toggle('is-locked', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      burger.innerHTML = ico(open ? 'x' : 'menu');
    };
    burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false); });
    window.matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  observeReveals();
  observeCounts();
  observeVideos();
})();
