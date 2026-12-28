const PK='empire.pending',pending=read(PK);
let cfg=null,sales=[],cart=pending?.cart||[],saleId=pending?.id||crypto.randomUUID(),busy=false;
const paisa=v=>Math.round(num(v)*100);
const keepPending=()=>write(PK,cart.length?{id:saleId,cart}:null);
const F=()=>$('saleForm').elements,num=v=>Number(v)||0,round=n=>Math.round((n+Number.EPSILON)*100)/100;
const day=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
const wa=p=>{const d=p.replace(/\D/g,'');return d.startsWith('0')?'92'+d.slice(1):d};
const options=()=>list.filter(p=>p.active!==false).flatMap(p=>p.perfume_sizes.filter(s=>s.price!=null).map(s=>({p,s,key:p.id+':'+s.size_ml,label:`${p.name} · ${s.size_ml}ml · ${rs(s.price)} · stock ${s.stock??'?'}`})));
function fill(sel,search){const q=$(search).value.trim().toLowerCase(),keep=$(sel).value;
 const o=options().filter(x=>(x.p.name+' '+x.p.brand).toLowerCase().includes(q));
 $(sel).replaceChildren(...o.map(x=>el('option',x.label,{value:x.key})));if(o.some(x=>x.key===keep))$(sel).value=keep;
 if(!o.length)$(sel).append(el('option','No priced sizes found. Please add a price first.',{value:''}))}
const chosen=sel=>options().find(x=>x.key===$(sel).value);

function totals(){
 const months=+F().months.value,boxes=cart.reduce((a,i)=>a+(i.gift?i.qty:0),0);
 const sub=cart.reduce((a,i)=>a+paisa(i.price)*i.qty,0),gift=boxes*paisa(cfg?.gift),fee=months?paisa(cfg?.instalment):0,cour=paisa(F().courier.value),disc=paisa(F().discount.value);
 const base=sub+gift+fee+cour-disc,tax=Math.round(base*Math.round(num(cfg?.tax_rate)*100)/10000),total=base+tax,paid=months?paisa(F().paid.value):total;
 return{months,boxes,sub:sub/100,gift:gift/100,fee:fee/100,cour:cour/100,disc:disc/100,tax:tax/100,total:total/100,paid:paid/100,left:(total-paid)/100}}
function drawSale(){
 $('cart').replaceChildren(...cart.map((i,n)=>{const d=el('article');d.append(el('div',`${i.name} ${i.size_ml}ml · ${i.qty} × ${rs(i.price)} = ${rs(i.qty*i.price)}${i.gift?' · gift box':''}`),
  el('button','Remove',{type:'button',onclick:()=>{cart.splice(n,1);drawSale()}}));return d}));
 keepPending();
 if(!cfg)return;const t=totals();$('paidRow').hidden=!t.months;
 const rows=[['Subtotal',t.sub],[`Gift boxes (${t.boxes} × ${rs(cfg.gift)})`,t.gift],['Instalment charge',t.fee],['Courier',t.cour],['Discount',-t.disc],[cfg.tax_label,t.tax],['Grand total',t.total],['Amount paid',t.paid],['Remaining',t.left]];
 if(t.months&&t.left>0){const part=Math.floor(paisa(t.left)/(t.months*100));for(let i=1;i<=t.months;i++)rows.push([`Instalment ${i} (month ${i} after sale)`,i<t.months?part:(paisa(t.left)-part*100*(t.months-1))/100])}
 $('totals').replaceChildren(...rows.map(([k,v])=>{const d=el('div');d.append(el('span',k),el('b',rs(v)));return d}))}

$('addItem').onclick=()=>{const c=chosen('pick'),qty=Math.floor(num($('qty').value));if(!c||qty<1)return;
 const gift=$('gift').checked,old=cart.find(i=>i.key===c.key&&i.gift===gift);
 if(old)old.qty+=qty;else cart.push({key:c.key,perfume_id:c.p.id,name:c.p.name,size_ml:c.s.size_ml,price:c.s.price,qty,gift});
 $('qty').value=1;$('gift').checked=false;drawSale()};
