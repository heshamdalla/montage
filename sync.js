/* التخزين على الجهاز + المزامنة مع الشيت */
const Sync=(()=>{
 const K='montage.',get=(k,d)=>{try{return JSON.parse(localStorage.getItem(K+k))??d}catch{return d}},put=(k,v)=>localStorage.setItem(K+k,JSON.stringify(v));
 const subs={};let onTitle=()=>{},state='idle',onState=()=>{},running=false,again=false,timer;
 const PAIR=/#?pair=(https%3A%2F%2Fscript\.google\.com%2Fmacros%2Fs%2F[\w-]+%2Fexec)~([0-9a-f]{64})/;
 const full=d=>{for(const c of['editors','projects','shooters','orders','people','debts','mine'])d[c]??=[];return d},data=()=>full(get('data',{}));
 const set=s=>{state=s;onState(s,pending())};
 const pending=()=>new Set([...Object.keys(get('queue',{})),...Object.keys(get('flight',{}))]).size;
 const emit=()=>{const d=data();for(const c in subs)subs[c]({metadata:{},docs:d[c].map(o=>({id:o.id,data:()=>{const{id,...x}=o;return x}}))})};
 /* دمج تغيير جديد فوق تغيير لسا ما انبعت */
 const join=(a,b)=>!a||b.del?b:a.del?{create:true,data:b.data}:{create:!!(a.create||b.create),data:{...a.data,...b.data}};
 const apply=(d,q)=>{for(const p in q){const[c,id]=p.split('/'),o=q[p],i=d[c].findIndex(x=>x.id===id);
  if(o.del){if(i>=0)d[c].splice(i,1)}else if(i>=0)d[c][i]={...d[c][i],...o.data};else if(o.create)d[c].push({...o.data,id})}return d};
 const change=(p,o)=>{const q=get('queue',{});q[p]=join(q[p],o);const d=apply(data(),{[p]:o});
  put('queue',q);put('data',d);set(navigator.onLine?'saving':'offline');clearTimeout(timer);timer=setTimeout(sync,500)};
 const db={collection:c=>({onSnapshot:f=>{subs[c]=f;if(get('seen',false))setTimeout(emit)}}),
  doc:p=>({set:async o=>{const[c,id]=p.split('/'),old=data()[c].find(x=>x.id===id);
    if(!old)return change(p,{create:true,data:o});
    const diff={};for(const k in o)if(JSON.stringify(o[k])!==JSON.stringify(old[k]))diff[k]=o[k];
    if(Object.keys(diff).length)change(p,{data:diff})},
   delete:async()=>change(p,{del:true})})};
 async function sync(){
  if(running){again=true;return}
  const pair=get('pair');if(!pair)return set('unpaired');
  if(!navigator.onLine)return set('offline');
  running=true;
  try{await (navigator.locks?navigator.locks.request('montage-sync',go):go())}finally{running=false;if(again){again=false;sync()}}
  async function go(){
   /* يلي كان عم ينبعت وانقطع: بينبعت مرة تانية */
   const f=get('flight',{}),q=get('queue',{});for(const p in q)f[p]=join(f[p],q[p]);put('flight',f);put('queue',{});
   /* على دفعات صغيرة، لأن الشيت بطيء */
   const all=Object.entries(f),part=all.slice(0,8),rest=Object.fromEntries(all.slice(8));
   set(all.length?'saving':'checking');
   const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),60000);
   try{
    const r=await fetch(pair.url,{method:'POST',body:JSON.stringify({key:pair.key,ops:part.map(([path,o])=>({path,...o}))}),signal:ctl.signal,credentials:'omit',redirect:'follow'});
    const d=await r.json();
    if(d.error==='key')return set('badkey');
    if(d.error||!Array.isArray(d.projects)||!Array.isArray(d.editors))return set('error');
    {const{title,clients,fees,...x}=d;if(fees)put('fees',fees);if(Array.isArray(clients))put('clients',clients);put('data',apply(apply(full(x),rest),get('queue',{})))}put('flight',rest);put('seen',true);if(d.title&&d.title!==get('title')){put('title',d.title);onTitle(d.title)}emit();
    set(pending()?'saving':'ok');if(pending())again=true;
   }catch(e){console.warn(e);set(navigator.onLine?'error':'offline')}finally{clearTimeout(t)}
  }
 }
 /* صور الوصولات: بتنبعت وبتنجاب لحالها، ونسخة منها بتضل على الجهاز */
 const ask=async q=>{const p=get('pair');if(!p)throw Error('unpaired');if(!navigator.onLine)throw Error('offline');const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),60000);try{const r=await fetch(p.url,{method:'POST',body:JSON.stringify({key:p.key,receipt:q}),signal:ctl.signal,credentials:'omit',redirect:'follow'}),d=await r.json();if(d.error||!(d.ok||d.image))throw Error(d.error||'server');return d}finally{clearTimeout(t)}};
 const RC='receipts',at=id=>new URL('receipt/'+id,location.href).href,keepR=async(id,b)=>{try{await(await caches.open(RC)).put(at(id),new Response(b))}catch{}};
 const receipt={put:async(id,b64)=>{const parts=b64.match(/.{1,45000}/g);await ask({id,parts});await keepR(id,b64)},
  get:async id=>{let r;try{r=await(await(await caches.open(RC)).match(at(id)))?.text()}catch{}if(r)return r;r=(await ask({id})).image;await keepR(id,r);return r}};
 /* النسخة الأصلية للدرايف: بتضل بالانتظار على الجهاز لحتى تطلع */
 const WAIT='receipts-wait',b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(b)});let busy=false;
 receipt.read=async(type,data)=>(await ask({id:'r'+Date.now().toString(36)+'read',read:{type,data}})).text||'';
 receipt.original=async(id,blob,info)=>{const c=await caches.open(WAIT);await c.put(at(id),new Response(blob,{headers:{'content-type':blob.type,'x-info':encodeURIComponent(JSON.stringify(info))}}));return receipt.flush()};
 receipt.flush=async()=>{if(busy||!navigator.onLine||!get('pair'))return false;busy=true;try{const c=await caches.open(WAIT);let ok=true;for(const k of await c.keys()){const r=await c.match(k),b=await r.blob(),info=JSON.parse(decodeURIComponent(r.headers.get('x-info')));try{await ask({id:k.url.split('/').pop(),file:{...info,type:r.headers.get('content-type'),data:await b64(b)}}).then(d=>{if(!d.ok)throw Error('no drive yet')});await c.delete(k)}catch(e){console.warn(e);ok=false}}return ok}catch{return false}finally{busy=false}};
 addEventListener('online',()=>receipt.flush());setTimeout(()=>receipt.flush(),8000);
 const pair=t=>{const m=String(t).match(PAIR);if(!m)return false;put('pair',{url:decodeURIComponent(m[1]),key:m[2]});sync();return true};
 addEventListener('online',sync);addEventListener('offline',()=>set('offline'));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 addEventListener('storage',e=>{if(e.key===K+'data')emit()});
 setInterval(()=>{if(!document.hidden)sync()},60000);
 return{receipt,clients:()=>get('clients',[]),fees:()=>get('fees',{}),title:f=>{onTitle=f;f(get('title',''))},db,sync,pair,paired:()=>!!get('pair'),watch:f=>{onState=f;f(state,pending())}};
})();
if(location.hash.includes('pair=')){const ok=Sync.pair(location.hash);history.replaceState(null,'',location.pathname);if(!ok)console.warn('bad pair link')}
navigator.storage?.persist?.().catch(()=>{});
const downloads={save:async({filename,data})=>{
 const f=new File([data],filename,{type:data.type});
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')throw{code:'declined'}}}
 const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
window.claude={use:async n=>({db:Sync.db,downloads})[n]||null};
if('serviceWorker'in navigator){const had=navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine)r.update().catch(()=>{})})).catch(()=>{});
 /* نسخة جديدة: بيتحدّث لحاله إذا ما في شي عم ينكتب */
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!document.querySelector('dialog[open],.item textarea')&&!document.getElementById('qText').value)location.reload()})}
