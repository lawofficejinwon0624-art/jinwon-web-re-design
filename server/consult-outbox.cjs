'use strict';
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { redisCommand } = require('./consult-limit.cjs');
const { derive, encrypt, decrypt } = require('./consult-crypto.cjs');
const { sender, notification } = require('./consult-telegram.cjs');

const PREFIX='jw:{receipts}:outbox:';
// Persist the receipt and its notification in the same Redis operation.
// A newer correction supersedes any unsent version without clearing an active lease.
const COMMIT = `
local current = redis.call('GET',KEYS[1])
if current == ARGV[1] then return 'ok' end
if ARGV[2] == '' then
  if current then return 'stale' end
elseif current ~= ARGV[2] then return 'stale' end
redis.call('SET',KEYS[2],ARGV[3],'PXAT',ARGV[4])
redis.call('ZADD',KEYS[3],ARGV[5],ARGV[6])
redis.call('SET',KEYS[1],ARGV[1],'PXAT',ARGV[4])
return 'ok'
`;

const CLAIM = `
local score=redis.call('ZSCORE',KEYS[1],ARGV[1])
if not score or tonumber(score)>tonumber(ARGV[2]) then return {} end
local job=redis.call('GET',KEYS[2])
if not job then
  redis.call('ZREM',KEYS[1],ARGV[1])
  return {}
end
if not redis.call('SET',KEYS[3],ARGV[3],'NX','PX',60000) then return {} end
redis.call('ZADD',KEYS[1],tonumber(ARGV[2])+60000,ARGV[1])
return {job,redis.call('GET',KEYS[4]) or ''}
`;

// A late response from an older attempt must never remove a pending correction.
const FINISH = `
if redis.call('GET',KEYS[3]) ~= ARGV[2] then return 'lost' end
if ARGV[4] ~= '' then
  redis.call('SET',KEYS[4],ARGV[4],'NX','PXAT',ARGV[5])
end
if redis.call('GET',KEYS[2]) == ARGV[3] then
  if ARGV[4] ~= '' then
    redis.call('DEL',KEYS[2])
    redis.call('ZREM',KEYS[1],ARGV[1])
  else
    redis.call('SET',KEYS[2],ARGV[6],'PXAT',ARGV[5])
    redis.call('ZADD',KEYS[1],ARGV[7],ARGV[1])
  end
end
redis.call('DEL',KEYS[3])
return 'ok'
`;

function outbox(env, {run=redisCommand(env),now=Date.now,send=sender(env),prefix=PREFIX}={}) {
  const due=prefix+'due';
  const keys=id=>[due,prefix+'job:'+id,prefix+'lease:'+id,prefix+'reply:'+id];
  const secret=env.CONSULT_TELEGRAM_BOT_TOKEN?.trim();
  const jobKey=id=>derive(secret,'notification',id);
  const execute=(script,k,args)=>run(['EVAL',script,String(k.length),...k,...args.map(String)]);
  async function twice(operation) {
    try { return await operation(); } catch { return operation(); }
  }
  async function commit(key,value,previous,row) {
    const blob=encrypt(jobKey(row.id),{...row,attempt:0});
    return twice(()=>execute(COMMIT,[key,keys(row.id)[1],due],[value,previous||'',blob,row.until,now(),row.id]));
  }
  async function pending(rows) {
    if(!rows.length) return;
    const result=await run(['EVAL',`
      local result={}
      for _,key in ipairs(KEYS) do table.insert(result,redis.call('EXISTS',key)) end
      return result`,String(rows.length),...rows.map(r=>keys(r.id)[1])]);
    rows.forEach((row,i)=>{row.pending=Boolean(result[i]);});
  }
  async function deliver(id) {
    const nonce=randomUUID(), k=keys(id);
    const claim=await execute(CLAIM,k,[id,now(),nonce]);
    if (!claim?.length) return 'skipped';
    const [value,reply]=claim;
    const key=jobKey(id), job=decrypt(key,value);
    if (!job || job.id!==id) throw Error('notification data unavailable');
    job.until=Math.min(job.until,job.time+3*86400000);
    if (job.until<=now()) return 'skipped';
    const original=Number(reply)||job.messageId;
    const result=await send(notification(job,original,job.attempt>0),original);
    const sent=result.messageId;
    const waits=[15000,60000,120000,300000,900000,3600000];
    const backoff=waits[Math.min(job.attempt,waits.length-1)];
    const delay=Math.max(backoff,result.retryAfter||0,result.error==='destination'||[400,401,403].includes(result.status)?3600000:0);
    const next=sent?'':encrypt(key,{...job,attempt:job.attempt+1});
    const args=[id,nonce,value,sent||'',job.until,next,Math.min(job.until,now()+delay)];
    if(await twice(()=>execute(FINISH,k,args))!=='ok') throw Error('notification lease expired');
    if(!sent) {
      if(prefix===PREFIX) console.warn('consult_notification_deferred',result.error,result.status||0,job.attempt+1);
      return 'pending';
    }
    return 'sent';
  }
  // Continue after the HTTP response within the bounded Vercel invocation.
  // Redis, rather than a timer alone, controls the next eligible delivery time.
  async function resume(id, pause=sleep) {
    const deadline=now()+250000;
    for(let i=0;i<5 && now()<deadline;i++) {
      try {
        const score=await twice(()=>run(['ZSCORE',due,id]));
        if(score==null || !Number.isFinite(Number(score)) || Number(score)>deadline) return;
        const delay=Math.max(0,Number(score)-now());
        if(delay) await pause(delay+100);
        const result=await deliver(id);
        if(result==='sent' || result==='skipped') return;
      } catch {
        if(now()+5000>deadline) return;
        await pause(5000);
      }
    }
  }
  async function flush() {
    const ids=await run(['ZRANGEBYSCORE',due,'-inf',String(now()),'LIMIT','0','10']);
    const started=Date.now();
    let count=0;
    for(const id of ids) {
      if(Date.now()-started>35000) break;
      try {
        const result=await deliver(id);
        if(result==='sent') count++;
        if(result==='pending') break;
      } catch { console.warn('consult_notification_retry_pending'); }
    }
    return count;
  }
  return {commit,deliver,pending,flush,resume};
}

async function checkOutbox(env,run=redisCommand(env)) {
  const id=randomUUID(),prefix=PREFIX+'probe:'+id+':';
  let attempts=0,time=Date.now();
  const queue=outbox(env,{run,prefix,now:()=>time,send:async()=>++attempts===1?{error:'probe'}:{messageId:1}});
  const row={id,phone:'01000000000',content:'probe',time,until:time+120000};
  if(await queue.commit(prefix+'sample','1',null,row)!=='ok') throw Error('outbox save');
  if(await queue.deliver(id)!=='pending') throw Error('outbox defer');
  time+=16000;
  if(await queue.flush()!==1 || await queue.flush()!==0) throw Error('outbox retry');
  await queue.pending([row]);
  if (row.pending || attempts!==2) throw Error('outbox cleanup');
}
module.exports={outbox,checkOutbox};
