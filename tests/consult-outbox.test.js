'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRetry}=require('../api/consult-retry.js');
const {createHandler}=require('../api/consult.js');
const {notification,sender}=require('../server/consult-telegram.cjs');
const {outbox}=require('../server/consult-outbox.cjs');
const env={CONSULT_TELEGRAM_BOT_TOKEN:'123:test',CONSULT_TELEGRAM_CHAT_ID:'-777',CRON_SECRET:'cron-synthetic-secret'};
const body={phone:'01000001111',content:'가상 접수 확인',consent:true,receipt:true};

function setup(defer) {
  const jobs=new Map(), rows=new Map(), events=[];
  const queue={
    async commit(key,value,previous,row) {
      if(previous && rows.get(key)!==previous) return 'stale';
      rows.set(key,value);
      jobs.set(row.id,row);
      events.push('save');
      return 'ok';
    },
    async pending(items){ for(const item of items) item.pending=jobs.has(item.id); },
    async deliver(id){assert(jobs.has(id));events.push('send');return 'pending';},
  };
  const receiptStorage={read:async keys=>new Map(keys.map((k,i)=>[i,rows.get(k)]).filter(([,v])=>v))};
  const handler=createHandler({env,receiptStorage,deliveryQueue:queue,defer});
  async function post(body,cookie) {
    const req={method:'POST',body,socket:{remoteAddress:'127.0.0.1'},
      headers:{host:'test.invalid',origin:'https://test.invalid','content-type':'application/json',cookie}};
    const res={setHeader(k,v){if(k==='Set-Cookie')this.cookie=v.split(';')[0];},end(value){this.data=JSON.parse(value);}};
    await handler(req,res);
    return {...res.data,status:res.statusCode,cookie:res.cookie};
  }
  return {post,jobs,events,queue};
}

test('durable receipt precedes send, failure is visible and a replay cannot mint credentials',async()=>{
  const {post,jobs,events}=setup();
  const a=await post(body);
  assert.equal(a.status,200);
  assert(a.item.pending && a.item.code && a.cookie);
  assert.deepEqual(events,['save','send']);
  const duplicate=await post(body);
  assert.equal(duplicate.repeated,true);
  assert.equal(duplicate.item,undefined);
  assert.equal((await post({action:'history'},a.cookie)).items[0].pending,true);
  assert.equal(events.length,2);
  jobs.clear();
  assert.equal((await post({action:'lookup',code:a.item.code})).item.pending,false);
});

