'use strict';
const { derive, encrypt, decrypt } = require('./consult-crypto.cjs');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { redisCommand } = require('./consult-limit.cjs');

const LIFETIME = 3 * 86400000;
const MAX_RECEIPTS = 70;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  return Array.from(randomBytes(20), b => ALPHABET[b & 31]).join('');
}
function normalize(value) {
  if (typeof value !== 'string' || !/^[a-z0-9 -]{20,40}$/i.test(value)) return '';
  const code = value.replace(/[ -]/g,'').toUpperCase();
  return /^[A-HJ-NP-Z2-9]{20}$/.test(code) ? code : '';
}
const display = code => code.match(/.{4}/g).join('-');
const storageKey = code => 'jw:{receipts}:v1:' + createHash('sha256').update(code).digest('hex');
// Each code grants access to one inquiry. IP is only a rate-limit key.
// Even callers who know the original number and message cannot retrieve a code.
function accessCookie(req, res, secret, now) {
  const local = new URL(req.headers.origin).protocol === 'http:';
  const name = local ? 'jwLocalReceipts' : '__Secure-jwReceipts';
  const cookie = String(req.headers.cookie || '').split(/;\s*/).find(s => s.startsWith(name+'='));
  const key = derive(secret, 'browser');
  const saved = cookie ? decrypt(key, cookie.slice(name.length+1)) : null;
  const valid = Array.isArray(saved) ? saved.filter(x => x[1] > now && normalize(x[0])).slice(0,MAX_RECEIPTS) : [];
  function write(entries) {
    const value = entries.length ? encrypt(key, entries) : '';
    const remaining=Math.min(LIFETIME,Math.max(0,...entries.map(x=>x[1]-now)));
    res.setHeader('Set-Cookie', name + '=' + value + '; Path=/api/consult; HttpOnly; SameSite=Strict' +
      (local ? '' : '; Secure') + '; Max-Age=' + (Math.ceil(remaining/1000)));
  }
  return {
    codes: valid.map(x => x[0]),
    grant(code, until) { write([[code, until], ...valid.filter(x => x[0] !== code)].slice(0,MAX_RECEIPTS)); },
    clear() { write([]); },
  };
}

const READ = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE',KEYS[1],600) end
if n > tonumber(ARGV[1]) then return {'limited'} end
local result = {}
for i=2,#KEYS do
  local item = redis.call('GET',KEYS[i])
  if item then
    table.insert(result, tostring(i-1))
    table.insert(result, item)
  end
