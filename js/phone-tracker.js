(function () {
  'use strict';
  // Use the existing HQ collector; previews and local development never send events.
  if (!['www.jinwonlaw.co.kr', 'jinwonlaw.co.kr'].includes(location.hostname) || window.__jinwonPhoneTracker) return;
  window.__jinwonPhoneTracker = '2.0.1';
  var endpoint = 'https://jinwon-marketing-hq.vercel.app/api/collect';
  var storageKey = 'jinwon.hq.session';
  var sessionDuration = 30 * 60 * 1000;
  var channels = ['BLOG_QUALITY', 'BLOG_MASS', 'BLOG_POWER', 'NAVER_POWERLINK', 'NAVER_CAFE', 'JINWON_WEB', 'TETHERBEAR_WEB'];
  var state;

  function bounded(value, limit) {
    return typeof value === 'string' ? value.replace(/[<>\r\n]/g, '').slice(0, limit) : '';
  }
  function cleanUtm(utm) {
    var result = {};
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (key) {
      var value = bounded(utm && utm[key], key === 'utm_campaign' ? 120 : 80);
      if (value) result[key] = value;
    });
    return result;
  }
  function channel(value) { return channels.includes(value) ? value : null; }
  function source() {
    var q = new URLSearchParams(location.search), referrerHost = '';
    try { referrerHost = new URL(document.referrer).hostname; } catch (_) {}
    return {
      utm: cleanUtm(Object.fromEntries(q)),
      channelHint: channel(q.get('jw_channel')),
      // No search terms, full referring URL, contact details or conversation content.
      referrerHost: bounded(referrerHost, 100)
    };
  }
  function session() {
    var now = Date.now(), incoming = source(), saved = state;
    try { if (!saved) saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch (_) {}
    if (!saved || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(saved.id) ||
        !Number.isFinite(saved.last) || saved.last > now || now - saved.last > sessionDuration) {
      saved = Object.assign({ id: crypto.randomUUID() }, incoming);
    } else if (incoming.channelHint || Object.keys(incoming.utm).length) {
      Object.assign(saved, incoming);
    }
    saved.utm = cleanUtm(saved.utm);
    saved.channelHint = channel(saved.channelHint);
    saved.referrerHost = bounded(saved.referrerHost, 100);
    saved.last = now;
    state = saved;
    try { sessionStorage.setItem(storageKey, JSON.stringify(saved)); } catch (_) {}
    return saved;
  }
  function position(anchor) {
    var explicit = anchor.getAttribute('data-phone-position');
    if (explicit) return bounded(explicit, 80);
    if (anchor.closest('header')) return 'header';
    if (anchor.closest('footer')) return 'footer';
    if (anchor.closest('#menu')) return 'menu';
    if (anchor.closest('#consult')) return 'consult';
    if (anchor.closest('.hero')) return 'hero';
    if (anchor.closest('#dock,[class*="fixed"],[class*="floating"],[class*="sticky"]')) return 'floating';
    if (anchor.closest('nav')) return 'navigation';
    return 'content';
  }
  function deliver(payload) {
    var body = JSON.stringify(payload), queued = false;
    try { if (navigator.sendBeacon) queued = navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' })); } catch (_) {}
    if (!queued) {
      try { fetch(endpoint, { method: 'POST', body: body, keepalive: true, credentials: 'omit', mode: 'cors', headers: { 'Content-Type': 'text/plain;charset=UTF-8' } }).catch(function () {}); } catch (_) {}
    }
  }
  // Share only the ad flag with the consultation form, never the URL or visitor ID.
  try {
    var entry = session().utm;
    window.jinwonInstagramAd = entry.utm_source === 'instagram' && entry.utm_medium === 'paid_social';
  } catch (_) {}
  document.addEventListener('click', function (event) {
    try {
      var target = event.target && (event.target.nodeType === 1 ? event.target : event.target.parentElement);
      var anchor = target && target.closest('a[href]');
      if (!anchor || event.defaultPrevented) return;
      var href = anchor.getAttribute('href') || '';
      // Both old blog links and the redesign's punctuation-free phone number work.
      if (!/^tel:/i.test(href) || href.slice(4).replace(/[\s()-]/g, '') !== '15514308') return;
      var s = session();
      deliver({ id: crypto.randomUUID(), occurredAt: new Date().toISOString(), sessionId: s.id,
        pageHost: location.hostname, pagePath: bounded(location.pathname, 240), referrerHost: s.referrerHost,
        channelHint: s.channelHint, utm: s.utm, buttonPosition: position(anchor) });
      // Native phone navigation is never prevented or delayed, including collector failures.
    } catch (_) {}
  }, { capture: true, passive: true });
})();