$('saleForm').oninput=()=>drawSale();
$('saleForm').onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName!=='BUTTON')e.preventDefault()};
$('saleForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const t=totals(),m=$('saleMsg');
 if(!navigator.onLine||!fresh)return m.textContent='Please connect to the internet to save this sale.';
 if(!cart.length)return m.textContent='Please add at least one perfume.';
 busy=true;$('saveSale').disabled=true;m.textContent='Saving sale…';
 try{const soldId=saleId,r=await api('/rest/v1/rpc/create_sale',{s:{id:saleId,name:F().customer.value.trim(),phone:F().phone.value.trim(),method:F().method.value,months:t.months,
   courier:t.cour,discount:t.disc,paid:t.paid,total:t.total,override:F().override.checked,items:cart.map(({perfume_id,size_ml,price,qty,gift})=>({perfume_id,size_ml,price,qty,gift}))}});
  cart=[];write(PK);saleId=crypto.randomUUID();$('saleForm').reset();F().courier.value=cfg.courier;m.textContent=`Saved ${r.receipt}: ${rs(r.total)}.`;m.append(el('button','View receipt',{type:'button',onclick:()=>window.Receipts.open('id',soldId)}));await load();drawSale()}
 catch(err){if(/already saved/.test(err.message)){cart=[];write(PK);saleId=crypto.randomUUID();drawSale();m.textContent=err.message+' Please check Recent Sales, then add any further items as a new sale.'}else m.textContent=err.message+' Please check Recent Sales before entering this sale again.'}
 busy=false;$('saveSale').disabled=false};

$('quoteBtn').onclick=()=>{const c=chosen('qpick'),ph=wa($('qphone').value);
 if(!cfg||!c||ph.length<11)return $('quoteMsg').textContent='Please choose a perfume and enter a complete phone number.';
 const policy=(cfg.quote_policy||'پرفیوم کی 10–14 گھنٹے lasting guarantee۔ 7 دن کے اندر مسئلہ رپورٹ کریں۔').trim();
 const tagline=(cfg.tagline||'ONE EMPIRE, MANY BRANDS FOR HIM AND HER').trim();
 const text=[
  'Assalam o Alaikum!',
  `*${c.p.name}* · ${c.s.size_ml}ml`,
  `Price: *${rs(c.s.price)}*`,
  '10–14 HOURS LASTING GUARANTEE',
  policy,
  c.p.url||'',
  '*THE CLOTHING EMPIRE*',
  tagline
 ].filter(Boolean).join('\n');
 $('quoteMsg').replaceChildren(el('a','Open WhatsApp and press Send',{href:`https://wa.me/${ph}?text=${encodeURIComponent(text)}`,target:'_blank',rel:'noopener',className:'btn'}))};
$('recentPeriod').onchange=()=>window.afterRender?.();
$('pickQ').oninput=()=>fill('pick','pickQ');$('qpickQ').oninput=()=>fill('qpick','qpickQ');

const methodRow=m=>{const d=el('fieldset');d.append(el('input','',{value:m.name,placeholder:'Method name',className:'mn',required:true}),el('textarea',m.details,{placeholder:'Account details and instructions',className:'md'}));
 const l=el('label','Enabled');l.prepend(el('input','',{type:'checkbox',checked:m.on,className:'mo'}));d.append(l);return d};
function fillSettings(){if(!cfg)return;const f=$('setForm').elements;
 for(const k of ['gift','instalment','courier','tax_rate','tax_label','low_stock','quote'])f[k].value=cfg[k]??'';
 f.quote_policy.value=cfg.quote_policy??'پرفیوم کی 10–14 گھنٹے lasting guarantee۔ پرفیوم کلیم 7 دن کے اندر کریں۔ خراب یا غلط آئٹم 48 گھنٹوں میں رپورٹ کریں۔';
 f.receipt_policy.value=cfg.receipt_policy??'خراب یا غلط آئٹم کی اطلاع 48 گھنٹوں میں تصاویر اور ان باکسنگ ویڈیو کے ساتھ دیں۔ پرفیوم کلیم 7 دن میں کریں۔ منظور شدہ ریفنڈ 5–7 کاروباری دنوں میں ادا ہوگا۔';
 f.receipt_footer.value=cfg.receipt_footer??'Delivery: orders are processed in 1–2 business days; delivery usually takes 2–5 business days after dispatch.';
 f.tagline.value=cfg.tagline??'ONE EMPIRE, MANY BRANDS FOR HIM AND HER';
 $('qrPreview').hidden=!cfg.payment_qr;if(cfg.payment_qr)$('qrPreview').src=cfg.payment_qr;
 $('methods').replaceChildren(...cfg.methods.map(methodRow))}