test('Instagram ad header precedes the existing notification and survives retry and correction',async()=>{
  const {post,jobs}=setup();
  const a=await post({...body,instagramAd:true});
  assert.equal(a.status,200);
  assert.equal('instagramAd' in a.item,false);
  const {id,code,revision}=a.item;
  const job=jobs.get(id);
  for (const retry of [false,true]) {
    const plain=notification({...job,instagramAd:undefined},null,retry);
    assert.match(plain,/^\[진원 상담 /);
    assert.equal(notification(job,null,retry),'인스타 유입\n'+plain);
  }
  const corrected=await post({action:'correct',phone:'01000002222',consent:true,id,code,revision});
  assert.equal(corrected.status,200);
  assert.match(notification(jobs.get(id),123,false),/^인스타 유입\n\[진원 상담 /);
  const other=await post({...body,content:'일반 문의'});
  assert.match(notification(jobs.get(other.item.id),null,false),/^\[진원 상담 /);
});

test('save failure cannot be reported as accepted or trigger delivery',async()=>{
  const {queue,post,events}=setup();
  queue.commit=async()=>{throw Error('offline');};
  const result=await post(body);
  assert.equal(result.status,503);
  assert.equal(result.cookie,undefined);
  assert.deepEqual(events,[]);
});

test('worker outage after saving does not lose the code, changed number, or day count',async()=>{
  const {post,jobs,queue}=setup();
  queue.deliver=async()=>{throw Error('worker offline');};
  const a=await post(body);
  assert(a.item.pending);
  const {id,code,revision}=a.item;
  const payload={action:'correct',phone:'01000002222',consent:true,id,code,revision};
  const changed=await post(payload);
  assert.equal(changed.item.phone,payload.phone);
  assert(changed.item.pending);
  assert.equal(jobs.size,1);
  assert.equal(jobs.get(id).phone,payload.phone);
  assert.equal((await post(payload)).status,409);
  assert.equal((await post({...body,content:'두 번째 접수'})).usage,undefined);
  assert.equal((await post({...body,content:'세 번째 접수'})).usage.count,3);
});

test('outbox writes contain ciphertext and opaque ids only, including idempotent storage retry',async()=>{
  const commands=[];
  const queue=outbox(env,{run:async command=>{
    commands.push(command);
    if(commands.length===1) throw Error('timeout');
    return 'ok';
  }});
  const row={...body,id:'abcd-1234',time:Date.now(),until:Date.now()+60000};
  assert.equal(await queue.commit('hash','encrypted',null,row),'ok');
  assert.deepEqual(commands[0],commands[1]);
  for(const secret of [body.phone,body.content,env.CONSULT_TELEGRAM_BOT_TOKEN]) assert(!JSON.stringify(commands).includes(secret));
});

test('provider delay is respected and an invalid success response is never confirmation',async()=>{
  const send=sender(env,async()=>({ok:false,status:429,json:async()=>({parameters:{retry_after:120}})}));
  assert.equal((await send('test')).retryAfter,120000);
  const wrong=sender(env,async()=>({ok:true,json:async()=>({ok:true,result:{chat:{id:-999},message_id:42}})}));
  assert.equal((await wrong('test')).error,'destination');
});

test('an edit before initial delivery includes the original consultation and the latest contact',()=>{
  const job={...body,id:'12345678-1111',time:0,changedAt:1,revision:1,previousPhone:'01000002222'};
  const full=notification(job,null,true);
  assert.match(full,/새 연락처: 010-0000-1111/);
  assert.match(full,/이전 연락처: 010-0000-2222/);
  assert.match(full,/가상 접수 확인/);
  assert.match(full,/재전송/);
  assert.match(full,/12345678/);
  assert(!notification(job,42,false).includes(body.content));
});

test('a pending receipt schedules work without blocking the response and also drains earlier jobs',async()=>{
  const tasks=[];
  const {queue,post}=setup(p=>tasks.push(p));
  let id,drains=0,release;
  queue.resume=async key=>{id=key;await new Promise(resolve=>{release=resolve;});};
  queue.flush=async()=>{drains++;};
  const result=await post(body);
  assert.equal(result.status,200);
  assert.equal(id,result.item.id);
  assert.equal(drains,1);
  assert.equal(tasks.length,2);
  release();
  await Promise.all(tasks);
});

test('automatic delivery respects the due time and stops when another worker has the job',async()=>{
  let time=0,calls=0;
  const queue=outbox(env,{now:()=>time,run:async args=>{
    if(args[0]==='ZSCORE')return '15000';
    if(args[0]==='EVAL') {
      assert(time>=15000);
      calls++;
      return [];
    }
    throw Error('unexpected');
  }});
  await queue.resume('private-test',async ms=>{time+=ms;});
  assert.equal(calls,1);
  assert.equal(time,15100);
});

test('only authenticated GET can process pending jobs, with no public data',async()=>{
  let runs=0;
  const queue={flush:async()=>{runs++;}};
  async function call(method,authorization,settings=env) {
    const res={setHeader(){},end(value){assert.equal(value,undefined);}};
    await createRetry({queue,env:settings})({method,headers:{authorization}},res);
    return res.statusCode;
  }
  const auth='Bearer '+env.CRON_SECRET;
  assert.equal(await call('POST',auth),401);
  assert.equal(await call('GET','Bearer ',{}),401);
  assert.equal(await call('GET',undefined),401);
  assert.equal(await call('GET',auth.slice(0,-1)+'X'),401);
  assert.equal(runs,0);
  assert.equal(await call('GET',auth),204);
  assert.equal(runs,1);
});

test('old receipt expiration is shortened without reading its contents',async()=>{
  const {shortenLegacy}=require('../server/consult-retention.cjs');
  const commands=[];
  await shortenLegacy({},async cmd=>{
    commands.push(cmd);
    if(cmd[0]==='SCAN')return ['0',[cmd[3].slice(0,-1)+'example']];
    if(cmd[0]==='EVAL')return 1;
    if(cmd[0]==='SET')return 'OK';
    return null;
  },Date.UTC(2026,11,23));
  const updates=commands.filter(cmd=>cmd[0]==='EVAL');
  assert.equal(updates.length,3);
  for(const cmd of updates) {
    assert.deepEqual(cmd.slice(-3),['259200000','604800000','345600000']);
    assert(!cmd[1].includes("'GET'"));
    assert(cmd[1].includes('PTTL') && cmd[1].includes('PEXPIRE'));
  }
});
