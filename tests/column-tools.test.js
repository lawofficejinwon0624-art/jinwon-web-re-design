'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const paths = require('node:path');
const { createSiteHandler } = require('../server/site.cjs');
const pages = require('../server/generated/pages.json');
const editions = require('../server/column-guides.json');
const verified = require('../server/column-reviews.json');
const tools = require('../server/column-tools.cjs');
const { XMLValidator } = require('fast-xml-parser');
const base = 'https://www.jinwonlaw.co.kr';
const env = { SITE_INDEXABLE: 'true', SITE_URL: base };
const sample = Object.entries(tools.materials).map(([slug, m]) => ({
  slug, category: m.category, publishedAt: verified[slug], modifiedAt: editions[slug].edition, title:'기존 원고', excerpt:'요약', body:'## 기존 본문\n\n본문입니다.', author:'법률사무소 진원'
}));
function render(input, down = false) {
  const items = input.map(tools.present);
  const content = {
    list: async (page,cat) => ({ page:page || 1, total:items.length, pageSize:12, items:items.filter(v=>!cat||v.category===cat) }),
    detail: async slug=>items.find(v=>v.slug===slug),
    manifest: async ()=>{ if(down)throw Error('unavailable'); return items.map(({slug, modifiedAt})=>({slug,modifiedAt})); },
    feed: async ()=>items
  };
  const handler = createSiteHandler({ env, content, pages });
  return async url=>{
    let body;
    const res = { setHeader(){},end(v){body=v;} };
    await handler({ url,method:'GET',headers:{host:'www.jinwonlaw.co.kr'} },res);
    assert.equal(res.statusCode,200,url);
    return body;
  };
}
const graph = html=>JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
test('confirmed original reviews keep separate roles, KST day and working profile links', async()=>{
  const read=render(sample);
  for(const entry of sample){
    const html=await read('/columns/'+entry.slug),g=graph(html),a=g.find(n=>n['@type']==='Article'), w=g.find(n=>n['@type']==='WebPage');
    assert.equal(a.datePublished,entry.publishedAt);
    assert.equal(w.lastReviewed, new Date(Date.parse(entry.publishedAt)+32400000).toISOString().slice(0,10));
    assert.ok(Date.parse(a.dateModified)>Date.parse(a.datePublished));
    assert.deepEqual(w.reviewedBy.map(p=>p.jobTitle),['대표변호사','손해사정사','손해사정사']);
    assert.deepEqual(w.reviewedBy.map(p=>p.name),['권진원','정주영','이영찬']);
    for (const person of w.reviewedBy) {
      const path = new URL(person.url).pathname;
      assert.equal(person.name,pages[path].meta.profile.name);
      assert.ok(html.includes('href="'+path+'"')&&html.includes('src="'+pages[path].meta.image+'"'));
    }
    assert.ok(html.includes('최초 발행본 검토')&&html.includes('datetime="'+w.lastReviewed+'"'));
  }
});
test('worksheets, sources and dates agree across pages, metadata, RSS and sitemap', async()=>{
  const read=render(sample), map=await read('/sitemap.xml'),rss=await read('/rss.xml');
  assert.equal(XMLValidator.validate(map),true);assert.equal(XMLValidator.validate(rss),true);
  assert.ok(!rss.includes('type=&quot;checkbox'));
  for(const row of sample){
    const m=tools.material(row),route='/columns/'+row.slug,html=await read(route), img=tools.imagePath(m);
    const a=graph(html).find(n=>n['@type']==='Article');
    assert.equal(a.headline,m.title);
    assert.ok(html.includes('<h1 class="art__title">'+m.title+'</h1>'));
    assert.equal((html.match(/id="worksheet"/g)||[]).length,1);
    assert.equal((html.match(/id="worksheet-item-/g)||[]).length,3);
    assert.ok(html.includes('id="section-1"')&&html.includes('가상 예시'));
    for(const [name,url] of [m.law,m.judgment]){
      assert.ok(html.includes(name)&&rss.includes(name));
      assert.ok(a.citation.some(c=>c.url===url));
      assert.equal(a.citation.filter(c=>c.url===url).length,1);
    }
    assert.ok(a.image.includes(base+img)&&rss.includes(base+img)&&map.includes(base+img));
    assert.ok(fs.existsSync(paths.join(__dirname,'../public',img)));
    assert.ok(map.includes(base+route+'</loc><lastmod>'+a.dateModified+'</lastmod>'));
    assert.ok(rss.includes('<atom:updated>'+a.dateModified+'</atom:updated>'));
    for(const path of ['/','/practice','/columns','/ai/'+row.category,'/members/kwon-jinwon']) {
      assert.ok((await read(path)).includes('href="'+route+'"'),path+' missing '+route);
    }
  }
  assert.equal(graph(await read('/practice')).find(v=>v['@type']==='ItemList').numberOfItems,6);
});
test('practice keeps older resources when multiple worksheets share a field', async () => {
  const recent = Array.from({ length: 3 }, (_, i) => ({
    ...sample[0], slug: 'unrelated-' + i, category: 'traffic', title: '다른 칼럼 ' + i
  }));
  const html = await render([...recent, ...sample])('/practice');
  for (const row of sample) {
    assert.equal(html.split('href="/columns/' + row.slug + '"').length - 1, 1, row.slug);
  }
});
test('worksheet-only answers never carry over to mismatched categories', () => {
  const guides = require('../server/column-guides.cjs');
  const entry = sample.find(row => row.slug === 'industrial-death-survivor-pension');
  assert.equal(guides.forEdition(entry).question, tools.material(entry).question);
  assert.equal(guides.forEdition({ ...entry, category: 'traffic' }), null);
  assert.equal(guides.effectiveDate({ ...entry, category: 'traffic' }), entry.modifiedAt);
});

test('edits drop the supplements and republication cannot inherit a signed original', async()=>{
  const row=sample[0],m=tools.material(row);
  const newVersion={...row,modifiedAt:'2026-12-24T03:15:00.000Z'};
  const edit=await render([newVersion])('/columns/'+row.slug);
  assert.ok(edit.includes('최초 발행본 검토')&&!edit.includes(m.question)&&!edit.includes(m.short));
  const republished=render([{...newVersion,publishedAt:newVersion.modifiedAt}]);
  const html=await republished('/columns/'+row.slug);
  assert.ok(!/reviewedBy|lastReviewed|최초 발행본 검토/.test(html));
  assert.ok(!html.includes('id="worksheet"'));
  const oldGuide=await render([])('/');
  assert.ok(!oldGuide.includes('class="column-tools"'));
  const profile=await render(sample,true)('/members/kwon-jinwon');
  assert.ok(profile.includes('권진원')&&!profile.includes('class="column-tools"'));
});
