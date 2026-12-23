'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pages = require('../server/generated/pages.json');
const { createSiteHandler } = require('../server/site.cjs');
const { XMLValidator } = require('fast-xml-parser');
const base = 'https://www.jinwonlaw.co.kr';
const handle = createSiteHandler({
  env:{SITE_URL:base,SITE_INDEXABLE:'true'},
  content:{manifest:async()=>[]}, pages
});
async function get(path,host='www.jinwonlaw.co.kr') {
  const headers={}; let body;
  const res={setHeader(k,v){headers[k.toLowerCase()]=v;},end(v){body=v;}};
  await handle({url:path,method:'GET',headers:{host}},res);
  return {code:res.statusCode,html:body,headers};
}
function graph(html) {
  return JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
}
const routes = Object.keys(pages).filter(p=>p.startsWith('/cases/'));
test('case directory is crawlable, accessible from all menus and distinct from columns',async()=>{
  const {code,html}=await get('/cases');
  assert.equal(code,200);
  assert.ok(graph(html).some(x=>x['@type']==='CollectionPage'));
  const list=graph(html).find(x=>x['@type']==='ItemList');
  assert.equal(routes.length,10);
  assert.deepEqual(list.itemListElement.map(e=>e.url),routes.map(p=>base+p));
  for(const p of ['/', '/practice', '/columns','/members/kwon-jinwon']) {
    assert.ok(pages[p].html.split('href="/cases"').length>=4,p);
  }
  for(const r of routes) assert.ok(html.includes('href="'+r+'"'));
  for(const r of routes) {
    const thumb = '/images/cases/judgments/thumbs/' + r.split('/').at(-1) + '.png';
    assert.ok(html.includes('src="' + thumb + '"'));
    const size = fs.statSync('public' + thumb).size;
    assert.ok(size > 3000 && size < fs.statSync('public' + thumb.replace('/thumbs/', '/')).size);
  }
  assert.equal((html.match(/data-tags="[^"]*fine/g)||[]).length,5);
  assert.equal((html.match(/data-tags="[^"]*stay/g)||[]).length,5);
  assert.equal((html.match(/data-tags="[^"]*appeal/g)||[]).length,3);
  assert.equal((html.match(/data-tags="[^"]*order/g)||[]).length,2);
  assert.equal((await get('/cases/unknown')).code,404);
  assert.equal((await get('/cases','preview.vercel.app')).headers['x-robots-tag'].split(',')[0],'noindex');
});
test('each anonymous case has one statement, its own metadata, sources and a sitemap entry',async()=>{
  const map=(await get('/sitemap.xml')).html;
  assert.equal(XMLValidator.validate(map),true);
  const titles=new Set(),descriptions=new Set();
  for (const path of ['/cases', ...routes]){
    const {code,html,headers}=await get(path);
    assert.equal(code,200,path);
    assert.ok(headers['x-robots-tag'].startsWith('index,'));
    assert.equal((html.match(/<h1\b/g)||[]).length,1);
    assert.ok(html.includes('rel="canonical" href="'+base+path+'"'));
    assert.ok(html.includes('property="og:url" content="'+base+path+'"'));
    const image=html.match(/property="og:image" content="([^"]+)"/)[1];
    const pixels=fs.readFileSync('public'+new URL(image).pathname);
    assert.deepEqual([pixels.readUInt32BE(16),pixels.readUInt32BE(20)],[1200,630]);
    assert.equal(map.split('<loc>'+base+path+'</loc><lastmod>').length,2);
    assert.doesNotMatch(html,/\d{4}(?:노|고단)\d+|지방법원|AppData|무조건 승소/);
    assert.doesNotMatch(html,/<img\b(?![^>]*\balt=)/);
    assert.ok(graph(html).some(x=>x['@type']==='BreadcrumbList'));
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
    if(path==='/cases') continue;
    const article=graph(html).find(x=>x['@type']==='Article');
    assert.equal(article.url,base+path);
    assert.equal(article.articleSection,'진원 실제 사례');
    const prose=html.split('<div class="jc-explain">')[1].split('<aside')[0];
    assert.equal((prose.match(/<h3>/g)||[]).length,2);
    assert.ok(prose.replace(/<[^>]*>/g,'').trim().length>680,path);
    assert.ok(article.citation.length>=2 && article.citation.every(c=>html.includes(c.url.replaceAll('&','&amp;'))));
    assert.ok(html.includes('판결문 익명화·편집본')&&html.includes('/members/kwon-jinwon')&&html.includes('id="consult"'));
    assert.equal((prose.match(/type="checkbox"/g)||[]).length,3);
    const source='/images/cases/judgments/'+path.split('/').at(-1)+'.png';
    assert.ok(html.includes('src="'+source+'"') && fs.existsSync('public'+source));
  }
  assert.equal(titles.size,11);assert.equal(descriptions.size,11);
});
test('specific orders retain different conversion rates, terms and additional obligations',()=>{
  const body=slug=>pages['/cases/'+slug].html.split('<!-- PAGE_CONTENT:START -->')[1].split('<!-- PAGE_CONTENT:END -->')[0];
  assert.match(body('appeal-fine-conversion'),/5만 원당 노역장 유치 1일/);
  assert.match(body('fatal-crash-fine-daily-rate'),/10만 원당 노역장 유치 1일/);
  assert.match(body('fatal-crash-fifteen-million-fine'),/벌금 1,500만 원/);
  assert.match(body('fatal-crash-community-service'),/사회봉사 80시간/);
  assert.match(body('fatal-crash-driving-course'),/사회봉사 80시간 · 준법운전강의 40시간/);
  assert.match(body('fatal-crash-driving-course'),/판결 확정일부터 3년/);
});
test('case discovery and judgment comparison stay usable without client scripts',async()=>{
  const {html}=await get('/cases');
  assert.ok(html.includes('법률사무소 진원이 맡은 교통사고 형사사건'));
  const cards=[...html.matchAll(/<a class="jc-item" data-tags="([^"]+)"[^>]*data-case="([^"]+)"/g)];
  assert.equal(cards.length,10);
  assert.deepEqual(cards.filter(m=>!m[1].split(' ').includes('fatal')).map(m=>m[2]),['appeal-fine-conversion']);
  const compare=html.split('id="compare"')[1].split('</section>')[0];
  assert.equal((compare.match(/<option /g)||[]).length,20);
  assert.ok(compare.includes('scope="row"') && compare.includes('5만 원') && compare.includes('10만 원'));
  for (const path of routes) {
    const page=(await get(path)).html;
    const article=graph(page).find(node=>node['@type']==='Article');
    assert.ok(article.dateModified>article.datePublished);
    assert.equal(article.mentions.url,base+'/members/kwon-jinwon');
    for (const id of ['judgment','issue','sheet','faq','sources']) assert.ok(page.includes('id="'+id+'"'),path);
    if(path.endsWith('appeal-fine-conversion')) assert.doesNotMatch(article.headline,/사망|치사/);
  }
});
