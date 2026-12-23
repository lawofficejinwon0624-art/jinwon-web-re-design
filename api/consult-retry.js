'use strict';
const { timingSafeEqual } = require('node:crypto');
const { shortenLegacy } = require('../server/consult-retention.cjs');
const { outbox } = require('../server/consult-outbox.cjs');

function createRetry({env=process.env,queue=outbox(env)}={}) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Robots-Tag','noindex');
    const expected=Buffer.from('Bearer '+(env.CRON_SECRET||''));
    const actual=Buffer.from(String(req.headers.authorization||''));
    if(req.method!=='GET' || !env.CRON_SECRET || expected.length!==actual.length || !timingSafeEqual(actual,expected)) {
      res.statusCode=401;
      return res.end();
    }
    try {
      await queue.flush();
      if (env.VERCEL_ENV==='production') await shortenLegacy(env);
      res.statusCode=204;
    } catch {
      console.warn('consult_queue_check_failed');
      res.statusCode=503;
    }
    return res.end();
  };
}
module.exports=createRetry();
module.exports.createRetry=createRetry;
