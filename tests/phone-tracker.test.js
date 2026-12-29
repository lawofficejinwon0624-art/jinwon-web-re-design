'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const code = fs.readFileSync(require.resolve('../js/phone-tracker.js'), 'utf8');

function browser({ hostname = 'www.jinwonlaw.co.kr', search = '', store = new Map(), beacon = true, brokenStorage = false } = {}) {
  const requests = [], handlers = [];
  const context = {
    window: {}, location: { hostname, pathname: '/columns/test-column', search },
    document: { referrer: 'https://search.naver.com/search.naver?query=private-search-term', addEventListener: (type, fn, options) => handlers.push({ type, fn, options }) },
    sessionStorage: {
      getItem: key => { if (brokenStorage) throw Error('blocked'); return store.get(key); },
      setItem: (key, value) => { if (brokenStorage) throw Error('blocked'); store.set(key, value); }
    },
    navigator: { sendBeacon: (url, body) => { if (beacon === 'throw') throw Error('offline'); if (beacon) requests.push({ url, body, beacon: true }); return beacon; } },
    fetch: (url, options) => { requests.push({ url, ...options }); return Promise.reject(Error('offline')); },
    crypto, URL, URLSearchParams, Blob, Date
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  function click(href = 'tel:15514308', area = '#consult', extra = {}) {
    const anchor = { getAttribute: key => key === 'href' ? href : null, closest: selector => selector === area ? anchor : null };
    const event = { target: { nodeType: 1, closest: selector => selector === 'a[href]' ? anchor : null }, defaultPrevented: false, ...extra };
    for (const listener of handlers) listener.fn(event);
    return event;
  }
  const payload = async (index = 0) => JSON.parse(typeof requests[index].body === 'string' ? requests[index].body : await requests[index].body.text());
  return { context, requests, handlers, store, click, payload };
}

test('the Instagram ad label follows the same visit, but not other traffic or an expired session', () => {
  const search='?utm_source=instagram&utm_medium=paid_social&utm_campaign=jw_consult_01&utm_content=ig_01';
  const {store,context,requests}=browser({ search });
  assert.equal(context.window.jinwonInstagramAd, true);
  assert.equal(requests.length, 0);
  assert.equal(browser({store}).context.window.jinwonInstagramAd, true);
  assert.equal(browser({search,brokenStorage:true}).context.window.jinwonInstagramAd, true);
  assert.equal(browser({store,search:'?utm_source=naver&utm_medium=blog'}).context.window.jinwonInstagramAd, false);
  assert.equal(browser({store}).context.window.jinwonInstagramAd, false);
  assert.equal(browser({search:'?utm_source=instagram&utm_medium=organic'}).context.window.jinwonInstagramAd, false);
  assert.equal(browser().context.window.jinwonInstagramAd, false);
  const old=browser({search}).store;
  const key='jinwon.hq.session', saved=JSON.parse(old.get(key));
  old.set(key,JSON.stringify({...saved,last:Date.now()-1800001}));
  assert.equal(browser({store:old}).context.window.jinwonInstagramAd, false);
});

test('both telephone formats track nested clicks once and leave native phone navigation untouched', async () => {
  const app = browser();
  for (const href of ['tel:15514308', 'tel:1551-4308']) {
    const event = app.click(href);
    assert.equal(event.defaultPrevented, false);
  }
  assert.equal(app.requests.length, 2);
  assert.equal(app.handlers[0].options.passive, true);
  const payload = await app.payload();
  assert.equal(payload.buttonPosition, 'consult');
  assert.equal(payload.referrerHost, 'search.naver.com');
  assert.equal(payload.pagePath, '/columns/test-column');
  assert.equal(app.requests[0].url, 'https://jinwon-marketing-hq.vercel.app/api/collect');
  assert.ok(!JSON.stringify(payload).includes('private-search-term'));
  assert.equal(payload.sessionId, (await app.payload(1)).sessionId);
  assert.notEqual(payload.id, (await app.payload(1)).id);
  vm.runInContext(code, app.context);
  assert.equal(app.handlers.length, 1);
});

test('preview pages, other numbers, ordinary links and cancelled clicks never create HQ events', () => {
  const preview = browser({ hostname: 'jinwon-web-re-design.vercel.app' });
  preview.click();
  assert.equal(preview.handlers.length, 0);
  const app = browser();
  for (const href of ['tel:01000000000', 'tel:15514308;ext=1', '/consult', 'https://example.com/tel:15514308']) app.click(href);
  app.click('tel:15514308', '#consult', { defaultPrevented: true });
  assert.equal(app.requests.length, 0);
});

test('Naver blog attribution survives internal navigation; a new explicit campaign updates it', async () => {
  const app = browser({ search: '?utm_source=naver&utm_medium=blog&utm_campaign=jinwon_quality&jw_channel=BLOG_QUALITY' });
  app.click();
  const inside = browser({ store: app.store });
  inside.click();
  const first = await app.payload(), second = await inside.payload();
  assert.equal(second.sessionId, first.sessionId);
  assert.deepEqual(second.utm, first.utm);
  assert.equal(second.channelHint, 'BLOG_QUALITY');
  const campaign = browser({ store: app.store, search: '?utm_campaign=jinwon_mass&jw_channel=BLOG_MASS' });
  campaign.click();
  assert.equal((await campaign.payload()).channelHint, 'BLOG_MASS');
});

test('expired or malformed session is replaced and query fields respect the HQ contract', async () => {
  const store = new Map([['jinwon.hq.session', JSON.stringify({ id: crypto.randomUUID(), last: Date.now() - 1800001, utm: { utm_source: 'old' } })]]);
  const app = browser({ store, search: '?utm_source=' + 'n'.repeat(120) + '&utm_medium=' + 'b'.repeat(120) + '&utm_campaign=' + 'c'.repeat(150) + '&jw_channel=unrecognized' });
  app.click();
  const payload = await app.payload();
  assert.equal(payload.utm.utm_source.length, 80);
  assert.equal(payload.utm.utm_medium.length, 80);
  assert.equal(payload.utm.utm_campaign.length, 120);
  assert.equal(payload.channelHint, null);
  const malformed = browser({ store: new Map([['jinwon.hq.session', '{broken']]) });
  malformed.click();
  assert.match((await malformed.payload()).sessionId, /^[a-f0-9-]{36}$/);
});

test('all five links currently offered by HQ retain their explicit Naver channel', async () => {
  for (const [channel, campaign, medium] of [
    ['BLOG_QUALITY', 'jinwon_quality', 'blog'], ['BLOG_MASS', 'jinwon_mass', 'blog'],
    ['BLOG_POWER', 'jinwon_power', 'blog'], ['NAVER_POWERLINK', 'jinwon_powerlink', 'cpc'],
    ['NAVER_CAFE', 'jinwon_cafe', 'cafe']
  ]) {
    const app = browser({ search: '?utm_source=naver&utm_medium=' + medium + '&utm_campaign=' + campaign + '&jw_channel=' + channel });
    app.click();
    const nextPage = browser({ store: app.store });
    nextPage.click();
    const payload = await nextPage.payload();
    assert.equal(payload.channelHint, channel);
    assert.equal(payload.utm.utm_campaign, campaign);
    assert.equal(payload.utm.utm_medium, medium);
  }
});

test('collector and storage failures cannot block dialing; fallback fetch omits credentials', async () => {
  for (const beacon of [false, 'throw']) {
    const app = browser({ beacon, brokenStorage: true });
    assert.doesNotThrow(() => app.click());
    assert.equal(app.requests.length, 1);
    assert.equal(app.requests[0].keepalive, true);
    assert.equal(app.requests[0].credentials, 'omit');
    assert.equal(app.requests[0].mode, 'cors');
    assert.equal((await app.payload()).buttonPosition, 'consult');
  }
});
