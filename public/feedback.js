window.feedback = (() => {
  const region = document.createElement('div');
  region.className = 'feedback-region';
  region.setAttribute('aria-live','polite');
  document.body.append(region);
  function notice(message, kind='success') {
    const item = document.createElement('div'); item.className='feedback-toast '+kind;
    item.setAttribute('role',kind==='error'?'alert':'status');
    const text=document.createElement('span'); text.textContent=message;
    const close=document.createElement('button'); close.type='button'; close.textContent='×'; close.setAttribute('aria-label','Dismiss notification'); close.onclick=()=>item.remove();
    item.append(text,close); region.append(item);
    if(kind==='success')setTimeout(()=>item.remove(),5000);
  }
  let active=false;
  async function run(button,label,work,success) {
    if(active)return;
    active=true; const old=button.textContent; button.disabled=true; button.setAttribute('aria-busy','true'); button.classList.add('feedback-busy'); button.textContent=label;
    try { await work(); if(success)notice(success); }
    catch(e){notice(e.message||String(e),'error');}
    finally {active=false; button.disabled=false; button.removeAttribute('aria-busy'); button.classList.remove('feedback-busy'); button.textContent=old;}
  }
  function emit(socket,event,value){return new Promise((resolve,reject)=>{
    socket.timeout(60000).emit(event,value,(err,ok)=>{
      if(err)reject(new Error('Could not confirm changes: '+err.message+'. Check the current state before retrying.'));
      else if(!ok)reject(new Error('Server rejected the update.')); else resolve(ok);
    });
  });}
  function confirmAction(message){return new Promise(resolve=>{
    const d=document.createElement('dialog');d.className='feedback-dialog';
    const h=document.createElement('h2');h.textContent='Confirm reset';const p=document.createElement('p');p.textContent=message;
    const cancel=document.createElement('button');cancel.textContent='Cancel';const yes=document.createElement('button');yes.textContent='Reset match';yes.className='danger';
    d.append(h,p,cancel,yes);document.body.append(d);cancel.onclick=()=>d.close('no');yes.onclick=()=>d.close('yes');d.onclose=()=>{resolve(d.returnValue==='yes');d.remove()};d.showModal();cancel.focus();
  });}
  return {notice,run,emit,confirmAction};
})();