$('addMethod').onclick=()=>$('methods').append(methodRow({name:'',details:'',on:true}));
let paymentQr=cfg?.payment_qr||'';
$('qrUpload').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 try{const img=await createImageBitmap(file),side=420,c=document.createElement('canvas');c.width=side;c.height=side;
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,side,side);const scale=Math.min(side/img.width,side/img.height),w=img.width*scale,h=img.height*scale;
 x.drawImage(img,(side-w)/2,(side-h)/2,w,h);paymentQr=c.toDataURL('image/png');$('qrPreview').src=paymentQr;$('qrPreview').hidden=false;$('setMsg').textContent='QR preview is ready. Select Save settings to keep it.'}
 catch{$('setMsg').textContent='This QR image could not be read. Please use a clear PNG or JPG.'}};
$('removeQr').onclick=()=>{paymentQr='';$('qrPreview').removeAttribute('src');$('qrPreview').hidden=true;$('setMsg').textContent='QR will be removed when you save settings.'};
$('setForm').onsubmit=async e=>{e.preventDefault();const f=e.target.elements,d={...cfg,tax_label:f.tax_label.value,quote:f.quote.value,
  quote_policy:f.quote_policy.value.trim(),receipt_policy:f.receipt_policy.value.trim(),
  receipt_footer:f.receipt_footer.value.trim(),tagline:f.tagline.value.trim()||'ONE EMPIRE, MANY BRANDS FOR HIM AND HER',
  payment_qr:paymentQr};
 for(const k of ['gift','instalment','courier','tax_rate','low_stock'])d[k]=num(f[k].value);
 d.methods=[...$('methods').children].map(r=>({name:r.querySelector('.mn').value.trim(),details:r.querySelector('.md').value,on:r.querySelector('.mo').checked}));
 if(!d.methods.some(m=>m.on))return $('setMsg').textContent='Please keep at least one payment method enabled.';
 try{await api('/rest/v1/settings?id=eq.1',{data:d},'PATCH');$('setMsg').textContent='Your settings have been saved.';if(!cart.length)F().courier.value=d.courier;await load();window.EMPIRE_SETTINGS=cfg;paymentQr=cfg.payment_qr||''}catch(err){$('setMsg').textContent=err.message}};

window.afterLoad=async()=>{const first=!cfg;
 cfg=(await api('/rest/v1/settings?select=data&id=eq.1'))[0].data;window.EMPIRE_SETTINGS=cfg;paymentQr=cfg.payment_qr||'';
 const all=[];let page;do{page=await api('/rest/v1/sales?select=id,receipt,created_at,customer_name,total,status,voided_at,voided_by,void_reason,sale_items(qty,unit_price,unit_cost),payments(amount)&order=created_at.desc,id&limit=1000&offset='+all.length);all.push(...page)}while(page.length===1000);sales=all;
 if(first){F().courier.value=cfg.courier;fillSettings()}};
