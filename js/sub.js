/* 법률사무소 진원 — 하위 페이지 인터랙션
   업무분야 · 구성원 프로필 · 진원의 활동 · 법률가이드 · 진원 칼럼 · AI 진원
   (홈은 js/main.js. 내비·메뉴·상담 신청·하단 상담 바의 동작은 홈과 같다) */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  const base = document.body.dataset.root || '';   // 이 페이지에서 사이트 맨 위 폴더까지의 상대 경로
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ico = (id, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const scrollMode = reduceMotion ? 'auto' : 'smooth';

  /* ------------------------------------------------------------------
     스크롤 등장 · 숫자 카운트업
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

  /* ------------------------------------------------------------------
     스크롤: 내비 테마 · 하단 상담 바 · 지금 읽는 위치 표시
  ------------------------------------------------------------------ */
  const nav = $('#nav');
  const navSections = $$('[data-nav]');
  const dock = $('#dock');
  const fab = $('#fab');
  const consult = $('#consult');
  const footer = $('.footer');
  const noDock = $$('[data-nodock]');   // 이 요소(질문 입력칸)가 화면 아래쪽에 걸리면 상담 바·말풍선 버튼이 가리지 않게 비킨다
  const spies = [];        // 스크롤할 때마다 실행할 '지금 위치' 계산
  let typing = false;      // 글을 입력하는 동안에는 하단 상담 바를 숨긴다
  let ticking = false;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;

    if (nav) {
      let theme = 'light';
      for (const s of navSections) {
        if (s.getBoundingClientRect().top <= 30) theme = s.dataset.nav;
      }
      if (nav.dataset.theme !== theme) nav.dataset.theme = theme;
    }

    if (dock && consult) {
      const cr = consult.getBoundingClientRect();
      const inConsult = cr.top < vh * 0.7 && cr.bottom > vh * 0.35;
      const atFooter = footer ? footer.getBoundingClientRect().top < vh - 40 : false;
      const past = y > 240;
      /* 화면 아래 96px 띠에서 box(상담 바·말풍선 버튼)의 가로 범위와 겹치는 입력칸이 있는가 */
      const covers = (box) => {
        const b = box.getBoundingClientRect();
        return noDock.some((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > vh - 96 && r.top < vh && r.right > b.left && r.left < b.right;
        });
      };
      dock.classList.toggle('is-on', past && !inConsult && !atFooter && !typing && !covers(dock));
      if (fab) fab.classList.toggle('is-on', past && !covers(fab));
    }

    for (const spy of spies) spy();
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('load', onScroll);

  document.addEventListener('focusin', (e) => {
    typing = e.target.matches('textarea, input[type="search"], input[type="text"]');
    onScroll();
  });
  document.addEventListener('focusout', () => { typing = false; onScroll(); });

  /* 링크 묶음(links) 중 '지금 읽고 있는 구역'의 링크에 aria-current 를 붙인다 */
  const addSpy = (links, key, { offset, keepFirst = false, onChange = null }) => {
    const items = links
      .map((a) => ({ a, el: document.getElementById(a.dataset[key]) }))
      .filter((it) => it.el);
    if (!items.length) return;
    let current;
    spies.push(() => {
      const line = offset();
      let hit = keepFirst ? items[0] : null;
      for (const it of items) {
        if (it.el.getBoundingClientRect().top <= line) hit = it;
      }
      if (hit === current) return;
      current = hit;
      items.forEach((it) => {
        if (it === hit) it.a.setAttribute('aria-current', 'true');
        else it.a.removeAttribute('aria-current');
      });
      if (hit && onChange) onChange(hit.a);
    });
  };

  /* 페이지 안 바로가기 줄 (업무분야 · 법률가이드) */
  const subnav = $('#subnav');
  if (subnav) {
    const navH = nav ? nav.offsetHeight : 60;
    addSpy($$('[data-spy-link]', subnav), 'spyLink', {
      offset: () => Math.max(navH + subnav.offsetHeight + 60, window.innerHeight * 0.4),   // 다음 구역의 제목이 화면 위쪽 40%에 들어오면 넘어간다
      keepFirst: true,
      onChange: (a) => {   // 좁은 화면: 지금 구역의 버튼이 보이도록 줄을 옆으로 넘긴다
        const box = a.parentElement;
        if (box.scrollWidth <= box.clientWidth) return;
        box.scrollTo({ left: a.offsetLeft - (box.clientWidth - a.offsetWidth) / 2, behavior: scrollMode });
      },
    });
  }

  // Keep the full role guides readable if scripts are disabled.
  const roleTabs = $('.property-tabs');
  if (roleTabs) {
    const tabs = $$('button', roleTabs);
    const choose = (index) => {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
      });
    };
    roleTabs.setAttribute('role', 'tablist');
    tabs.forEach((tab, i) => {
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      tab.setAttribute('role', 'tab');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
      tab.addEventListener('click', () => choose(i));
      tab.addEventListener('keydown', (event) => {
        const next = { ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
        if (!Object.hasOwn(next, event.key)) return;
        event.preventDefault();
        choose(next[event.key]);
        tabs[next[event.key]].focus();
      });
    });
    choose(0);
    roleTabs.hidden = false;
  }
  /* 글 옆 목차 (칼럼 · 공개 문답) */
  const tocLinks = $$('.toc a[data-toc]');
  if (tocLinks.length) addSpy(tocLinks, 'toc', { offset: () => Math.max(170, window.innerHeight * 0.33) });

  /* ------------------------------------------------------------------
     상담 분야: 페이지가 다루는 분야 → 방문자가 고른 분야 → (둘 다 없으면) 하단 바에 보이던 분야
  ------------------------------------------------------------------ */
  const DOCK_AREAS = { traffic: '교통사고 사망·중상해', industrial: '산재·근재', insurance: '보험분쟁·손해사정' };
  const consultArea = $('#consultArea');
  let area = document.body.dataset.area || '';
  let areaFrom = area ? 'page' : '';   // 'page' | 'pick' | 'dock'
  const showArea = (label) => {
    if (!consultArea) return;
    consultArea.hidden = !area;
    consultArea.textContent = area ? `${label} · ${area}` : '';
  };
  showArea('상담 분야');
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-consult-area]');
    if (!b) return;
    area = b.dataset.consultArea || '';
    areaFrom = 'pick';
    showArea('선택하신 분야');
  });

  /* 하단 상담 바: 주력 분야 문구가 3초마다 넘어간다. 한 분야를 다루는 페이지에서는 그 분야 문구로 고정 */
  const dockBar = dock ? $('.dock__bar', dock) : null;
  const dockLines = dock ? $$('.dock__line', dock) : [];
  let dockIdx = Math.max(0, dockLines.findIndex((l) => l.classList.contains('is-on')));
  const pinned = dockLines.findIndex((l) => DOCK_AREAS[l.dataset.key] === area);
  if (pinned >= 0) {
    dockLines.forEach((l, i) => l.classList.toggle('is-on', i === pinned));
    dockIdx = pinned;
  } else if (dockLines.length > 1) {
    window.setInterval(() => {
      if (document.hidden || !dock.classList.contains('is-on')) return;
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
  if (dockBar) {
    dockBar.addEventListener('click', () => {
      const key = dockLines[dockIdx] && dockLines[dockIdx].dataset.key;
      if ((areaFrom === '' || areaFrom === 'dock') && DOCK_AREAS[key]) {
        area = DOCK_AREAS[key];
        areaFrom = 'dock';
        showArea('선택하신 분야');
      }
    });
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

  /* ------------------------------------------------------------------
     진원의 활동: 구분 고르기 · 사진 크게 보기
  ------------------------------------------------------------------ */
  const storyFilter = $$('#storyFilter button');
  if (storyFilter.length) {
    const stories = $$('.story');
    storyFilter.forEach((b) => b.addEventListener('click', () => {
      storyFilter.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const k = b.dataset.kind;
      stories.forEach((s) => { s.hidden = k !== 'all' && s.dataset.kind !== k; });
    }));
  }

  if ($('a[data-shot]')) {
    let lb = null;        // 처음 사진을 누를 때 만든다
    let parts = null;
    let items = [];
    let idx = 0;
    let opener = null;
    let swipedAt = 0;

    const show = (i) => {
      idx = ((i % items.length) + items.length) % items.length;
      const it = items[idx];
      parts.img.src = it.href;
      parts.img.alt = it.cap;
      parts.cap.textContent = it.cap;
      parts.count.textContent = `${idx + 1} / ${items.length}`;
      $$('.lb__thumb', parts.thumbs).forEach((t, k) => {
        if (k === idx) {
          t.setAttribute('aria-current', 'true');
          parts.thumbs.scrollTo({ left: t.offsetLeft - (parts.thumbs.clientWidth - t.offsetWidth) / 2, behavior: scrollMode });
        } else t.removeAttribute('aria-current');
      });
      if (items.length > 1) { const pre = new Image(); pre.src = items[(idx + 1) % items.length].href; }
    };
    const close = () => {
      lb.classList.remove('is-open');
      lb.setAttribute('aria-hidden', 'true');
      root.classList.remove('is-locked');
      if (opener) opener.focus({ preventScroll: true });
    };
    const build = () => {
      lb = document.createElement('div');
      lb.className = 'lb';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', '활동 사진 크게 보기');
      lb.setAttribute('aria-hidden', 'true');
      lb.innerHTML = `<div class="lb__top"><span class="lb__count" aria-live="polite"></span><button type="button" class="lb__close" aria-label="닫기">${ico('x')}</button></div>
        <div class="lb__stage">
          <img class="lb__img" alt="" decoding="async">
          <button type="button" class="lb__hit lb__hit--prev" tabindex="-1" aria-hidden="true"></button>
          <button type="button" class="lb__hit lb__hit--next" tabindex="-1" aria-hidden="true"></button>
        </div>
        <p class="lb__cap"></p>
        <div class="lb__thumbs" role="group" aria-label="사진 고르기"></div>`;
      document.body.appendChild(lb);
      parts = {
        img: $('.lb__img', lb), cap: $('.lb__cap', lb), count: $('.lb__count', lb), thumbs: $('.lb__thumbs', lb),
        stage: $('.lb__stage', lb), closeBtn: $('.lb__close', lb), prev: $('.lb__hit--prev', lb), next: $('.lb__hit--next', lb),
      };
      parts.closeBtn.addEventListener('click', close);
      /* 사진의 왼쪽 절반을 누르면 이전, 오른쪽 절반을 누르면 다음 */
      parts.prev.addEventListener('click', () => { if (performance.now() - swipedAt > 400) show(idx - 1); });
      parts.next.addEventListener('click', () => { if (performance.now() - swipedAt > 400) show(idx + 1); });
      parts.thumbs.addEventListener('click', (e) => {
        const t = e.target.closest('.lb__thumb');
        if (t) show(Number(t.dataset.i));
      });
      /* 손가락으로 옆으로 밀어 넘기기 */
      let tx = null;
      parts.stage.addEventListener('touchstart', (e) => { tx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
      parts.stage.addEventListener('touchend', (e) => {
        if (tx === null || items.length < 2) return;
        const dx = e.changedTouches[0].clientX - tx;
        tx = null;
        if (Math.abs(dx) < 48) return;
        swipedAt = performance.now();
        show(idx + (dx < 0 ? 1 : -1));
      }, { passive: true });
      document.addEventListener('keydown', (e) => {
        if (!lb.classList.contains('is-open')) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); return; }
        if (e.key === 'Tab') {   // 열려 있는 동안 초점은 이 안에서만 돈다
          const f = [parts.closeBtn, ...$$('.lb__thumb', parts.thumbs)];
          const first = f[0];
          const last = f[f.length - 1];
          if (!lb.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
          else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
    };
    const open = (a) => {
      if (!lb) build();
      const group = a.closest('[data-shots]');
      const links = group ? $$('a[data-shot]', group) : [a];
      items = links.map((l) => {
        const im = $('img', l);
        return { href: l.href, cap: l.dataset.cap || '', thumb: im ? (im.currentSrc || im.src) : l.href };
      });
      const many = items.length > 1;
      parts.thumbs.hidden = !many;
      parts.prev.hidden = !many;
      parts.next.hidden = !many;
      parts.thumbs.innerHTML = items.map((it, i) => `<button type="button" class="lb__thumb" data-i="${i}" aria-label="${esc(it.cap)} (${i + 1} / ${items.length})"><img src="${esc(it.thumb)}" alt=""></button>`).join('');
      opener = a;
      lb.classList.add('is-open');
      lb.setAttribute('aria-hidden', 'false');
      root.classList.add('is-locked');
      show(links.indexOf(a));
      parts.closeBtn.focus();
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-shot]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(a);
    });
  }

  /* ------------------------------------------------------------------
     진원 칼럼 목록: 분야 고르기 · 더 보기 (주소의 ?cat= 으로 분야를 미리 고를 수 있다)
  ------------------------------------------------------------------ */
  const colGrid = $('#colGrid');
  if (colGrid && !colGrid.hasAttribute('data-server-list')) {
    const PAGE = 12;
    const posts = $$('.post', colGrid);
    const chips = $$('#colFilter .fchip');
    const moreWrap = $('#colMoreWrap');
    const more = $('#colMore');
    let cat = 'all';
    let shown = PAGE;
    const paint = () => {
      const list = posts.filter((p) => cat === 'all' || p.dataset.cat === cat);
      posts.forEach((p) => { p.hidden = true; });
      list.slice(0, shown).forEach((p) => { p.hidden = false; });
      const left = list.length - shown;
      if (moreWrap) moreWrap.hidden = left <= 0;
      if (more && left > 0) more.textContent = `칼럼 더 보기 (${left}편)`;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.cat === cat)));
    };
    const wanted = new URLSearchParams(window.location.search).get('cat');
    if (wanted && chips.some((c) => c.dataset.cat === wanted)) cat = wanted;
    chips.forEach((c) => c.addEventListener('click', () => {
      cat = c.dataset.cat;
      shown = PAGE;
      paint();
      try { window.history.replaceState(null, '', cat === 'all' ? window.location.pathname : `?cat=${cat}`); } catch (err) { /* 주소를 못 바꿔도 목록은 동작한다 */ }
    }));
    if (more) more.addEventListener('click', () => {
      const firstNew = posts.filter((p) => cat === 'all' || p.dataset.cat === cat)[shown];
      shown += PAGE;
      paint();
      if (firstNew) firstNew.focus({ preventScroll: true });
    });
    paint();
  }

  /* ------------------------------------------------------------------
     AI 진원 — 기존 HQ 답변 서비스와 공개 자료 안내를 같은 디자인에서 제공한다.
     대화는 분야별 화면 메모리에서만 유지한다. 연결 실패 시 답변을 가장하지 않는다.
  ------------------------------------------------------------------ */
  const aiChat = $('#aiChat');
  const aiDataEl = $('#aiData');
  if (aiChat && aiDataEl) {
    let data = null;
    try { data = JSON.parse(aiDataEl.textContent); } catch (err) { data = null; }
    if (data) {
      const tabs = $$('#aiTabs button');
      const intro = $('#aiIntro');
      const ask = $('#aiAsk');
      const desc = $('#aiDesc');
      const presets = $('#aiPresets');
      const log = $('#aiLog');
      const aiForm = $('#aiForm');
      const input = $('#aiInput');
      const counter = $('#aiCount');
      const agree = $('#aiAgree');
      const msg = $('#aiMsg');
      const LIMIT = 10;      // 한 대화에서 안내하는 질문 수
      let topic = data.topics[0].key;
      let asked = 0;
      let busy = false;
      const say = (t) => { msg.textContent = t; };
      const client = window.JinwonAi?.createClient({ hostname: window.location.hostname });
      const status = $('#aiStatus');
      const rooms = Object.fromEntries(data.topics.map(t => [t.key, { html: '', asked: 0, history: [] }]));
      let history = [];
      let realtime = false;
      if (client) client.status().then(available => {
        realtime = available;
        status.textContent = available ? '공개 문답과 칼럼을 바탕으로 AI가 답합니다.' : '현재 공개 문답과 칼럼을 바탕으로 자료를 안내합니다. 실시간 답변은 공식 홈페이지에서 연결 상태에 따라 제공됩니다.';
      }).catch(() => { status.textContent = '실시간 연결을 잠시 이용할 수 없습니다. 공개 문답과 칼럼에서 자료를 안내합니다.'; });
      const setBusy = value => {
        busy = value;
        tabs.forEach(b => { b.disabled = value; });
        $('#aiNew').disabled = value;
        $('.aichat__send').disabled = value;
        input.disabled = value;
      };

      /* 질문과 자료를 글자 두 개씩 묶어 비교한다 (조사·어미가 붙어도 같은 낱말을 찾기 위해).
         기준은 '틀린 자료를 보여 주느니 못 찾았다고 말한다' — 제목에서 겹치는 낱말이 있어야 하고,
         질문의 핵심 낱말을 자료가 얼마나 덮는지(cover)를 함께 본다. */
      const norm = (s) => String(s).toLowerCase().replace(/[^0-9a-z가-힣]+/g, ' ').trim();
      /* 질문 말투에 흔한 글자쌍은 비교에서 뺀다 */
      const STOP = new Set(('하나 나요 인가 가요 습니 니다 어떻 떻게 무엇 엇을 엇부 있나 되나 해야 야하 합니 입니 는지 건가 까요 을까 어요 에요 예요 싶어 싶습 궁금 금합 금해 알려 려주 주세 세요 어떤 언제 얼마 마나 그리 리고 하는 하면 했는 는데 인데 에서 으로 부터 까지 이나 거나 라고 다고 에게 한테 제가 저는 저희 우리 있는 없는 있을 없을 되는 됩니 될까 한다 했습 였습 았습 었습 것이 것은 것을 경우 때는 대해 대한 관련 무슨 어디 이런 그런 같은 같이 정도 도와 와주 있습 없습 수있 할수 인지 한지 일까 되면 어야 아야 '
        + '하지 지않 않는 않으 않았 않습 는다 다며 다면 다는 라는 라면 라서 해서 해도 해요 했어 했다 했더 하고 하게 하기 하려 려면 려고 하세 하셨 하시 시는 시면 받았 받은 받을 받고 받는 았는 었는 였는 겠습 겠어 이고 이며 이라 이에 이요 아요 지요 네요 는요 군요 나서 고서 면서 지만 은지 을지 한데 어서 아서 때문 문에 위해 통해 따라 대로 만큼 처럼 보다 에도 에는 으며 하며 되어 되었 됐는 됐어 됐습 돼요 되요 줘요 주나 주는 줍니 준다 나오 오나 가능 능한 능할 방법 문의 질문 상황 내용 지금 현재 혹시 그냥 정말 너무 많이 조금 계속 다시 이후 이전 요즘 오늘 어제 최근 그래 래서 런데 그럼').split(' '));
      const STOP1 = new Set('이 그 저 것 수 등 및 또 더 안 못 잘 꼭 왜 좀 때 후 전 중 내 제 나 너 뭐 뭘 건 걸 게 거 데 곳 분 명 개 번 원 년 월 일 시 만 약 한 두 세 네 다 큰 새 총 각 매 온 첫 본 타 당 측 쪽 간 별 상 하 외 초 말 급 호 차 대'.split(' '));
      /* 같은 뜻의 다른 말: 질문에 이 표현이 있으면 자료에서 쓰는 낱말을 덧붙여 찾는다 */
      const SYN = [
        [/돌아가[셨신시]|숨[졌진]|세상을\s*떠|죽[었은]/, '사망'],
        [/공사\s*(장|현장)/, '건설현장'],
        [/(출근|퇴근)\s*(길|하다|중)/, '출퇴근'],
        [/산업\s*재해/, '산재'],
        [/거부/, '거절'],
      ];
      const expand = (q) => SYN.reduce((s, [re, add]) => (re.test(q) ? `${s} ${add}` : s), q);
      /* 낱말 안의 글자쌍 + 한 글자 낱말(암·뇌처럼 뜻이 큰 것) */
      const tokens = (s) => {
        const set = new Set();
        for (const w of norm(s).split(' ')) {
          if (w.length === 1) { if (/[가-힣]/.test(w) && !STOP1.has(w)) set.add(w); continue; }
          for (let i = 0; i < w.length - 1; i += 1) { const g = w.slice(i, i + 2); if (!STOP.has(g)) set.add(g); }
        }
        return set;
      };

      const mk = (kind, it, head, body) => ({ kind, it, topic: it.topic, headSet: tokens(head), allSet: tokens(`${head} ${body}`), headText: norm(head), allText: norm(`${head} ${body}`) });
      const docs = [
        ...data.qna.map((it) => mk('qna', it, it.q, `${it.summary} ${it.detail} ${it.checks.join(' ')}`)),
        ...data.columns.map((it) => mk('column', it, `${it.title} ${it.label}`, it.summary)),
      ];
      const inAll = (d, t) => (t.length === 1 ? d.allText.includes(t) : d.allSet.has(t));
      const inHead = (d, t) => (t.length === 1 ? d.headText.includes(t) : d.headSet.has(t));
      const dfCache = new Map();
      const df = (t) => {      // 이 낱말이 실린 자료 수
        if (!dfCache.has(t)) dfCache.set(t, docs.reduce((n, d) => n + (inAll(d, t) ? 1 : 0), 0));
        return dfCache.get(t);
      };
      const idf = (t) => Math.log((docs.length + 1) / (df(t) + 0.5));   // 드문 낱말일수록 무겁게
      const BODY = 0.5;        // 제목이 아니라 본문에만 있는 낱말은 절반만 쳐 준다

      /* 질문은 낱말별로 묶어 둔다 (한 낱말만 겹친 자료를 걸러내기 위해).
         낱말 끝에 조사가 붙어 생긴 글자쌍(신청+은 → '청은')은 자료에 없는 말이면 버린다. */
      const PART = '은는이가을를에도만과와로';
      const qWords = (q) => {
        const seen = new Set();
        const words = [];
        for (const w of norm(expand(q)).split(' ')) {
          let ts = [...tokens(w)];
          if (w.length >= 3 && PART.includes(w[w.length - 1]) && df(w.slice(-2)) === 0) ts = ts.filter((t) => t !== w.slice(-2));
          ts = ts.filter((t) => !seen.has(t));
          ts.forEach((t) => seen.add(t));
          if (ts.length) words.push(ts);
        }
        return words;
      };

      /* 질문과 가까운 자료를 가까운 순서로 */
      const search = (q) => {
        const words = qWords(q);
        if (!words.length) return [];
        /* 질문의 무게: 자료에 전혀 없는 낱말은 1.5, 일부만 아는 낱말(개인+회생처럼 다른 뜻의 합성어)의
           모르는 부분은 2씩 더한다 — 질문의 핵심을 자료가 다루지 못한다는 신호다. */
        let total = 0;
        for (const ts of words) {
          const known = ts.filter((t) => df(t) > 0);
          if (!known.length) { total += 1.5; continue; }
          total += known.reduce((s, t) => s + idf(t), 0) + (ts.length - known.length) * 2;
        }
        return docs.map((d) => {
          let hit = 0;
          let head = 0;
          let mw = 0;          // 겹친 낱말 수
          for (const ts of words) {
            let any = false;
            for (const t of ts) {
              if (!df(t)) continue;
              const w = idf(t);
              if (inHead(d, t)) { hit += w; head += w; any = true; } else if (inAll(d, t)) { hit += w * BODY; any = true; }
            }
            if (any) mw += 1;
          }
          return { d, hit, head, mw, cover: hit / total, score: hit + (d.topic === topic ? 0.25 : 0) };
        })
          .filter((r) => r.head >= 1.6
            && ((r.hit >= 5 && r.cover >= 0.3) || (r.hit >= 2.6 && r.cover >= 0.5) || (r.hit >= 1.8 && r.cover >= 0.6))
            && (words.length === 1 || r.mw >= 2 || r.head >= 5))
          .sort((a, b) => b.score - a.score);
      };
      /* 상담 방법·비용·위치를 묻는 말: 자료 대신 상담 안내를 보여 준다 */
      const CONSULT = /상담(?!원|사)|예약|수임료|선임(료|비)|착수금|(변호사|소송)\s*(비용|비|료)|비용이?\s*(얼마|어떻게|궁금)|위치|주소|오시는\s*길|찾아가|전화\s*번호|연락처|(영업|운영)\s*시간/;      const byRef = (ref) => {
        const [kind, id] = String(ref).split(':');
        return docs.find((d) => d.kind === kind && (kind === 'qna' ? d.it.id === id : d.it.slug === id)) || null;
      };

      const refLink = (d) => (d.kind === 'qna'
        ? `<a href="${base}${esc(d.it.href)}"><span>공개 문답 · ${esc(d.it.q)}</span>${ico('chev')}</a>`
        : `<a href="${base}${esc(d.it.href)}"><span>진원 칼럼 · ${esc(d.it.title)}</span>${ico('chev')}</a>`);
      const FINE = '일반적인 법률 정보이며 개별 사건의 결론을 대신하지 않습니다.';
      const answerHTML = (d, others) => {
        const it = d.it;
        const more = others.map(refLink).join('');
        if (d.kind === 'qna') {
          return `<span class="msg__label">자료 안내 · ${esc(it.cat)} 공개 문답</span>
            <h3 class="msg__title">${esc(it.q)}</h3>
            <p class="msg__text">${esc(it.summary)}</p>
            <p class="msg__text">${esc(it.detail)}</p>
            <p class="msg__sub">함께 확인해 보세요</p>
            <ul class="msg__checks">${it.checks.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
            <p class="msg__sub">참고한 자료</p>
            <div class="msg__refs">
              <a href="${base}${esc(it.href)}"><span>${esc(it.page)}에서 출처와 함께 보기</span>${ico('chev')}</a>
              ${it.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener"><span>공식 자료 · ${esc(s.label)}</span>${ico('arrow-ur')}</a>`).join('')}
              ${more}
            </div>
            <p class="msg__date">자료 확인일 ${esc(it.checked)} · ${FINE}</p>`;
        }
        return `<span class="msg__label">자료 안내 · ${esc(it.cat)} 칼럼</span>
          <h3 class="msg__title">${esc(it.title)}</h3>
          <p class="msg__text">${esc(it.summary)}</p>
          <p class="msg__sub">참고한 자료</p>
          <div class="msg__refs">
            <a href="${base}${esc(it.href)}"><span>칼럼 전문 읽기</span>${ico('chev')}</a>
            ${more}
          </div>
          <p class="msg__date">발행 ${esc(it.date)} · ${FINE}</p>`;
      };
      const emptyHTML = () => `<span class="msg__label">자료 안내</span>
        <h3 class="msg__title">이 질문에 맞는 자료를 찾지 못했습니다</h3>
        <p class="msg__text">진원의 공개 문답과 칼럼에는 아직 이 내용을 다룬 자료가 없습니다. 핵심 단어를 바꿔 다시 물어보시거나, 상담으로 남겨 주시면 사건을 검토해 안내드리겠습니다.</p>
        <div class="msg__acts"><a href="#qna">공개 문답 찾아보기</a><a href="#consult">상담 신청</a></div>`;

      const guideHTML = () => `<span class="msg__label">상담 안내</span>
        <h3 class="msg__title">상담은 이렇게 신청하실 수 있습니다</h3>
        <p class="msg__text">아래 ‘빠른 상담신청’에 연락처를 남기시거나 1551-4308로 전화해 주세요. 야간·주말에도 상담 가능합니다. 비용·절차처럼 사건마다 달라지는 내용은 상담에서 안내드립니다.</p>
        <div class="msg__acts"><a href="#consult">빠른 상담신청</a><a href="tel:15514308">전화 1551-4308</a><a href="${base}index.html#location">찾아오시는 길</a></div>`;

      const bubble = (cls, html) => {
        const el = document.createElement('div');
        el.className = `msg ${cls}`;
        if (html) el.innerHTML = html;
        log.appendChild(el);
        return el;
      };
      const liveHTML = reply => `<span class="msg__label">${reply.kind === 'ai' ? 'AI가 생성한 안내' : '자료 안내'}</span>
        ${reply.answer.split('\n').filter(Boolean).map(line => `<p class="msg__text">${esc(line)}</p>`).join('')}
        ${reply.sources.length ? `<p class="msg__sub">답변에 참고한 자료</p><div class="msg__refs">${reply.sources.map(source => `<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(source.title)}</span>${ico('chev')}</a>${source.references.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer"><span>공식 자료 · ${esc(r.title)}</span>${ico('arrow-ur')}</a>`).join('')}`).join('')}</div>` : ''}
        ${reply.followUp ? `<p class="msg__text">${esc(reply.followUp)}</p>` : ''}
        ${reply.needsConsultation ? '<div class="msg__acts"><a href="#consult">내 사건 상담하기</a></div>' : ''}
        <p class="msg__date">${FINE}</p>`;
      const send = async (q, ref) => {
        if (busy) return;
        if (!agree.checked) { say('AI 이용 안내와 질문 처리 방식을 확인하고 체크해 주세요.'); agree.focus(); return; }
        if (asked >= LIMIT) { say(`한 대화에서는 질문 ${LIMIT}개까지 안내합니다. ‘새 대화’를 눌러 다시 시작해 주세요.`); return; }
        say('');
        setBusy(true);
        asked += 1;
        intro.hidden = true;
        const me = bubble('msg--me');
        me.textContent = q;
        me.style.scrollMarginTop = '76px';
        const wait = bubble('msg--ai msg--wait', '<i></i><i></i><i></i><span class="sr-only">자료를 찾는 중…</span>');
        let reply;
        if (realtime && client) {
          try {
            reply = await client.ask({ question: q, history, topic, consent: agree.checked });
            history.push({ role: 'user', content: q }, { role: 'assistant', content: reply.answer });
          } catch (error) {
            say(`${error.message || '실시간 연결을 이용할 수 없습니다.'} 아래는 공개 자료 안내입니다.`);
          }
        }
        try {
          const direct = ref ? byRef(ref) : null;
          const found = search(q);
          const guide = !direct && CONSULT.test(q) && (!found[0] || found[0].cover < 0.6);
          const top = direct || (found[0] && found[0].d);
          const others = found.map((r) => r.d).filter((d) => d !== top).slice(0, 2);
          wait.remove();
          const ans = bubble('msg--ai', reply ? liveHTML(reply) : guide ? guideHTML() : top ? answerHTML(top, others) : emptyHTML());
          /* 질문과 답이 함께 보이도록 */
          const r = ans.getBoundingClientRect();
          if (r.bottom > window.innerHeight - 24 || me.getBoundingClientRect().top < 64) me.scrollIntoView({ behavior: scrollMode, block: 'start' });
        } finally { wait.remove(); setBusy(false); }
      };

      /* 분야 탭: 제목 · 설명 · 바로 물어볼 질문 · 입력 안내가 바뀐다 */
      const setTopic = (key) => {
        if (busy || key === topic) return;
        const t = data.topics.find((x) => x.key === key);
        if (!t) return;
        rooms[topic] = { html: log.innerHTML, asked, history };
        topic = key;
        log.innerHTML = rooms[key].html;
        asked = rooms[key].asked;
        history = rooms[key].history;
        intro.hidden = asked > 0;
        input.value = '';
        counter.textContent = '0 / 1,000';
        say('');
        tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.topic === key)));
        ask.textContent = `${t.label}, 무엇이 궁금하신가요?`;
        desc.textContent = t.desc;
        presets.innerHTML = t.presets.map((p) => `<a class="preset" href="${base}${esc(p.href)}" data-ref="${esc(p.ref)}" data-q="${esc(p.q)}"><b>${esc(p.label)}</b><span>${esc(p.q)}</span>${ico('arrow')}</a>`).join('');
        input.placeholder = `${t.label}에 관해 편하게 물어보세요. 개인정보는 제외해 주세요.`;
      };
      tabs.forEach((b) => b.addEventListener('click', () => setTopic(b.dataset.topic)));

      presets.addEventListener('click', (e) => {
        const a = e.target.closest('.preset');
        if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        send(a.dataset.q, a.dataset.ref);
      });

      const grow = () => {
        input.style.height = 'auto';
        input.style.height = `${Math.min(input.scrollHeight, 220)}px`;
        counter.textContent = `${input.value.length.toLocaleString('ko-KR')} / 1,000`;
      };
      input.addEventListener('input', () => { grow(); say(''); });
      input.addEventListener('keydown', (e) => {   // Enter = 보내기, Shift+Enter = 줄바꿈 (한글 조합 중에는 보내지 않는다)
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        if (aiForm.requestSubmit) aiForm.requestSubmit();
        else aiForm.dispatchEvent(new Event('submit', { cancelable: true }));
      });
      agree.addEventListener('change', () => say(''));
      aiForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) { say('질문을 입력해 주세요.'); input.focus(); return; }
        if (/\d{6}[-\s]?[1-4]\d{6}/.test(q) || /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(q)) {
          say('주민등록번호·연락처 같은 개인정보는 빼고 물어봐 주세요.');
          input.focus();
          return;
        }
        const before = asked;
        send(q);
        if (asked > before) { input.value = ''; grow(); }
      });
      $('#aiNew').addEventListener('click', () => {
        if (busy) return;
        log.innerHTML = '';
        asked = 0;
        history = [];
        rooms[topic] = { html: '', asked: 0, history: [] };
        intro.hidden = false;
        input.value = '';
        grow();
        say('');
      });
    }
  }

  /* 공개 문답 검색: 미리 작성한 문답에서 핵심 단어를 찾는다 (검색어는 어디에도 보내지 않는다) */
  const qGrid = $('#qGrid');
  if (qGrid) {
    const cards = $$('.qcard', qGrid).map((el) => ({ el, cat: el.dataset.cat, text: (el.dataset.text || '').toLowerCase().replace(/\s+/g, '') }));
    const qInput = $('#qInput');
    const qCount = $('#qCount');
    const qEmpty = $('#qEmpty');
    const qFilters = $$('#qFilter button');
    let qCat = 'all';
    const paint = () => {
      const raw = qInput.value.trim();
      const terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      cards.forEach((c) => {
        const ok = (qCat === 'all' || c.cat === qCat) && terms.every((t) => c.text.includes(t));
        c.el.hidden = !ok;
        if (ok) n += 1;
      });
      qCount.textContent = `문답 ${n}개`;
      qEmpty.hidden = n > 0;
      if (!n) qEmpty.textContent = raw ? `‘${raw}’에 맞는 문답을 찾지 못했습니다. 다른 단어로 찾아보시거나, 위의 AI 진원 안내에 질문을 남겨 보세요.` : '이 분야의 문답을 준비하고 있습니다.';
    };
    $('#qSearch').addEventListener('submit', (e) => { e.preventDefault(); paint(); });
    qInput.addEventListener('input', paint);
    $$('#qSearch [data-word]').forEach((b) => b.addEventListener('click', () => { qInput.value = b.dataset.word; paint(); }));
    qFilters.forEach((b) => b.addEventListener('click', () => {
      qCat = b.dataset.cat;
      qFilters.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      paint();
    }));
  }

  observeReveals();
  if (countIO) $$('[data-count]').forEach((el) => countIO.observe(el));
  update();
})();