end
return result
`;
const LOCK = `
if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 'stale' end
if redis.call('SET', KEYS[2], ARGV[2], 'NX','PX',60000) then return 'ok' end
return 'busy'
`;
const UPDATE = `
local current = redis.call('GET',KEYS[1])
if current == ARGV[3] then return 'ok' end
if current ~= ARGV[1] or redis.call('GET',KEYS[2]) ~= ARGV[2] then return 'stale' end
redis.call('SET', KEYS[1], ARGV[3], 'PXAT', ARGV[4])
redis.call('DEL',KEYS[2])
return 'ok'
`;

function receiptStore(env, request) {
  const run = redisCommand(env, request);
  return {
    async save(key, value, until) {
      if (await run(['SET',key,value,'NX','PXAT',String(until)]) !== 'OK') throw Error('save');
    },
    async read(keys, ip, mode) {
      const rate = 'jw:{receipts}:guard:' + mode + ':' + ip;
      const result = await run(['EVAL',READ,String(keys.length+1),rate,...keys,mode === 'history' ? '90' : '30']);
      if (!Array.isArray(result)) throw Error('read');
      if (result[0] === 'limited') return null;
      const rows = new Map();
      for (let i=0; i<result.length; i+=2) rows.set(Number(result[i])-1,result[i+1]);
      return rows;
    },
    lock: (key, value, nonce) => run(['EVAL',LOCK,'2',key,key+':lock',value,nonce]),
    update: (key, value, nonce, next, until) => run(['EVAL',UPDATE,'2',key,key+':lock',value,nonce,next,String(until)]),
  };
}

function publicItem(row, code) {
  const { id, phone, content, time, until, revision } = row;
  return { id, phone, content, time, until, revision, changed: revision>0, code:display(code) };
}

function createReceipts({env, now, storage=receiptStore(env), queue, background=()=>{}}) {
  return function receipts(req, res, secret, ip) {
    const browser = accessCookie(req, res, secret, now());
    const recordKey = code => derive(secret,'record',code);
    async function find(codes, mode) {
      if (!codes.length) return [];
      const rows = await storage.read(codes.map(storageKey),ip,mode);
      if (!rows) return null;
      const results = [];
      for (const [i, value] of rows) {
        const code=codes[i], key=recordKey(code);
        const row=decrypt(key,value);
        if (row) row.until=Math.min(row.until,row.time+LIFETIME);
        if (row && row.until>now()) results.push({row,code,key,value});
      }
      return results;
    }
    async function withStatus(items) {
      if (queue) {
        try {
          await queue.pending(items);
          const waiting=items.find(item=>item.pending);
          if (waiting) background(waiting);
        }
        catch { items.forEach(item=>{item.pending=true;}); }
      }
      return items;
    }
    async function attempt(item) {
      // A notification failure never turns a durably accepted form into a resubmission.
      try { item.pending=await queue.deliver(item.id)!=='sent'; }
      catch { item.pending=true; console.warn('consult_notification_waiting'); }
      return item;
    }
    async function history() {
      const rows = await find(browser.codes,'history');
      return rows && withStatus(rows.map(({row,code})=>publicItem(row,code)).sort((a,b)=>b.time-a.time));
    }
    return {
      history, attempt,
      async issue({id,phone,content,time,messageId,instagramAd},grant=true) {
        const code = newCode();
        const row={id,phone,content,time,messageId,until:time+LIFETIME,revision:0};
        if (instagramAd === true) row.instagramAd=true;
        const encoded=encrypt(recordKey(code),row);
        if(queue) {
          if(await queue.commit(storageKey(code),encoded,null,row)!=='ok') throw Error('receipt save');
        } else await storage.save(storageKey(code),encoded,row.until);
        if(grant) browser.grant(code,row.until);
        return publicItem(row,code);
      },
      async action(body, phone, notify) {
        if (body.action === 'forget') { browser.clear(); return [200]; }
        if (body.action === 'history') {
          const items=await history();
          return items ? [200,null,{items}] : [429,'please_wait'];
        }
        if (!['correct','lookup'].includes(body.action)) return [400,'invalid_request'];
        const code=normalize(body.code);
        if (!code) return [404,'missing'];
        const rows=await find([code],body.action);
        if (!rows) return [429,'please_wait'];
        const record=rows[0];
        if (!record) return [404,'missing'];
        const {row,key,value}=record;
        if (body.action==='lookup') {
          browser.grant(code,row.until);
          return [200,null,{item:(await withStatus([publicItem(row,code)]))[0]}];
        }
        if (body.id!==row.id) return [404,'missing'];
        if (body.consent!==true || !/^(010\d{8}|01[16789]\d{7,8})$/.test(phone)) return [422,'invalid_request'];
        if (body.revision!==row.revision) return [409,'stale'];
        if (row.phone===phone) return [422,'wrong'];
        if (row.revision>=10) return [429,'wait'];
        if(queue) {
          const updated={...row,phone,revision:row.revision+1};
          const job={...updated,previousPhone:row.phone,changedAt:now()};
          if(await queue.commit(storageKey(code),encrypt(key,updated),value,job)!=='ok') return [409,'stale'];
          const item=await attempt(publicItem(updated,code));
          background(item);
          return [200,null,{item}];
        }
        const nonce=randomUUID(), redisKey=storageKey(code);
        const lock=await storage.lock(redisKey,value,nonce);
        if (lock!=='ok') return [409,lock==='stale'?'stale':'busy'];
        // Keep the short lock on uncertain delivery. Never automatically resend a message.
        if (!await notify(row,phone)) return [502,'delivery_unconfirmed'];
        const updated={...row,phone,revision:row.revision+1};
        const next=encrypt(key,updated);
        for (let attempt=0;attempt<2;attempt++) {
          try {
            if (await storage.update(redisKey,value,nonce,next,row.until)==='ok') {
              return [200,null,{item:publicItem(updated,code)}];
            }
            break;
          } catch { /* Retry only the idempotent storage update. */ }
        }
        return [503,'sent_not_saved'];
      },
    };
  };
}

// Production deployment guard. No customer records or office notifications.
async function checkReceiptStore(env, store=receiptStore(env)) {
  const id=randomUUID(), key='jw:{receipts}:probe:'+id, until=Date.now()+120000;
  try {
    await store.save(key,'sample',until);
    const read=await store.read([key],id,'history');
    if (read?.get(0)!=='sample' || await store.lock(key,'sample',id)!=='ok' ||
        await store.update(key,'sample',id,'changed',until)!=='ok') throw Error();
    const after=await store.read([key],id,'history');
    if(after?.get(0)!=='changed') throw Error();
  } catch { throw Error('Receipt storage verification failed.'); }
}
module.exports={createReceipts,receiptStore,checkReceiptStore};
