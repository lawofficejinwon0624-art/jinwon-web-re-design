(() => {
  'use strict';
  const form = document.getElementById('consultForm');
  if (!form) return;
  const field = selector => form.querySelector(selector);
  const phone = field('#phone'), content = field('#consultContent'), agree = field('#agree');
  const button = field('.callback__btn'), done = field('.callback__done');
  const tools = field('.callback__tools'), view = field('.callback__view'), again = field('.callback__again');
  const history = field('#consultHistory'), list = field('ol'), quota = field('.callback__quota');
  const say = text => { field('#consultMsg').textContent = text; };
  const key = 'jinwon.consult.v1';
  const lifetime = 30 * 60000;
  const clock = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  let items = [], usage, timer, busy = false, temporary = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '{}');
    if (Array.isArray(saved.items)) items = saved.items.filter(row =>
      Number.isFinite(row?.time) && row.time <= Date.now() && typeof row.content === 'string' &&
      typeof row.last === 'string' && /^\d{4}$/.test(row.last)).slice(0, 10);
    usage = saved.usage;
  } catch { temporary = true; }

  function persist() {
    try {
      if (items.length || usage) sessionStorage.setItem(key, JSON.stringify({ items, usage }));
      else sessionStorage.removeItem(key);
    } catch { temporary = true; }
  }
  function showHistory(open) {
    history.hidden = !open;
    view.setAttribute('aria-expanded', String(open));
    view.textContent = open ? '내역 닫기' : '방금 보낸 문의 확인';
    list.replaceChildren();
    if (!open) return;
    for (const item of items) {
      const li = document.createElement('li'), meta = document.createElement('div');
      const time = document.createElement('time'), number = document.createElement('span');
      const text = document.createElement('p');
      time.dateTime = new Date(item.time).toISOString();
      time.textContent = clock.format(item.time);
      number.textContent = '***-****-' + item.last;
      text.textContent = item.content;
      meta.append(time, number);
      li.append(meta, text);
      list.append(li);
    }
    list.scrollTop = 0;
    field('.callback__note').textContent = temporary
      ? '새로고침하면 이 화면의 내역은 사라집니다.'
      : '접수 후 30분 동안 이 탭에서만 확인할 수 있습니다.';
  }
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    items = items.filter(item => item.time + lifetime > now);
    if (!Number.isInteger(usage?.count) || usage.count < 3 || usage.count > 10 ||
        !Number.isFinite(usage.until) || usage.until <= now) usage = undefined;
    persist();
    const complete = form.classList.contains('is-done');
    const full = usage?.count === 10;
    quota.hidden = !usage;
    quota.textContent = !usage ? '' : full
      ? '오늘 문의 한도 10회를 모두 사용했습니다.\n한국시간 자정부터 다시 문의할 수 있습니다.'
      : '오늘 ' + usage.count + '회 접수 · 하루 10회 중 ' + (10 - usage.count) + '회 남았습니다.';
    view.hidden = !items.length;
    again.hidden = full;
    tools.hidden = !items.length && (!complete || full);
    button.disabled = busy || full;
    button.textContent = busy ? '접수 중…' : full ? '오늘 접수 마감' : '상담 신청';
    if (complete && (!items.length || full)) phone.value = '';
    if (!history.hidden && list.childElementCount !== items.length) showHistory(items.length > 0);
    const expiry = Math.min(usage?.until ?? Infinity, ...items.map(item => item.time + lifetime));
    if (Number.isFinite(expiry)) timer = setTimeout(refresh, expiry - now + 10);
  }
  view.addEventListener('click', () => {
    refresh();
    showHistory(history.hidden && items.length > 0);
  });
  again.addEventListener('click', () => {
    form.classList.remove('is-done');
    showHistory(false);
    content.value = '';
    agree.checked = false;
    say('');
    refresh();
    (phone.value ? content : phone).focus();
  });
  field('.callback__clear').addEventListener('click', () => {
    if (!confirm('이 탭의 문의 내역을 지울까요? 사무소에 접수된 문의는 취소되지 않습니다.')) return;
    items = [];
    phone.value = '';
    refresh();
    (form.classList.contains('is-done') ? done : phone).focus();
  });
  window.addEventListener('pagehide', () => {
    clearTimeout(timer);
    showHistory(false);
    if (form.classList.contains('is-done')) phone.value = '';
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || '{}');
        items = Array.isArray(saved.items) ? saved.items : [];
        usage = saved.usage;
      } catch { items = []; }
      refresh();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) showHistory(false);
    else refresh();
  });
  refresh();

  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    phone.value = d.length <= 3 ? d : d.length <= 7 ? d.slice(0, 3) + '-' + d.slice(3)
      : [d.slice(0, 3), d.slice(3, -4), d.slice(-4)].join('-');
    say('');
  });
  content.addEventListener('input', () => say(''));
  agree.addEventListener('change', () => say(''));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    refresh();
    if (button.disabled || form.classList.contains('is-done')) return;
    const digits = phone.value.replace(/\D/g, '');
    const message = content.value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (!/^(010\d{8}|01[16789]\d{7,8})$/.test(digits)) { say('휴대폰 번호를 정확히 입력해 주세요.'); phone.focus(); return; }
    if (!message || message.length > 1000) { say('상담 내용을 1,000자 이내로 간단히 입력해 주세요.'); content.focus(); return; }
    if (!agree.checked) { say('개인정보 수집·이용에 동의해 주세요.'); agree.focus(); return; }
    busy = phone.disabled = content.disabled = agree.disabled = true;
    field('.callback__clear').disabled = true;
    showHistory(false);
    say('');
    refresh();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/consult', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: digits, content: message, consent: true }),
        signal: controller.signal,
      });
      const receipt = await res.json();
      if (res.status === 429 && receipt.error === 'network_limit') {
        say('현재 네트워크의 하루 접수 한도에 도달했습니다. 전화 또는 카카오톡으로 문의해 주세요.');
        return;
      }
      if (res.status === 429 && receipt.error === 'daily_limit') {
        usage = receipt.usage;
        return;
      }
      if (res.status === 429) { say('요청이 많습니다. 잠시 후 다시 시도해 주세요.'); return; }
      if (!res.ok || receipt.ok !== true) throw new Error();
      usage = receipt.usage;
      field('.callback__done strong').textContent = receipt.repeated ? '이미 접수된 문의입니다' : '상담이 접수되었습니다';
      field('.callback__receipt').textContent = receipt.repeated
        ? '같은 번호로 2분 안에 보낸 동일한 문의는 한 번만 접수됩니다.'
        : '내용을 확인한 뒤 연락드리겠습니다.';
      if (!items.some(item => item.id === receipt.id)) {
        items.unshift({ id: receipt.id, last: digits.slice(-4), content: message, time: Date.now() });
        items = items.slice(0, 10);
      }
      content.value = '';
      agree.checked = false;
      field('.callback__privacy').open = false;
      form.classList.add('is-done');
      done.focus();
    } catch {
      say('접수를 확인하지 못했습니다. 1551-4308로 전화해 주세요.');
    } finally {
      clearTimeout(timeout);
      busy = phone.disabled = content.disabled = agree.disabled = false;
      field('.callback__clear').disabled = false;
      refresh();
    }
  });
})();
