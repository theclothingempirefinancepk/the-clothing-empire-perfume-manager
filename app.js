const $=id=>document.getElementById(id),C=window.EMPIRE_CONFIG||{},SIZES=[3,5,10,30,50,100],SK='empire.session',CK='empire.cache';
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},write=(k,v)=>{try{v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k)}catch{}};
let session=read(SK),list=[],fresh=false,show=false,editing=null;
const el=(t,text,props)=>Object.assign(document.createElement(t),{textContent:text||''},props);
const secret=k=>{if(k.startsWith('sb_secret_'))return true;try{return JSON.parse(atob(k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role'}catch{return false}};
const say=t=>$('msg').textContent=t;

async function call(path,body,method,token){
 const r=await fetch(C.url.replace(/\/$/,'')+path,{method:method||(body?'POST':'GET'),body:body&&JSON.stringify(body),
  headers:{apikey:C.key,'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token})}});
 const d=await r.json().catch(()=>null);
 if(!r.ok)throw Object.assign(Error(d?.message||d?.msg||d?.error_description||'Request failed ('+r.status+')'),{status:r.status});
 return d}
const keep=d=>{session={access:d.access_token,refresh:d.refresh_token,until:Date.now()+(d.expires_in-60)*1000};write(SK,session)};
async function api(path,body,method){
 if(Date.now()>session.until){try{keep(await call('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh}))}
  catch(e){if(e.status===400||e.status===401)signOut();throw e}}
 return call(path,body,method,session.access)}

async function load(){
 if(!session)return;
 try{if(!await api('/rest/v1/rpc/is_owner',{})){signOut();$('loginMsg').textContent='This account does not have owner access.';return}
  list=await api('/rest/v1/perfumes?select=id,name,brand,notes,description,url,image,active,updated_at,perfume_sizes(size_ml,cost,price,stock)&order=name');fresh=true;
  write(CK,list.map(p=>({...p,perfume_sizes:p.perfume_sizes.map(({cost,...s})=>s)})));say('');try{await window.afterLoad?.()}catch{say('Sales and settings could not be loaded. Please check the database setup (stage3.sql).')}}
 catch(e){if(!session)return;list=read(CK)||[];fresh=false;say('You are viewing the last saved copy. Editing will resume once the database is reachable.')}
 render()}

const rs=v=>v==null?'—':'Rs. '+Number(v).toLocaleString('en-PK');
function card(p,edit){
 const c=el('article');if(p.image)c.append(el('img','',{src:p.image,alt:p.name,loading:'lazy',className:'thumb',onerror:e=>e.target.remove()}));
 if(p.active===false)c.append(el('div','Archived',{className:'note'}));c.append(el('h3',p.name),el('div',p.brand,{className:'note'}));
 for(const s of [...p.perfume_sizes].sort((a,b)=>a.size_ml-b.size_ml)){
  let t=`${s.size_ml}ml · ${rs(s.price)} · ${s.stock==null?'stock not entered':s.stock?s.stock+' in stock':'out of stock'}`;
  if(show&&s.cost!=null){const margin=s.price!=null?s.price-s.cost:null,pct=s.price>0&&margin!=null?Math.round(margin/s.price*100):null;
   t+=` · cost ${rs(s.cost)}`+(margin!=null?` · profit ${rs(margin)}${pct!=null?' ('+pct+'% margin)':''}`:'')}
  c.append(el('div',t))}
 if(p.description){const d=el('details');d.append(el('summary','Description'),el('p',p.description));c.append(d)}
 if(p.url?.startsWith('https://'))c.append(el('a','View on website',{href:p.url,target:'_blank',rel:'noopener',className:'weblink'}));
 if(edit)c.append(el('button','Edit',{disabled:!fresh,onclick:()=>open_(p)}));
 return c}
function render(){
 const q=$('q').value.trim().toLowerCase(),f=$('pq').value.trim().toLowerCase(),b=$('brand').value;
 const hit=(p,t)=>(p.name+' '+p.brand).toLowerCase().includes(t);
 const found=q?list.filter(p=>p.active!==false&&hit(p,q)):[];
 $('results').replaceChildren(...found.map(p=>card(p)));if(q&&!found.length)$('results').textContent='No perfumes match your search.';
 const brands=[...new Set(list.map(p=>p.brand).filter(Boolean))].sort();
 $('brand').replaceChildren(el('option','All brands',{value:''}),...brands.map(x=>el('option',x,{value:x})));$('brand').value=brands.includes(b)?b:'';
 const z=+$('size').value,rows=list.filter(p=>hit(p,f)&&($('hidden').checked||p.active!==false)&&(!z||p.perfume_sizes.some(s=>s.size_ml===z))&&(!$('brand').value||p.brand===$('brand').value));
 $('list').replaceChildren(...rows.map(p=>card(p,true)));if(!rows.length)$('list').textContent=list.length?'No perfumes match your filters.':'Your inventory is empty. Add your first perfume to begin.';
 $('add').disabled=$('import').disabled=$('site').disabled=!fresh;
 document.querySelectorAll('.cost').forEach(x=>{x.textContent=show?'Hide cost & profit':'Show cost & profit';x.setAttribute('aria-pressed',show)});window.afterRender?.()}

function open_(p){
 editing=p||{perfume_sizes:[]};const f=$('form');f.reset();
 for(const k of ['name','brand','notes','description','url'])f.elements[k].value=editing[k]||'';
 f.elements.active.checked=editing.active!==false;picture(editing.image||'');
 $('sizes').replaceChildren(...SIZES.map(n=>{const s=editing.perfume_sizes.find(x=>x.size_ml===n),row=el('fieldset');row.dataset.size=n;
  const on=el('label',n+'ml '),box=el('input','',{type:'checkbox',checked:!!s});on.prepend(box);row.append(on);
  for(const [k,lab] of [['price','Selling price'],['stock','Stock'],...(show?[['cost','Purchase cost']]:[])]){
   const l=el('label',lab),i=el('input','',{type:'number',min:0,step:k==='stock'?1:'0.01',value:s?.[k]??''});i.dataset.k=k;i.oninput=()=>box.checked=true;l.append(i);row.append(l)}
  return row}));
 $('del').hidden=$('arch').hidden=!p;$('arch').textContent=p?.active===false?'Restore perfume':'Archive perfume';$('formMsg').textContent='';$('editor').showModal()}
let image='';
function picture(src){image=src;$('preview').hidden=$('nophoto').hidden=!src;if(src)$('preview').src=src;else $('preview').removeAttribute('src')}
$('photo').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 try{const b=await createImageBitmap(file),k=Math.min(1,480/Math.max(b.width,b.height)),c=el('canvas','',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);picture(c.toDataURL('image/jpeg',.75))}
 catch{$('formMsg').textContent='This image could not be read. Please choose a JPG or PNG file.'}};
$('nophoto').onclick=()=>picture('');
const close_=()=>{if($('ask').open)$('ask').close();$('editor').close();$('sizes').replaceChildren();editing=null};
$('form').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;$('save').disabled=true;
 const sizes=[...$('sizes').children].filter(r=>r.querySelector('[type=checkbox]').checked).map(r=>{const n=+r.dataset.size,old=editing.perfume_sizes.find(x=>x.size_ml===n),o={size_ml:n,cost:old?.cost??null};
  r.querySelectorAll('[data-k]').forEach(i=>o[i.dataset.k]=i.value===''?null:+i.value);return o});
 try{await api('/rest/v1/rpc/save_perfume',{p:{id:editing.id||'',updated_at:editing.updated_at,name:f.name.value,brand:f.brand.value,notes:f.notes.value,description:f.description.value,url:f.url.value.trim(),image,active:f.active.checked,sizes}});close_();await load()}
 catch(err){$('formMsg').textContent=/duplicate/i.test(err.message)?'A perfume with this name and brand is already saved.':err.message}
 $('save').disabled=false};
function confirmAction(title,text,yes){const d=$('ask');if(d.open)return Promise.resolve(false);
 $('askTitle').textContent=title;$('askText').textContent=text;$('askYes').textContent=yes;d.returnValue='';d.showModal();
 return new Promise(res=>{$('askYes').onclick=()=>d.close('yes');$('askNo').onclick=()=>d.close();d.addEventListener('close',()=>res(d.returnValue==='yes'),{once:true})})}
// Archive and restore reuse save_perfume with the saved record, so sizes, stock and cost are unchanged.
$('arch').onclick=async()=>{const p=editing,on=p.active===false;if(!fresh)return;
 if(!await confirmAction(on?'Restore this perfume?':'Archive this perfume?',on?`${p.name} will be available for sale again.`:`${p.name} will be removed from sale. Its stock and sales history are kept. Unsaved edits are discarded.`,on?'Restore':'Archive'))return;
 try{await api('/rest/v1/rpc/save_perfume',{p:{...p,active:on,sizes:p.perfume_sizes}});close_();await load();say(`${p.name} has been ${on?'restored':'archived'}.`)}catch(e){$('formMsg').textContent=e.message}};
// Permanent deletion is allowed only for a perfume that has never been sold.
$('del').onclick=async()=>{const p=editing;if(!fresh)return;
 try{const used=await api('/rest/v1/sale_items?select=perfume_id&limit=1&perfume_id=eq.'+p.id);
  if(used.length)return $('formMsg').textContent='This perfume has sales history and cannot be deleted. Archive it instead.';
  if(!await confirmAction('Delete permanently?',`${p.name} and its stock entries will be deleted. This cannot be undone.`,'Delete permanently'))return;
  await api('/rest/v1/perfumes?id=eq.'+p.id,null,'DELETE');close_();await load();say(`${p.name} has been deleted.`)}
 catch(e){$('formMsg').textContent=e.message}};

const cell=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
$('export').onclick=()=>{const head=['name','brand','notes','size_ml','price','stock','description','url','image_url','active',...(show?['cost']:[])];
 const rows=list.flatMap(p=>(p.perfume_sizes.length?p.perfume_sizes:[{}]).map(s=>head.map(k=>cell(k==='image_url'?(p.image?.startsWith('https://')?p.image:''):k in p?p[k]:s[k]))));
 const a=el('a','',{href:URL.createObjectURL(new Blob(['\ufeff'+[head,...rows].join('\r\n')],{type:'text/csv'})),download:'empire-prices.csv'});a.click();
 say(show?'Export complete, including purchase costs. Please keep this file private.':'Export complete without costs. Show cost & profit to include them.')};
function parse(t){const out=[[]];let v='',q=false;t=t.replace(/^\ufeff/,'');
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c!=='"')v+=c;else if(t[i+1]==='"'){v+='"';i++}else q=false}
  else if(c==='"')q=true;else if(c===','){out.at(-1).push(v);v=''}else if(c==='\n'){out.at(-1).push(v);v='';out.push([])}else if(c!=='\r')v+=c}
 out.at(-1).push(v);return out.filter(r=>r.some(x=>x.trim()))}
$('template').onclick=()=>{
 const head=['name','brand','size_ml','price','stock','cost','notes','description','url','image_url','active'];
 const sample=['Example Perfume','Brand Name','30','1500','10','','Fresh, woody','Optional product description','https://theclothingempire.pk/products/example-perfume','','true'];
 const csv=[head,sample].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
 const a=el('a','',{href:url,download:'TCE-perfume-bulk-upload-template.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 say('Template downloaded. Add one row per perfume size, then upload the completed CSV. Keep the column headings unchanged.');
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 const [head,...rows]=parse(await file.text()),map=new Map();
 if(head?.includes('Handle'))return shopify(head,rows);
 if(!head?.includes('name')||!head.includes('size_ml'))return say('The CSV needs name and size_ml columns. Download the bulk-upload template for the correct format.');
 for(const r of rows){const o=Object.fromEntries(head.map((h,i)=>[h,(r[i]||'').trim()])),key=(o.name+'|'+(o.brand||'')).toLowerCase();
  if(!o.name)return say('Nothing imported. Every row must have a perfume name.');
  if(!map.has(key))map.set(key,{id:'',name:o.name,brand:o.brand||'',notes:o.notes||'',description:o.description||'',url:o.url||'',image:o.image_url||'',active:o.active!=='false',sizes:[]});
  if(o.size_ml){const num=k=>o[k]?Number(o[k]):null,s={size_ml:+o.size_ml,price:num('price'),stock:num('stock'),cost:num('cost')};
   if(!SIZES.includes(s.size_ml)||[s.price,s.stock,s.cost].some(n=>Number.isNaN(n))||s.stock!=null&&(!Number.isInteger(s.stock)||s.stock<0)||[s.price,s.cost].some(n=>n!=null&&n<0))return say('Nothing imported. Check size, price, stock and cost for '+o.name+'.');
   if(map.get(key).sizes.some(x=>x.size_ml===s.size_ml))return say('Nothing imported. Duplicate size '+s.size_ml+'ml found for '+o.name+'.');
   map.get(key).sizes.push(s)}}
 const have=new Set(list.map(p=>(p.name+'|'+p.brand).toLowerCase())),add=[...map].filter(([k])=>!have.has(k));
 let done=0,failed='';for(const [,p] of add){try{await api('/rest/v1/rpc/save_perfume',{p});done++}catch(err){failed+=` ${p.name}: ${err.message}.`}}
 await load();say(`Added ${done}. Skipped ${map.size-add.length} already saved.`+failed)};

// Names and links as listed on theclothingempire.pk/collections/perfumes, 26 Dec 2026 (tester box left out)
const SITE=`Azzaro The Most Wanted Impression|azzaro-the-most-wanted-inspired-perfume-for-men
Creed Aventus Impression|creed-aventus-impression-perfume-for-men
J. Janan Gold Edition Impression|j-janan-gold-edition-impression-perfume-for-men
J. Janan Sport Impression|j-janan-sport-impression-perfume-for-men
J. White Musk Impression|j-white-musk-impression-perfume-for-men
J. Zarar Impression|j-zarar-inspired-perfume-for-men
Lacoste Essential Impression|lacoste-essential-inspired-perfume-for-men
MARJ Impression|marj-impression-perfume-for-men
Gucci Flora Impression|gucci-flora-impression-perfume-for-women
9pm Rebel Impression|9pm-rebel-impression-perfume-for-men-women
Creed Silver Mountain Water Impression|creed-silver-mountain-water-inspired-perfume-unisex
Imperial Valley Impression|imperial-valley-inspired-perfume-unisex-fragrance
Megamare Impression|megamare-inspired-perfume-unisex
Musk Royal Impression|musk-royal-inspired-perfume-unisex
Oud Lavender Impression|oud-lavender-impression-unisex-perfume
REEF 33 Impression|reef-33-impression-unisex-perfume
Rukhsar Impression|rukhsar-inspired-perfume-unisex
Tom Ford Oud Wood Impression|tom-ford-oud-wood-impression-perfume-for-men
HOOR Eau de Parfum|hoor-unisex-perfume
Muzan Black Eau de Parfum|muzan-black-eau-de-parfum-unisex-luxury-fragrance-the-clothing-empire
Roz Noir Impression|roz-noir-impression`.split('\n').map(x=>x.split('|'));
const BASE='https://theclothingempire.pk/products/';
const blank=o=>({id:'',notes:'',description:'',image:'',active:true,sizes:[],brand:'The Clothing Empire',...o});
const same=(name,url)=>list.find(p=>p.url===url||p.name.toLowerCase()===name.toLowerCase());
async function saveAll(items){let added=0,filled=0,skipped=0,failed='';
 for(const n of items){const old=same(n.name,n.url);let p=n;
  if(old){const d=old.description||n.description,i=old.image||n.image,u=old.url||n.url;
   if(d===old.description&&i===old.image&&u===old.url){skipped++;continue}
   p={...old,description:d,image:i,url:u,sizes:old.perfume_sizes}}
  try{await api('/rest/v1/rpc/save_perfume',{p});old?filled++:added++}catch(e){failed+=` ${n.name}: ${e.message}.`}}
 await load();say(`Website import: added ${added}, filled blanks in ${filled}, unchanged ${skipped}.`+failed)}
$('site').onclick=async()=>{$('site').disabled=true;await saveAll(SITE.map(([name,h])=>blank({name,url:BASE+h})));render()};
function shopify(head,rows){const m=new Map();
 for(const r of rows){const o=Object.fromEntries(head.map((h,i)=>[h,(r[i]||'').trim()]));
  if(o.Title&&/perfume|parfum/i.test(o.Title)&&!/tester/i.test(o.Title)&&!['draft','archived'].includes((o.Status||'').toLowerCase())){
   const url=BASE+o.Handle;
   m.set(o.Handle,blank({name:SITE.find(x=>BASE+x[1]===url)?.[0]||o.Title,url,brand:o.Vendor||'The Clothing Empire',
    description:new DOMParser().parseFromString((o['Body (HTML)']||'').replace(/<\/(p|li|h\d)>|<br\s*\/?>/g,'$& '),'text/html').body.textContent.replace(/\s+/g,' ').trim(),
    image:o['Image Src']?.startsWith('https://')?o['Image Src']:''}))}}
 return m.size?saveAll([...m.values()]):say('No perfumes found in that Shopify file.')}
function gate(){$('login').hidden=!!session;$('app').hidden=!session}
function signOut(){showPassword(false);$('loginForm').reset();session=null;sales=[];cfg=null;cart=[];list=[];fresh=false;write(SK);write(CK);write('empire.pending');if($('editor').open)close_();render();gate()}
function showPassword(v){$('pw').type=v?'text':'password';const b=$('pwToggle');b.setAttribute('aria-pressed',v);b.setAttribute('aria-label',v?'Hide password':'Show password')}
$('pwToggle').onclick=()=>showPassword($('pw').type==='password');
$('loginForm').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;
 if(!C.url||!C.key)return $('loginMsg').textContent='Setup needed: add your project URL and publishable key to config.js.';
 if(secret(C.key))return $('loginMsg').textContent='config.js holds a SECRET key. Remove it and rotate it in Supabase.';
 try{keep(await call('/auth/v1/token?grant_type=password',{email:f.email.value,password:f.password.value}));f.password.value='';showPassword(false);$('loginMsg').textContent='';gate();await load()}
 catch(err){$('loginMsg').textContent=err.message}};
$('out').onclick=signOut;$('add').onclick=()=>open_();$('cancel').onclick=close_;$('editor').oncancel=e=>{e.preventDefault();close_()};
$('q').oninput=$('pq').oninput=$('brand').onchange=$('size').onchange=$('hidden').onchange=render;
document.querySelectorAll('.cost').forEach(x=>x.onclick=()=>{show=!show;render()});
const views=['home','recentSales','sale','instalments','more','prices','quote','settings'];
function route(){const v=views.includes(location.hash.slice(1))?location.hash.slice(1):'home';views.forEach(n=>$(n).hidden=n!==v);
 document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+(['prices','quote','settings'].includes(v)?'more':v)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));scrollTo(0,0)}
function net(){$('net').textContent=navigator.onLine?'Online':'Offline';$('net').classList.toggle('off',!navigator.onLine)}
const sync=()=>{net();if(!editing&&!document.hidden)load()};
addEventListener('hashchange',route);addEventListener('online',sync);addEventListener('offline',sync);document.addEventListener('visibilitychange',sync);
let prompt_;addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;$('install').hidden=false});
$('install').onclick=()=>{prompt_?.prompt();prompt_=null;$('install').hidden=true};
route();gate();addEventListener('DOMContentLoaded',()=>{render();sync()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
