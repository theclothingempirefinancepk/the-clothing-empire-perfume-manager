// Presentation only: date, menu highlight and card styling. Reads the page; never touches data or calculations.
(()=>{
const by=id=>document.getElementById(id),span=(c,t)=>Object.assign(document.createElement('span'),{className:c,textContent:t});
by('today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'});

function mark(){const v=location.hash.slice(1),links=[...document.querySelectorAll('nav a')];
 const own=links.find(a=>a.hash==='#'+v&&getComputedStyle(a).display!=='none');
 const current=own||links.find(a=>a.hash===(['prices','quote','settings','more'].includes(v)?'#more':['sale','instalments'].includes(v)?'#'+v:'#home'));
 links.forEach(a=>a===current?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}
addEventListener('hashchange',mark);addEventListener('resize',mark);mark();

// Wrap "a · b · c" rows in spans without changing their text
const split=(row,parts,names)=>row.replaceChildren(...parts.flatMap((p,i)=>[...(i?[span('sep',' · ')]:[]),span(names[i]||'extra',p)]));
const bottle=()=>{const d=span('ph','');d.innerHTML='<svg class="i" aria-hidden="true"><use href="#i-bottle"/></svg>';return d};
function card(a){
 const h=a.querySelector('h3');if(!h||a.dataset.done)return;a.dataset.done=1;h.nextElementSibling?.classList.add('by');
 const img=a.querySelector('img.thumb');if(img)img.addEventListener('error',()=>a.prepend(bottle()));else a.prepend(bottle());
 const low=typeof cfg!=='undefined'&&cfg?Number(cfg.low_stock):null;
 for(const row of a.querySelectorAll(':scope>div:not([class])')){
  const p=row.textContent.split(' · ');if(p.length<3)continue;
  const n=parseInt(p[2],10);row.className='size';
  row.dataset.stock=p[2]==='out of stock'?'out':Number.isNaN(n)?'unknown':low!=null&&n<=low?'low':'ok';
  split(row,p,['ml','price','stock'])}}
function recent(row){const p=row.textContent.split(' · ');if(p.length>2)split(row,[p[0],p.slice(1,-1).join(' · '),p.at(-1)],['rc','who','amt'])}
function low(row){const i=row.textContent.lastIndexOf(': ');if(i>0)row.replaceChildren(span('who',row.textContent.slice(0,i)),span('sep',': '),span('left',row.textContent.slice(i+2)))}
for(const [id,sel,fn] of [['list','article',card],['results','article',card],['recent','div',recent],['low','div',low]]){
 const box=by(id),run=()=>box.querySelectorAll(':scope>'+sel).forEach(fn);
 new MutationObserver(run).observe(box,{childList:true});run()}
// Heading of the add/edit window (the Delete button is hidden only for a new perfume)
new MutationObserver(()=>{if(by('editor').open){by('editorTitle').textContent=by('del').hidden?'Add perfume':'Edit perfume';by('editor').scrollTop=0}}).observe(by('editor'),{attributes:true,attributeFilter:['open']});
})();
