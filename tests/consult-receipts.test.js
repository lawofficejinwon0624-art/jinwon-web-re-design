'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHandler} = require('../api/consult.js');
const {memoryStore} = require('../server/consult-limit.cjs');
const env = {CONSULT_TELEGRAM_BOT_TOKEN:'123:mock',CONSULT_TELEGRAM_CHAT_ID:'-123'};
const submit = {consent:true,phone:'01000001111',content:'가상 상담 내역',receipt:true};
const history = {action:'history'};
const lookup = code => ({action:'lookup',code});
const correct = ({id,code,revision},phone='01000002222') => ({action:'correct',id,code,revision,phone,consent:true});

function setup() {
  const rows = new Map(), locks = new Map(), sends = [];
  let time = Date.now();
  const now = () => time;
  const storage = {
    async save(key,value) { rows.set(key,value); },
    async read(keys) { return new Map(keys.map((k,i)=>[i,rows.get(k)]).filter(([,v])=>v)); },
    async lock(key,value,nonce) {
      if (rows.get(key)!==value) return 'stale';
      if (locks.has(key)) return 'busy';
      locks.set(key,nonce);
      return 'ok';
    },
    async update(key,value,nonce,next) {
      if (rows.get(key)===next) return 'ok';
      if (rows.get(key)!==value || locks.get(key)!==nonce) return 'stale';
      rows.set(key,next);
      locks.delete(key);
      return 'ok';
    },
  };
  const handler = createHandler({env,now,store:memoryStore(now),receiptStorage:storage,
    fetchImpl: async (_,opts) => {
      sends.push(JSON.parse(opts.body));
      return {ok:!storage.reject,json:async()=>({ok:true,result:{message_id:sends.length,chat:{id:-123}}})};
    }});
  async function request(body,cookie='',ip='127.0.0.1') {
    const req={method:'POST',body,headers:{host:'test.invalid',origin:'https://test.invalid','content-type':'application/json',cookie},socket:{remoteAddress:ip}};
    const headers={};
    const res={setHeader(name,value){headers[name]=value;},end(s){this.body=JSON.parse(s);}};
    await handler(req,res);
    assert.equal(headers['Cache-Control'],'no-store');
    return {...res.body,status:res.statusCode,cookie:headers['Set-Cookie']?.split(';')[0],headers};
  }
  return {request,storage,rows,sends,advance(ms){time+=ms;}};
}

test('one code per delivery, encrypted storage, repeat and same-IP isolation',async()=>{
  const {request,sends,rows}=setup();
  const [a,b]=await Promise.all([request(submit),request(submit)]);
  assert.equal(sends.length,1);
  assert.equal(b.repeated,true);
  assert.equal(b.item,undefined);
  assert.equal(b.cookie,undefined);
  assert.match(a.item.code,/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){4}$/);
  assert.match(a.headers['Set-Cookie'],/HttpOnly; SameSite=Strict; Secure; Max-Age=259200/);
  for (const secret of [submit.phone,submit.content,a.item.code.replaceAll('-','')]) {
    assert(!JSON.stringify([...rows]).includes(secret));
    assert(!a.cookie.includes(secret));
    assert(!sends[0].text.includes(a.item.code));
  }
  assert.equal(a.item.messageId,undefined);
  assert.deepEqual((await request(history)).items,[]);
  assert.deepEqual((await request(history,a.cookie+'x')).items,[]);
  assert.deepEqual((await request(history,a.cookie,'192.0.2.25')).items,[a.item]);
  assert.equal((await request(submit)).item,undefined);
  assert.deepEqual((await request(submit,a.cookie)).item,a.item);
  assert.equal(sends.length,1);
});

test('code retrieval, forgetting one browser and exact three-day expiry',async()=>{
  const {request,advance}=setup();
  const a=await request(submit);
  assert.equal((await request(lookup('invalid'))).status,404);
  assert.equal((await request(lookup('A'.repeat(20)))).status,404);
  const b=await request(lookup(a.item.code.toLowerCase().replaceAll('-',' ')));
  assert.deepEqual(b.item,a.item);
  assert.deepEqual((await request(history,b.cookie)).items,[a.item]);
  const cleared=await request({action:'forget'},b.cookie);
  assert.match(cleared.headers['Set-Cookie'],/Max-Age=0/);
  assert.deepEqual((await request(history,cleared.cookie)).items,[]);
  advance(3*86400000-1);
  const edit=await request(correct(a.item),a.cookie);
  assert.equal(edit.item.until,a.item.until);
  advance(1);
  assert.equal((await request(lookup(a.item.code))).status,404);
  assert.deepEqual((await request(history,a.cookie)).items,[]);
  assert.equal((await request(correct(edit.item,submit.phone))).status,404);
});

test('correction validates the number, code, consent and revision, replies once to the original message',async()=>{
  const {request,sends}=setup();
  const {item,cookie}=await request(submit);
  for(const invalid of [{consent:false},{phone:'0100'},{phone:item.phone},{id:'other'},{code:''},{revision:null}]) {
    assert.equal((await request({...correct(item),...invalid},cookie)).ok,false);
  }
  const results=await Promise.all([request(correct(item)),request(correct(item,'01000003333'))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const edited=results.find(r=>r.ok).item;
  assert.equal(edited.revision,1);
  assert.equal(edited.code,item.code);
  assert.equal(sends[1].reply_parameters.message_id,1);
  assert.match(sends[1].text,/010-0000-1111/);
  assert(sends[1].text.includes(edited.phone.slice(-4)));
  assert.deepEqual((await request(history,cookie)).items,[edited]);
  assert.equal((await request(correct(item,'01000004444'))).error,'stale');
  assert.equal(sends.length,2);
});

test('failed correction preserves the original and never retries delivery automatically',async()=>{
  const {request,storage,sends}=setup();
  const a=await request(submit);
  storage.reject=true;
  assert.equal((await request(correct(a.item))).error,'delivery_unconfirmed');
  assert.equal((await request(correct(a.item))).error,'busy');
  assert.deepEqual((await request(history,a.cookie)).items,[a.item]);
  assert.equal(sends.length,2);
});

test('storage failures never cause a duplicate send or a false saved receipt',async()=>{
  const {request,storage,sends}=setup();
  const a=await request(submit);
  const update=storage.update;
  storage.update=async(...args)=>{storage.update=update;await update(...args);throw Error('lost response');};
  const edit=await request(correct(a.item));
  assert.equal(edit.item.revision,1);
  storage.update=async()=>{throw Error('unavailable');};
  assert.equal((await request(correct(edit.item,submit.phone))).error,'sent_not_saved');
  assert.equal(sends.length,3);
  storage.save=async()=>{throw Error('unavailable');};
  const b=await request({...submit,content:'다른 문의'});
  assert.equal(b.ok,true);
  assert.equal(b.item,undefined);
  assert.equal(b.cookie,undefined);
  assert.equal(sends.length,4);
  storage.read=async()=>null;
  assert.equal((await request(lookup(a.item.code))).status,429);
});