window.afterRender=()=>{
 fill('pick','pickQ');fill('qpick','qpickQ');
 const on=(cfg?.methods||[]).filter(m=>m.on),keep=F().method.value;F().method.replaceChildren(...on.map(m=>el('option',m.name,{value:m.name})));if(on.some(m=>m.name===keep))F().method.value=keep;
 drawSale();
 const activeSales=sales.filter(s=>s.status!=='void'),today=activeSales.filter(s=>day(s.created_at)===day(Date.now())),items=today.flatMap(s=>s.sale_items),due=s=>s.total-s.payments.reduce((a,p)=>a+Number(p.amount),0);
 const sizes=list.filter(p=>p.active!==false).flatMap(p=>p.perfume_sizes.map(s=>({p,s})));
 $('dSales').textContent=rs(today.reduce((a,s)=>a+Number(s.total),0));$('dOrders').textContent=today.length;
 $('dSold').textContent=items.reduce((a,i)=>a+i.qty,0);$('dDue').textContent=rs(activeSales.reduce((a,s)=>a+due(s),0));
 $('dPlans').textContent=activeSales.filter(s=>due(s)>0).length;$('dStock').textContent=sizes.reduce((a,x)=>a+(x.s.stock||0),0);
 $('dProfit').textContent=show?'Today’s item margin where cost is known (before discounts and charges): '+rs(items.reduce((a,i)=>a+(i.unit_cost==null?0:(i.unit_price-i.unit_cost)*i.qty),0)):'';
 const low=sizes.filter(x=>x.s.stock!=null&&x.s.stock<=num(cfg?.low_stock));
 $('low').replaceChildren(...low.map(x=>el('div',`${x.p.name} ${x.s.size_ml}ml: ${x.s.stock} left`)));if(!low.length)$('low').textContent='No low-stock sizes.';
 const period=$('recentPeriod')?.value||'30',now=Date.now(),cut=period==='today'?day(now):period==='all'?null:day(now-Number(period)*86400000);
 const visible=sales.filter(s=>!cut||(period==='today'?day(s.created_at)===cut:day(s.created_at)>=cut)),visibleActive=visible.filter(s=>s.status!=='void');
 $('rCount').textContent=visibleActive.length;$('rTotal').textContent=rs(visibleActive.reduce((a,s)=>a+Number(s.total),0));
 $('recent').replaceChildren(...visible.map(s=>{const row=el('article','',{className:'recent-sale'});
  const info=el('div','',{className:'recent-info'});info.append(el('b',s.receipt?.replace(/^TCE-(\d+)$/,`TCE-${new Date(s.created_at).getFullYear()}-$1`)||'Receipt',{className:'recent-number'}),el('span',s.customer_name||'Walk-in'),el('small',`${new Date(s.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'})} · ${rs(s.total)}`));
  if(s.status==='void')info.append(el('strong','VOIDED',{className:'void-tag'}),el('small',`Reason: ${s.void_reason||'Not recorded'}`));
  const actions=el('div','',{className:'recent-actions'});actions.append(el('button','View receipt',{type:'button',onclick:()=>window.Receipts.open('id',s.id||s.receipt)}));
  if(s.status==='completed')actions.append(el('button','Void sale',{type:'button',className:'void-action',onclick:()=>voidSale(s)}));
  row.append(info,actions);return row}));
 if(!sales.length)$('recent').textContent='No sales yet.';else if(!visible.length)$('recent').textContent='No sales in this period.'};

// Void Sale: reason is mandatory; the database performs stock restoration and status change atomically.
const voidDlg=document.createElement('dialog');
voidDlg.id='voidSaleDialog';
voidDlg.innerHTML=`<form id="voidSaleForm"><h2>Void sale</h2><p id="voidSaleIntro"></p>
<label>Reason for voiding<textarea id="voidSaleReason" rows="4" minlength="3" maxlength="500" required placeholder="Enter the reason (3–500 characters)"></textarea></label>
<p class="note">This action cannot be undone. Stock restoration will be recorded. Existing payment history will remain; no refund will be issued automatically.</p>
<div class="row"><button type="button" id="voidSaleCancel">Cancel</button><button class="primary" type="submit">Confirm void sale</button></div></form>`;
document.body.append(voidDlg);
const askVoidReason=s=>new Promise(resolve=>{
 const form=$('voidSaleForm'),reason=$('voidSaleReason');form.reset();$('voidSaleIntro').textContent=`Receipt ${s.receipt} will be marked as void.`;
 const done=()=>resolve(voidDlg.returnValue==='confirm'?reason.value.trim():null);
 voidDlg.addEventListener('close',done,{once:true});
 form.onsubmit=e=>{e.preventDefault();reason.value=reason.value.trim();if(form.reportValidity())voidDlg.close('confirm')};
 $('voidSaleCancel').onclick=()=>voidDlg.close('cancel');voidDlg.showModal();
});
async function voidSale(s){
 if(!s||s.status!=='completed'||!fresh||!navigator.onLine)return;
 const clean=await askVoidReason(s);
 if(clean===null)return;
 if(clean.length<3){alert('Void reason kam az kam 3 characters ka hona chahiye.');return}
 try{
  await api('/rest/v1/rpc/void_sale',{p:{sale_id:s.id,reason:clean}});
  await load();say(`${s.receipt} void ho gaya. Stock restore ho gaya; payment history mehfooz hai. Refund manually handle karein.`);
 }catch(e){alert('Sale void nahi hui: '+e.message+'\n\nKoi partial database change commit nahi hua.');}
}
addEventListener('hashchange',()=>{if(location.hash==='#settings')fillSettings()});
setInterval(()=>{if(!editing&&!busy&&!document.hidden&&navigator.onLine)load()},30000);
