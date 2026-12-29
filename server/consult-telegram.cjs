'use strict';

const https = require('node:https');
const koreanTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false,
});
const formatTime = time => koreanTime.format(new Date(time));
const formatPhone = phone => [phone.slice(0,3),phone.slice(3,-4),phone.slice(-4)].join('-');

function consultationText(lines, instagramAd) {
  return (instagramAd === true ? '인스타 유입\n' : '') + lines.join('\n');
}

function notification(row, originalId, retry) {
  const ref = row.id.slice(0,8).toUpperCase();
  const lines = ['[진원 상담 ' + ref + (row.revision ? ' · 번호 정정 '+row.revision+'회' : '') + ']'];
  if (retry) lines.push('재전송입니다. 같은 접수번호는 한 건으로 확인해 주세요.');
  if (row.revision) {
    lines.push('새 연락처: ' + formatPhone(row.phone),
      '이전 연락처: ' + formatPhone(row.previousPhone),
      '변경 시간: ' + formatTime(row.changedAt) + ' (한국시간)');
  } else lines.push('연락처: ' + formatPhone(row.phone));
  if (!originalId) lines.push('내용: ' + row.content);
  lines.push('접수 시간: ' + formatTime(row.time) + ' (한국시간)');
  return consultationText(lines, row.instagramAd);
}

// Use a fresh IPv4 connection on each attempt. Do not follow redirects or log the URL.
function connect(url, options) {
  return new Promise((resolve,reject)=>{
    const req=https.request(url, {
      method:'POST', family:4, agent:false, signal:options.signal,
      headers:{...options.headers,'Content-Length':Buffer.byteLength(options.body)},
    }, res=>{
      let body='';
      res.setEncoding('utf8');
      res.on('error',reject);
      res.on('data',chunk=>{
        body+=chunk;
        if (body.length>128*1024) res.destroy(Error('response_size'));
      });
      res.on('end',()=>resolve({ok:res.statusCode===200,status:res.statusCode,json:()=>JSON.parse(body)}));
    });
    let connected=false;
    req.on('socket',socket=>socket.once('secureConnect',()=>{connected=true;}));
    req.on('error',error=>{
      if(!connected) error.beforeTLS=true;
      reject(error);
    });
    req.end(options.body);
  });
}

// Retry only when no HTTP request could have been transmitted.
async function post(url, options) {
  try { return await connect(url,options); }
  catch(error) {
    if(!error.beforeTLS || options.signal.aborted) throw error;
    return connect(url,options);
  }
}

function sender(env, request=post, timeoutMs=7000) {
  const token=env.CONSULT_TELEGRAM_BOT_TOKEN?.trim();
  const chat=env.CONSULT_TELEGRAM_CHAT_ID?.trim();
  return async (text, replyTo) => {
    if (!/^\d+:[A-Za-z0-9_-]+$/.test(token||'') || !/^-?\d+$/.test(chat||'')) return {error:'configuration'};
    try {
      const response=await request('https://api.telegram.org/bot'+token+'/sendMessage',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({chat_id:chat,text,link_preview_options:{is_disabled:true},
          ...(replyTo ? {reply_parameters:{message_id:replyTo,allow_sending_without_reply:true}} : {})}),
        signal:AbortSignal.timeout(timeoutMs),
      });
      const data=await response.json();
      const id=data.result?.message_id;
      if (response.ok && data.ok===true && Number.isSafeInteger(id) && id>0 && String(data.result?.chat?.id)===chat) {
        return {messageId:id};
      }
      if (data.ok===true) return {error:'destination'};
      const retry=Number(data.parameters?.retry_after);
      return {error:'rejected',status:response.status,retryAfter:Number.isFinite(retry)&&retry>0?retry*1000:0};
    } catch (error) {
      return {error:['AbortError','TimeoutError'].includes(error.name)?'timeout':'connection'};
    }
  };
}
module.exports={sender,notification,formatTime,formatPhone,consultationText};
