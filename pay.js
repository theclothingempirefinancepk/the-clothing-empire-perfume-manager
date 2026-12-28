// Instalment collection, plus opening receipts from Recent sales.
(()=>{
const R=window.Receipts,{money,date,paidOf}=R;
let plans=[],open=null,failed='';
const today=()=>day(Date.now());
const balance=s=>Math.round((s.total-paidOf(s))*100)/100;
// Money paid after the sale fills the instalments from the first one onwards (display only).
function status(s){let left=Math.round((paidOf(s)-Number(s.paid_at_sale))*100);
 return [...s.schedule].sort((a,b)=>a.n-b.n).map(d=>{const need=Math.round(d.amount*100),got=Math.max(0,Math.min(left,need));left-=got;
  return{...d,got:got/100,state:got>=need?'Paid':d.due<today()?'Overdue':got?'Part paid':'Due'}})}

async function fetchPlans(){
 const all=[];let page;
 do{page=await api('/rest/v1/sales?select=id,receipt,created_at,customer_name,phone,total,paid_at_sale,months,status,payments(id,amount,method,paid_at),schedule(n,due,amount)&months=gt.0&status=eq.completed&order=created_at.desc,id&limit=1000&offset='+all.length);all.push(...page)}while(page.length===1000);
 plans=all}

function list(){
 const q=$('planQ').value.trim().toLowerCase(),done=$('planDone').checked;
 const rows=plans.filter(s=>(done||balance(s)>0)&&(s.receipt+' '+s.customer_name+' '+s.phone).toLowerCase().includes(q));
 $('planList').replaceChildren(...rows.map(s=>{
  const d=el('div','',{className:'plan'}),next=status(s).find(x=>x.state!=='Paid');
  d.append(el('h3',s.customer_name||'No name'),el('div',`${s.receipt} · ${date(s.created_at)}${s.phone?' · '+s.phone:''}`,{className:'note'}),
   el('div',`Total ${money(s.total)} · Paid ${money(paidOf(s))}`),el('b',balance(s)>0?`Remaining ${money(balance(s))}`:'Fully paid'));
  if(next&&balance(s)>0)d.append(el('div',`${next.state==='Overdue'?'Overdue since':'Next due'} ${date(next.due+'T12:00:00+05:00')}`,{className:next.state==='Overdue'?'late':'note'}));
  d.append(el('button',balance(s)>0?'Take payment':'View',{type:'button',onclick:()=>openPlan(s.id)}));return d}));
 if(!rows.length)$('planList').textContent=failed||(plans.length?'Nothing to show. Tick "Show fully paid" to see finished plans.':'There are no instalment sales yet.')}

const dlg=document.createElement('dialog');dlg.id='pay';
dlg.innerHTML=`<div class="rc-bar"><h2 id="payTitle"></h2><button type="button" id="payClose">Close</button></div>
<div id="paySum"></div><h3>Instalment dates</h3><div id="payDue"></div><h3>Payment history</h3><div id="payHist"></div>
<button type="button" id="paySaleRc">Sale receipt</button>
<form id="payForm"><h3>Record a payment</h3><label>Amount (Rs.)<input name="amount" type="number" min="0.01" step="0.01" required></label>
<label>Date<input name="date" type="date" required></label><label>Payment method<select name="method" required></select></label>
<button class="primary" id="paySave">Record payment</button></form><p id="payMsg" role="status"></p>`;
document.body.append(dlg);
const F=()=>$('payForm').elements,key=id=>'empire.pay.'+id;

function fill(){
 const s=plans.find(x=>x.id===open);if(!s)return;const left=balance(s);
 $('payTitle').textContent=s.customer_name||s.receipt;
 $('paySum').replaceChildren(el('div',`${s.receipt} · ${date(s.created_at)}${s.phone?' · '+s.phone:''}`,{className:'note'}),
  ...[['Total',s.total],['Paid',paidOf(s)],['Remaining',left]].map(([k,v])=>{const d=el('div','',{className:'line'});d.append(el('span',k),el('b',money(v)));return d}));
 $('payDue').replaceChildren(...status(s).map(x=>{const d=el('div','',{className:'line'});d.append(el('span',`${x.n}. ${date(x.due+'T12:00:00+05:00')} · ${money(x.amount)}`),el('b',x.state==='Part paid'?`Part paid ${money(x.got)}`:x.state,{className:x.state==='Overdue'?'late':''}));return d}));
 $('payHist').replaceChildren(...R.ordered(s).map(p=>{const d=el('div','',{className:'line'});d.append(el('span',`${date(p.paid_at)} · ${p.method} · ${money(p.amount)}`),el('button','Receipt',{type:'button',onclick:()=>R.open('id',s.id,p.id)}));return d}));
 if(!s.payments.length)$('payHist').textContent='No payments yet.';
 $('payForm').hidden=left<=0;F().amount.max=left>0?left:0}

function openPlan(id){
 const s=plans.find(x=>x.id===id);if(!s)return;open=id;$('payForm').reset();$('payMsg').textContent='';
 const on=(cfg?.methods||[]).filter(m=>m.on);F().method.replaceChildren(...on.map(m=>el('option',m.name,{value:m.name})));
 F().date.min=day(s.created_at);F().date.max=today();F().date.value=today();fill();
 const p=read(key(id));if(p){F().amount.value=p.amount;F().date.value=p.date;F().method.value=p.method;$('payMsg').textContent='A payment was not confirmed last time. Check the history, then press Record payment to retry safely.'}
 dlg.showModal()}

let saving=false,warned='';
$('payForm').onsubmit=async e=>{e.preventDefault();if(saving)return;
 const s=plans.find(x=>x.id===open),amount=Number(F().amount.value),m=$('payMsg');
 if(!navigator.onLine||!fresh)return m.textContent='Please connect to the internet to record this payment.';
 if(!(amount>0))return m.textContent='Please enter a payment amount.';
 if(Math.round(amount*100)>Math.round(balance(s)*100))return m.textContent=`This amount exceeds the remaining balance of ${money(balance(s))}.`;
 const last=read(key(s.id)),date_=F().date.value,method=F().method.value,sig=[s.id,amount,date_,method,s.payments.length].join('|');
 const retry=last&&last.amount===amount&&last.date===date_&&last.method===method;
 if(!retry&&warned!==sig&&s.payments.some(x=>Number(x.amount)===amount&&day(x.paid_at)===date_&&x.method===method)){warned=sig;
  return m.textContent=`A payment of ${money(amount)} by ${method} on this date is already recorded. Check the history. Press Record payment again only if this is a second payment.`}
 warned='';
 // The same request id is reused on retry, so one submission can never be saved twice.
 const id=s.id,p={request_id:last?.request_id||crypto.randomUUID(),sale_id:id,amount,date:F().date.value,method:F().method.value};
 write(key(id),p);saving=true;$('paySave').disabled=true;m.textContent='Saving…';
 try{const paymentId=await api('/rest/v1/rpc/record_payment',{p});write(key(id));
  F().amount.value='';m.textContent=`Saved ${money(amount)}.`;
  await load();if(session){await R.open('id',id,paymentId)}}
 catch(err){
  if(err.status===404||/record_payment|schema cache/i.test(err.message)){write(key(id));m.textContent='The payment could not be saved and nothing was recorded. Refresh the app and try again.'}
  else if(err.status===400){write(key(id));m.textContent=err.message;await load()}
  else m.textContent=err.message+' It may or may not have saved. Press Record payment again; it will not be saved twice.'}
 saving=false;$('paySave').disabled=false};
$('payClose').onclick=()=>dlg.close();$('paySaleRc').onclick=()=>R.open('id',open);
$('planQ').oninput=$('planDone').onchange=list;

const baseLoad=window.afterLoad,baseRender=window.afterRender;
window.afterLoad=async()=>{await baseLoad();try{await fetchPlans();failed=''}catch{failed='Instalments could not be loaded. Check your internet connection.'}};
window.afterRender=()=>{baseRender();
 if(!session){plans=[];open=null;if(dlg.open)dlg.close();R.close()}
 list();if(dlg.open)fill();
 [...$('recent').children].forEach((row,i)=>{const s=sales[i];if(!s)return;row.tabIndex=0;row.setAttribute('role','button');row.title='Open receipt';
  row.onclick=()=>R.open('receipt',s.receipt);row.onkeydown=e=>{if(e.key==='Enter')row.click()}})};
})();
