(() => {
  'use strict';
  const form = document.querySelector('#consultForm');
  if (!form) return;
  const field = s => form.querySelector(s);
  const phone = field('#phone'), content = field('#consultContent'), agree = field('#agree');
  const button = field('.callback__btn'), done = field('.callback__done'), quota = field('.callback__quota');
  const again = field('.callback__again'), view = field('.callback__view'), entry = field('.callback__entry');
  const history = field('#consultHistory'), list = field('ol'), clear = field('.callback__clear');
  const recover = field('.callback__recover'), code = field('code'), saved = field('.callback__saved');
  const fix = field('.callback__fix'), contact = field('.callback__number'), lookup = field('#consultLookup');
  const say = text => { field('#consultMsg').textContent = text; };
  const feedback = text => { field('.callback__feedback').textContent = text; };
  const when = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'});
  let busy = false, items = [], current = null, usage, expiry, version = 0;
  const usageKey = 'jinwon.consult.usage.v2';
  function saveUsage(value) {
    usage=value;
    try {
      if (usage) sessionStorage.setItem(usageKey,JSON.stringify({count:usage.count,until:usage.until}));
      else sessionStorage.removeItem(usageKey);
    } catch {}
  }
  try {
    const stored=JSON.parse(sessionStorage.getItem(usageKey));
    if (Number.isFinite(stored?.until) && Number.isInteger(stored.count) && stored.count>=3 && stored.count<=10) usage=stored;
  } catch {}
  const call = async data => {
    const res = await fetch('/api/consult', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
      cache:'no-store', signal:AbortSignal.timeout?.(23000),
    });
    const value = await res.json();
    if (!res.ok || !value.ok) {
      if (value.usage) saveUsage(value.usage);
      throw new Error(value.error || 'failed');
    }
    return value;
  };
  function message(error) {
    return ({
      stale: '번호가 이미 변경됐습니다. 내 문의 내역을 다시 열어 확인해 주세요.',
      busy: '번호 변경을 처리 중입니다. 잠시 후 내역을 다시 확인해 주세요.',
      sent_not_saved: '담당자에게 새 번호를 전달했지만 내역 갱신에 실패했습니다. 다시 보내지 마시고 1551-4308로 확인해 주세요.',
      please_wait: '잠시 후 다시 시도하거나 1551-4308로 연락해 주세요.',
      delivery_unconfirmed: '담당자에게 전달됐는지 확인할 수 없습니다. 1551-4308로 연락해 주세요.',
      temporarily_unavailable: '일시적으로 이용할 수 없습니다. 잠시 후 다시 시도하거나 1551-4308로 연락해 주세요.',
      missing: '코드를 확인해 주세요. 접수 후 3일이 지난 문의는 조회할 수 없습니다.',
      wrong: '새 번호가 기존 번호와 같습니다. 바꿀 번호를 입력해 주세요.',
      failed: '처리 결과를 확인하지 못했습니다. 1551-4308로 전화해 주세요.',
      network_limit: '현재 네트워크에서 오늘 접수할 수 있는 건수를 채웠습니다. 전화나 카카오톡으로 문의해 주세요.',
      daily_limit: '오늘 문의 한도 10회를 모두 사용했습니다. 한국시간 자정부터 다시 신청할 수 있습니다.',
      wait: '번호 변경 요청이 많습니다. 1551-4308로 연락해 주세요.'
    })[error.message] || '연결 상태를 확인한 뒤 다시 시도해 주세요.';
  }
  function refresh(){
    clearTimeout(expiry);
    const t=Date.now();
    if(usage && usage.until<=t) saveUsage(null);
    if(current && current.until<=t){resetDone();setOpen(false);}
    if(editing && editing.until<=t && !busy) dialog.close();
    if(items.some(i=>i.until<=t)){
      items=items.filter(i=>i.until>t);
      if(!history.hidden) drawList();
    }
    const count = usage?.count || 0;
    quota.hidden = count<3;
    quota.textContent = count<3 ? '' : count===10 ? '오늘 문의 한도 10회를 모두 사용했습니다.\n한국시간 자정부터 다시 문의할 수 있습니다.' : '오늘 '+count+'회 접수 · 하루 10회 중 '+(10-count)+'회 남았습니다.';
    again.hidden=count>=10;
    button.disabled=busy || count>=10;
    button.textContent=busy?'처리 중…':count>=10?'오늘 접수 마감':'상담 신청';
    const next=Math.min(usage?.until??Infinity,current?.until??Infinity,...items.map(i=>i.until));
    if(Number.isFinite(next)) expiry=setTimeout(refresh,Math.max(20,next-t+10));
  }
  function resetDone(){
    form.classList.remove('is-done');
    code.textContent=contact.textContent=saved.textContent='';

    done.querySelector('.callback__code').hidden=true;
    current=null;
  }
  function showDone(item,status){
    current=item;
    form.classList.add('is-done');
    done.querySelector('strong').textContent=status==='changed'?'감사합니다! 번호를 변경했습니다':status==='repeat'?'이미 접수된 문의입니다':'감사합니다! 접수되었습니다';
    field('.callback__receipt').textContent=status==='changed'?'담당자에게 새 번호를 전달했습니다.':status==='repeat'?'같은 내용은 2분 안에 한 번만 접수됩니다.':'아래 번호로 연락드릴게요. 맞는지 확인해 주세요.';
    if(item.pending) {
      field('.callback__receipt').textContent=status==='changed'
        ? '새 번호를 저장했습니다. 담당자에게 전달 중이니 다시 신청하지 않으셔도 됩니다.'
        : '문의가 저장되었습니다. 담당자에게 전달 중이니 다시 신청하지 않으셔도 됩니다.';
    }
    contact.textContent=format(item.phone);
    fix.hidden=!item.id;
    saved.textContent=item.id?'접수 후 3일간 조회할 수 있어요. 코드를 따로 보관해 주세요.':'새 조회코드를 발급하지 못했습니다. 내 문의 내역을 확인하거나 1551-4308로 연락해 주세요.';
    done.querySelector('.callback__code').hidden=!item.code;

    code.textContent=item.code||'';
    done.querySelector('.callback__copy').textContent='복사하기';
    done.querySelector('.callback__copy').classList.remove('copied');
    phone.value=content.value='';agree.checked=false;
    field('.callback__privacy').open=false;
    setOpen(false);refresh();
  }
  const node=(tag,cls,label)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(label)el.textContent=label;
    return el;
  };
  function drawList(active){
    list.replaceChildren();
    clear.hidden=!items.length;
    field('.callback__note').textContent=items.length?'감사합니다! 접수 후 3일 동안 조회하고 번호를 고칠 수 있어요.':'이 브라우저에 저장된 문의가 없습니다.';
    items.forEach((item,index)=>{
      const li=node('li'), detail=node('details'), summary=node('summary');
      detail.open=active?item.id===active:index===0;
      const time=node('time','',when.format(item.time));
      time.dateTime=new Date(item.time).toISOString();
      summary.append(time,document.createTextNode(item.pending?'담당자에게 전달 중':item.changed?'번호 정정 완료':'접수 완료'));
      const row=node('div','callback__row'), edit=node('button','callback__change','번호 수정');
      edit.type='button';
      edit.addEventListener('click',()=>review(item.phone,item));
      row.append(node('span','callback__contact',format(item.phone)),edit);
      detail.append(summary,node('p','callback__label','연락받을 번호'),row,node('p','callback__label','보낸 문의'),node('p','',item.content));
      if(item.code){
        const more=node('div','callback__code'), copy=node('button','callback__copy','복사하기');
        copy.type='button';copy.setAttribute('aria-live','polite');copy.onclick=()=>copyCode(copy,item.code);
        const line=node('div','receipt-code__head');
        line.append(node('span','','비밀 조회코드'),copy);
        more.append(line,node('code','',item.code),node('p','','조회와 번호 수정이 가능하니 공유하지 마세요.'));
        detail.append(more);
      }
      li.append(detail);list.append(li);
    });
    recover.open=!items.length;
    list.scrollTop=0;
  }
  async function copyCode(target,value){
    if(!value)return;
    let copied=false;
    try {await navigator.clipboard.writeText(value);copied=true;} catch {
      const range=document.createRange(), selection=window.getSelection();
      range.selectNodeContents(target.closest('.callback__code').querySelector('code'));
      selection.removeAllRanges();selection.addRange(range);
      try {copied=document.execCommand('copy');}catch{}
      if(copied)selection.removeAllRanges();
    }
    target.textContent=copied?'복사 완료 ✓':'길게 눌러 복사';
    target.classList.toggle('copied',copied);
    clearTimeout(target.timer);
    target.timer=setTimeout(()=>{target.textContent='복사하기';target.classList.remove('copied');},3000);
  }
  done.querySelector('.callback__copy').onclick=e=>copyCode(e.currentTarget,code.textContent);
  function setOpen(open){
    version++;
    history.hidden=!open;
    entry.setAttribute('aria-expanded',String(open));
    view.setAttribute('aria-expanded',String(open));
    entry.textContent=open?'문의 내역 닫기':'내 문의 내역 · 연락처 확인';
    contact.closest('.callback__done').classList.toggle('is-reviewing',open);
    view.textContent=open?'내역 닫기':'내 문의 내역';
    if(!open) {list.replaceChildren();items=[];lookup.value='';feedback('');recover.open=false;clear.hidden=true;}
    if(!form.classList.contains('is-done')) entry.after(history);
    else field('.callback__tools').after(history);
  }
  async function toggleHistory(){
    if(busy)return;
    if(!history.hidden){setOpen(false);return;}
    setOpen(true); const generation=version;
    field('.callback__note').textContent='문의 내역을 불러오고 있습니다.';
    try {
      const data=await call({action:'history'});
      if(generation!==version)return;
      items=data.items;drawList();refresh();
    } catch(e) {if(generation===version){drawList();feedback(message(e));}}
  }
  entry.onclick=view.onclick=toggleHistory;
  again.onclick=()=>{
    if(busy)return;
    const original=current?.phone;
    resetDone();setOpen(false);say('');refresh();
    phone.value=original?format(original):'';
    (original?content:phone).focus();
  };
  fix.onclick=()=>{if(current)review(current.phone,current)};
  clear.onclick=async()=>{
    if(busy || find.disabled)return;
    if(!confirm('이 브라우저의 조회 기록을 지울까요? 사무소 접수는 유지되며 다시 보려면 조회코드가 필요합니다.'))return;
    busy=true;find.disabled=true;
    try{await call({action:'forget'});resetDone();setOpen(false);phone.value='';refresh();say('이 브라우저에서 문의 내역을 지웠습니다.');}
    catch(e){feedback(message(e));}
    finally{busy=false;find.disabled=false;refresh();}
  };
  const find=field('.callback__find');
  lookup.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();find.click();}});
  find.onclick=async()=>{
    if(busy)return;
    const generation=version;
    feedback('');find.disabled=true;
    try{
      const data=await call({action:'lookup',code:lookup.value.trim()});
      if(generation!==version)return;
      items=[data.item,...items.filter(i=>i.id!==data.item.id)];
      lookup.value='';drawList(data.item.id);refresh();
      history.scrollIntoView({block:'nearest'});
    }catch(e){if(generation===version)feedback(message(e));}
    finally{find.disabled=false;}
  };
  const dialog = field('.phone-check'), checked = field('#checkedPhone');
  const send = field('.phone-check__send'), cancel = field('.phone-check__cancel');
  const format = number => {
    const d = number.replace(/\D/g,'').slice(0,11);
    return d.length <= 3 ? d : d.length <= 7 ? d.slice(0,3) + '-' + d.slice(3)
      : [d.slice(0,3), d.slice(3,-4), d.slice(-4)].join('-');
  };
  const valid = digits => /^(010\d{8}|01[16789]\d{7,8})$/.test(digits);
  const error = text => {
    const el = field('.phone-check__error');
    el.textContent = text;
    el.hidden = !text;
  };
  let editing;
  function review(number, item = null) {
    if(busy || dialog.open)return;
    editing = item;
    checked.value = format(number);
    error('');
    field('.phone-check__label').textContent = item ? '접수한 문의의 연락처 변경' : '연락처 확인';
    field('#phone-check-title').textContent = item ? '어느 번호로 연락드릴까요?' : '이 번호로 전화드리면 될까요?';
    field('#phone-check-tip').textContent = item ? '변경한 번호를 담당자에게 알려드립니다.' : '번호가 다르면 위에서 바로 고쳐 주세요.';
    send.textContent = item ? '변경 알리기' : '이 번호로 신청';
    dialog.showModal();
    if (item) { checked.focus(); checked.select(); }
    else cancel.focus({preventScroll: true});
  }
  function formatInput(input) {
    // Preserve the cursor when correcting a single digit in the middle.
    const before = input.value.slice(0, input.selectionStart).replace(/\D/g,'').length;
    const value = format(input.value);
    if (value === input.value) return;
    input.value = value;
    let i = 0, seen = 0;
    while (i < value.length && seen < before) if (/\d/.test(value[i++])) seen++;
    input.setSelectionRange(i,i);
  }
  checked.addEventListener('input', () => { formatInput(checked); error(''); });
  checked.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); send.click(); }
  });
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  dialog.addEventListener('close', () => { checked.value = ''; editing = null; });
  phone.addEventListener('input', () => { formatInput(phone); say(''); });
  content.addEventListener('input', () => say(''));
  agree.addEventListener('change', () => say(''));
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (dialog.open || busy || !history.hidden && lookup === document.activeElement) return;
    refresh();
    if (button.disabled || form.classList.contains('is-done')) return;
    const digits = phone.value.replace(/\D/g, '');
    if (!valid(digits)) { say('휴대폰 번호를 정확히 입력해 주세요.'); phone.focus(); return; }
    if (!content.value.trim() || content.value.length > 1000) { say('상담 내용을 1,000자 이내로 간단히 입력해 주세요.'); content.focus(); return; }
    if (!agree.checked) { say('개인정보 수집·이용에 동의해 주세요.'); agree.focus(); return; }
    review(digits);
  });

  send.onclick=async()=>{
    if(busy || !dialog.open)return;
    const digits=checked.value.replace(/\D/g,'');
    if(!valid(digits)){error('휴대폰 번호를 정확히 입력해 주세요.');checked.focus();return;}
    if(editing && digits===editing.phone){error(message(new Error('wrong')));return;}
    const record=editing, generation=version;
    const payload=record?{action:'correct',id:record.id,code:record.code,revision:record.revision,phone:digits,consent:true}
      :{phone:digits,content:content.value.trim(),consent:agree.checked,receipt:true};
    if(!record){
      if(window.jinwonInstagramAd === true) payload.instagramAd=true;
      phone.value=format(digits);
    }
    busy=checked.disabled=send.disabled=cancel.disabled=true;
    error('');say('');send.textContent=record?'변경 중…':'접수 중…';
    try{
      const result=await call(payload);
      if(!record)saveUsage(result.usage);
      if(generation!==version || document.hidden){if(!record) {phone.value=content.value='';agree.checked=false;}return;}
      dialog.close();
      showDone(result.item || {phone:digits,until:Date.now()+1800000},record?'changed':result.repeated?'repeat':'received');
      done.focus({preventScroll:true});
      done.scrollIntoView({block:'nearest'});
    }catch(e){
      if(generation!==version)return;
      if(record && e.message==='sent_not_saved'){
        dialog.close();resetDone();setOpen(false);say(message(e));
      }else if(record)error(message(e));
      else{dialog.close();say(message(e));}
    }finally{
      busy=checked.disabled=send.disabled=cancel.disabled=false;
      send.textContent=record?'변경 알리기':'이 번호로 신청';
      refresh();
    }
  };
  function hidePrivate(){
    if(dialog.open)dialog.close();
    if(current){resetDone();phone.value='';}
    setOpen(false);
  }
  window.addEventListener('pagehide',hidePrivate);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)hidePrivate();else refresh();
  });
  setOpen(false);
  refresh();
})();
