'use strict';
const { redisCommand } = require('./consult-limit.cjs');
const DAY=86400000;

// Only shorten the old seven-day TTLs, without reading any message or contact.
// The operation is idempotent: the new TTL never exceeds three days.
const SHORTEN = `
local count=0
for _,key in ipairs(KEYS) do
  local ttl=redis.call('PTTL', key)
  if ttl>tonumber(ARGV[1]) and ttl<=tonumber(ARGV[2]) then
    redis.call('PEXPIRE',key,math.max(1,ttl-tonumber(ARGV[3])))
    count=count+1
  end
end
return count
`;
async function shortenLegacy(env,run=redisCommand(env),now=Date.now()) {
  // This rollout only needs to cover keys created before the three-day policy.
  if (now>=Date.UTC(2026,11,31)) return;
  const marker='jw:{receipts}:retention-72h';
  if (await run(['GET',marker])) return;
  let changed=0;
  for (const name of ['v1:','outbox:job:','outbox:reply:']) {
    let cursor='0';
    do {
      const result=await run(['SCAN',cursor,'MATCH','jw:{receipts}:'+name+'*','COUNT','100']);
      cursor=String(result[0]);
      const keys=result[1].filter(k=>k.startsWith('jw:{receipts}:'+name)&&!k.endsWith(':lock'));
      if (keys.length) changed+=Number(await run(['EVAL',SHORTEN,String(keys.length),...keys,String(3*DAY),String(7*DAY),String(4*DAY)]));
    } while(cursor!=='0');
  }
  await run(['SET',marker,'ok','EX',String(8*86400)]);
  console.log('consult_retention_72h',changed);
}
module.exports={shortenLegacy};
