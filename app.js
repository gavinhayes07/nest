const KEY='nest-v1',$=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),dt=s=>new Date(s+'T12:00'),today=()=>iso(new Date());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const money=c=>(c/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const sum=a=>a.reduce((t,x)=>t+x.amt,0);
const FREQ={w:'Weekly',b:'Every 2 weeks',m:'Monthly',q:'Quarterly',y:'Yearly',c:'Custom (every N days)'};
function occ(start,f,n,days){const d=dt(start);if(f=='w')d.setDate(d.getDate()+7*n);else if(f=='b')d.setDate(d.getDate()+14*n);else if(f=='c')d.setDate(d.getDate()+Math.max(1,days)*n);else{const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n*({m:1,q:3,y:12})[f]);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}return iso(d)}
function fresh(){const a=[['etf','Index Fund / ETF','invest','#7c4ddb',7000],['car','Car Fund','save','#2f7fe7',9000],['emg','Emergency Fund','save','#d9822b',9000],['house','House Fund','save','#0b8f63',9000]];
const first=new Date();while(first.getDay()!=1)first.setDate(first.getDate()+1);
return{inc:[],tx:[],moves:[],subs:[],skip:[],open:0,demo:false,backup:'',
cats:['Groceries','Gas','Restaurants','Entertainment','Bills','Shopping','Motorcycle Project','Gifts','Household','Personal','Miscellaneous'].map((name,i)=>({id:'c'+i,name})),
accts:a.map(([id,name,kind,color])=>({id,name,kind,color})),
plans:a.map(x=>({id:'p'+x[0],acct:x[0],amt:x[4],freq:'w',days:7,start:iso(first)}))}}
let S=fresh(),loadError=false;
try{const r=localStorage.getItem(KEY);if(r)S=JSON.parse(r)}catch(e){loadError=true}
function save(){if(loadError)return;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert('Could not save. Export a backup now.')}}
/* calculations */
const acct=id=>S.accts.find(a=>a.id==id);
const signed=m=>m.type=='wd'?-m.amt:m.amt;
const balance=id=>S.moves.filter(m=>m.acct==id).reduce((t,m)=>t+signed(m),0);
const total=(id,type)=>sum(S.moves.filter(m=>m.acct==id&&m.type==type));
/* interest and adjustments never touch spending money */
const allocated=(list,kind)=>list.filter(m=>(m.type=='dep'||m.type=='wd')&&(!kind||acct(m.acct).kind==kind)).reduce((t,m)=>t+signed(m),0);
const available=()=>S.open+sum(S.inc)-sum(S.tx)-allocated(S.moves);
function pending(until=today()){const out=[];for(const p of S.plans)for(let n=0;n<1000;n++){const d=occ(p.start,p.freq,n,p.days);if(d>until)break;const key=p.id+'|'+d;if(!S.skip.includes(key)&&!S.moves.some(m=>m.key==key))out.push({p,d,key,amt:p.amt})}return out.sort((a,b)=>a.d.localeCompare(b.d))}
function range(v,off){const d=dt(today());let a,b;if(v=='week'){d.setDate(d.getDate()-(d.getDay()+6)%7+7*off);a=iso(d);d.setDate(d.getDate()+6);b=iso(d)}else if(v=='month'){a=iso(new Date(d.getFullYear(),d.getMonth()+off,1,12));b=iso(new Date(d.getFullYear(),d.getMonth()+off+1,0,12))}else{a=(d.getFullYear()+off)+'-01-01';b=(d.getFullYear()+off)+'-12-31'}return[a,b]}
function stats([a,b]){const f=l=>l.filter(x=>x.date>=a&&x.date<=b);const r={inc:sum(f(S.inc)),exp:sum(f(S.tx)),sav:allocated(f(S.moves),'save'),inv:allocated(f(S.moves),'invest')};r.left=r.inc-r.exp-r.sav-r.inv;return r}
const yearly=s=>s.amt*({w:52,b:26,m:12,q:4,y:1})[s.freq];
/* forms: [key,label,type,options] */
function form(title,fields,vals,done,del){const d=$('#dlg');d.innerHTML=`<form><h2 style="margin-top:0">${esc(title)}</h2>${fields.map(([k,l,t,o])=>`<label>${l}${t=='select'?`<select name="${k}">${o.map(([v,n])=>`<option value="${v}" ${v==vals[k]?'selected':''}>${esc(n)}</option>`).join('')}</select>`:`<input name="${k}" ${t=='money'?'inputmode="decimal" placeholder="0.00" required':`type="${t||'text'}"`} ${t=='date'?'required':''} value="${esc(t=='money'&&vals[k]!=null?(vals[k]/100).toFixed(2):vals[k]??'')}">`}</label>`).join('')}<div class="btns"><button class="btn pri">Save</button><button type="button" class="btn" id="x">Cancel</button>${del?'<button type="button" class="btn" id="del" style="color:var(--spend)">Delete</button>':''}</div></form>`;
d.querySelector('form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));for(const[k,l,t]of fields)if(t=='money'){const n=Number(v[k].replace(/[$,\s]/g,''));if(!isFinite(n)||n<0||(n==0&&k=='amt'))return alert('Enter a valid amount.');v[k]=Math.round(n*100)}done(v);d.close();save();render()};
$('#x').onclick=()=>d.close();if(del)$('#del').onclick=()=>{if(confirm('Delete this?')){del();d.close();save();render()}};d.showModal()}
function edit(list,id,title,fields,defaults){const old=S[list].find(x=>x.id==id);form((old?'Edit ':'Add ')+title,fields,old||{date:today(),...defaults},v=>old?Object.assign(old,v):S[list].push({id:uid(),...defaults,...v}),old&&(()=>S[list]=S[list].filter(x=>x!=old)))}
const AMT=['amt','Amount','money'],DATE=['date','Date','date'],NOTE=['notes','Notes (optional)'];
const opts=l=>l.map(x=>[x.id,x.name]);
const addInc=id=>edit('inc',id,'income',[AMT,['source','Source'],['date','Date received','date'],NOTE]);
const addTx=id=>edit('tx',id,'expense',[AMT,['desc','Description'],['cat','Category','select',opts(S.cats)],DATE,NOTE],{cat:S.cats[0].id});
function addMove(type,id,a){const old=S.moves.find(m=>m.id==id);edit('moves',id,{dep:'deposit',wd:'withdrawal',int:'interest',adj:'adjustment'}[old?old.type:type],[['acct','Account','select',opts(S.accts)],(old?old.type:type)=='adj'?['amt','Change (use - to lower)','text']:AMT,DATE,NOTE],{type,acct:a||'car'});
if((old?old.type:type)=='adj'){const d=$('#dlg'),i=d.querySelector('[name=amt]');if(old)i.value=(old.amt/100).toFixed(2);const f=d.querySelector('form'),go=f.onsubmit;f.onsubmit=e=>{e.preventDefault();return adjust(f,old)}}}
function adjust(f,old){const v=Object.fromEntries(new FormData(f)),n=Math.round(Number(v.amt.replace(/[$,\s]/g,''))*100);if(!isFinite(n)||!n)return alert('Enter a non-zero amount.');old?Object.assign(old,v,{amt:n}):S.moves.push({id:uid(),type:'adj',...v,amt:n});$('#dlg').close();save();render()}
function setBalance(id){form('Set current balance',[['bal','What the account really holds','money']],{},v=>{const n=v.bal-balance(id);if(n)S.moves.push({id:uid(),type:'adj',acct:id,amt:n,date:today(),notes:'Set balance'})})}
function confirmPlan(key){const x=pending().find(y=>y.key==key);form('Confirm '+acct(x.p.acct).name,[AMT,['date','Date it moved','date']],{amt:x.amt,date:x.d},v=>S.moves.push({id:uid(),key,type:'dep',acct:x.p.acct,...v}))}
function skip(key){S.skip.push(key);save();render()}
function editPlan(id,a){edit('plans',id,'schedule',[AMT,['freq','Repeats','select',['w','b','m','c'].map(k=>[k,FREQ[k]])],['days','Days between (custom only)','number'],['start','First date','date']],{acct:a,freq:'w',days:7,start:today()})}
function editSub(id){const o=S.subs.find(s=>s.id==id);form((o?'Edit':'Add')+' subscription or bill',[['name','Name'],['amt','Cost','money'],['freq','Billed','select',['w','b','m','q','y'].map(k=>[k,FREQ[k]])],['next','Next payment','date'],['cat','Category','select',opts(S.cats)],['active','Status','select',[['1','Active'],['0','Canceled']]]],o||{freq:'m',next:today(),cat:'c4',active:'1'},v=>{if(!o||o.next!=v.next||o.freq!=v.freq){v.anchor=v.next;v.n=0}o?Object.assign(o,v):S.subs.push({id:uid(),...v})},o&&(()=>S.subs=S.subs.filter(s=>s!=o)))}
function paid(id){const s=S.subs.find(x=>x.id==id);form('Record payment: '+s.name,[AMT,DATE],{amt:s.amt,date:today()},v=>{S.tx.push({id:uid(),desc:s.name,cat:s.cat,...v});s.next=occ(s.anchor,s.freq,++s.n)})}
function editCat(id){const c=S.cats.find(x=>x.id==id);form(c?'Rename category':'New category',[['name','Name']],c||{},v=>{if(v.name.trim())c?c.name=v.name:S.cats.push({id:uid(),name:v.name})},c&&c.id!='c10'&&(()=>{[...S.tx,...S.subs].forEach(t=>{if(t.cat==id)t.cat='c10'});S.cats=S.cats.filter(x=>x!=c)}))}
function quick(){const d=$('#dlg');d.innerHTML=`<h2 style="margin-top:0">Add</h2>${actions()}<button class="btn" onclick="dlg.close()">Close</button>`;d.showModal()}
const actions=()=>`<div class="btns" onclick="dlg.open&&dlg.close()"><button class="btn pri" onclick="setTimeout(addTx)">Add expense</button><button class="btn pri" onclick="setTimeout(addInc)">Add income</button><button class="btn" onclick="setTimeout(()=>addMove('dep'))">Add savings deposit</button><button class="btn" onclick="setTimeout(()=>addMove('wd'))">Add withdrawal</button></div>`;
/* views */
let tab='home',view='month',off=0,sel='';
const go=(t,a='')=>{tab=t;sel=a;off=0;render();scrollTo(0,0)};
const row=(a,b,v,click,color)=>`<button class="row" onclick="${click}"><span>${esc(a)}<br><small>${esc(b)}</small></span><span class="num" style="color:${color||'inherit'}">${v}</span></button>`;
const list=(a,empty)=>`<div class="list">${a.join('')||`<small>${empty}</small>`}</div>`;
const stat=(l,v,c)=>`<div class="card"><small>${l}</small><div class="num" style="color:var(--${c})">${money(v)}</div></div>`;
const nice=d=>dt(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
function rows(a){return a.sort((x,y)=>y.date.localeCompare(x.date)).slice(0,sel=='all'?1e6:40).map(x=>x.type?row(`${{dep:'Deposit',wd:'Withdrawal',int:'Interest',adj:'Adjustment'}[x.type]}: ${acct(x.acct).name}`,nice(x.date)+(x.notes?', '+x.notes:''),money(signed(x)),`addMove('${x.type}','${x.id}')`,'var(--save)'):x.desc!==undefined?row(x.desc||'Expense',nice(x.date)+', '+(S.cats.find(c=>c.id==x.cat)||{}).name,'-'+money(x.amt),`addTx('${x.id}')`,'var(--spend)'):row(x.source||'Income',nice(x.date),'+'+money(x.amt),`addInc('${x.id}')`,'var(--blue)'))}
function due(until){return pending(until).slice(0,24).map(x=>`<div class="row"><span>${esc(acct(x.p.acct).name)}<br><small>${x.d>today()?'Planned':'Waiting to confirm'}, ${nice(x.d)}</small></span><span><b class="num">${money(x.amt)}</b><br>${x.d<=today()?`<button class="btn pri" onclick="confirmPlan('${x.key}')">Confirm</button> <button class="btn" onclick="skip('${x.key}')">Skip</button>`:''}</span></div>`)}
const later=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
const subRows=a=>a.sort((x,y)=>x.next.localeCompare(y.next)).map(s=>`<div class="row"><button style="text-align:left" onclick="editSub('${s.id}')">${esc(s.name)}<br><small>${FREQ[s.freq]}, ${esc((S.cats.find(c=>c.id==s.cat)||{}).name)}, ${s.active=='1'?(s.next<today()?'overdue ':'next ')+nice(s.next):'canceled'}</small></button><span><b class="num">${money(s.amt)}</b> ${s.active=='1'?`<button class="btn" onclick="paid('${s.id}')">Paid</button>`:''}</span></div>`);
const cards=()=>`<div class="grid">${S.accts.map(a=>`<button class="card" style="--c:${a.color}" onclick="go('savings','${a.id}')"><small>${a.name}${a.kind=='invest'?' (contributed)':''}</small><div class="num">${money(balance(a.id))}</div></button>`).join('')}</div>`;
function period(){const r=range(view,off),s=stats(r),base=Math.max(s.inc,s.exp+s.sav+s.inv)||1;
return `<div class="btns">${['week','month','year'].map(v=>`<button class="btn ${view==v?'on':''}" onclick="view='${v}';off=0;render()">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}<button class="btn" aria-label="Previous" onclick="off--;render()">‹</button><button class="btn" aria-label="Next" onclick="off++;render()">›</button></div><small>${nice(r[0])} to ${nice(r[1])}</small>
<div class="bar">${[[s.exp,'spend'],[s.sav,'save'],[s.inv,'inv'],[s.left,'blue']].map(([v,c])=>`<i style="width:${Math.max(0,v)/base*100}%;background:var(--${c})"></i>`).join('')}</div>
<div class="grid">${stat('Income',s.inc,'ink')}${stat('Regular expenses',s.exp,'spend')}${stat('Savings contributions',s.sav,'save')}${stat('Investment contributions',s.inv,'inv')}${stat('Left to spend this period',s.left,'blue')}</div>`}
const V={
home(){const av=available(),wait=sum(pending());return `${S.demo?'<button class="btn" onclick="clearDemo()">Showing sample data. Tap to remove it</button>':''}<div class="hero"><small>Available to spend</small><div class="num">${money(av)}</div><small>${wait?`${money(wait)} in savings waiting to be confirmed. After those: ${money(av-wait)}`:'Money set aside in savings is already taken out.'}</small></div>${actions()}
${period()}<h2>Set aside: ${money(S.accts.reduce((t,a)=>a.kind=='save'?t+balance(a.id):t,0))} in savings accounts</h2>${cards()}
<h2>Coming up</h2>${list([...subRows(S.subs.filter(s=>s.active=='1'&&s.next<=later(30))),...due(later(7))],'Nothing due soon.')}
<h2>Recent activity</h2>${list(rows([...S.inc,...S.tx,...S.moves]).slice(0,6),'Start by adding your paycheck.')}`},
transactions(){return `<h1>Transactions</h1>${actions()}${list(rows([...S.inc,...S.tx,...S.moves]),'No transactions yet.')}<div class="btns"><button class="btn" onclick="go('transactions','all')">Show all</button></div>`},
savings(){const a=acct(sel);if(!a)return `<h1>Savings accounts</h1>${cards()}<h2>Planned contributions</h2>${list(due(later(7)),'Nothing waiting.')}`;
const mv=(t,l)=>`<button class="btn" onclick="addMove('${t}','','${a.id}')">${l}</button>`;
return `<button class="on" onclick="go('savings')">‹ All accounts</button><h1>${a.name}</h1><div class="grid">${stat(a.kind=='invest'?'Total contributed':'Balance',balance(a.id),'ink')}${stat('Deposited',total(a.id,'dep'),'save')}${stat('Withdrawn',total(a.id,'wd'),'spend')}${a.kind=='save'?stat('Interest earned',total(a.id,'int'),'blue'):''}</div>
<div class="btns">${mv('dep','Deposit')}${mv('wd','Withdraw')}${a.kind=='save'?mv('int','Add interest'):''}${mv('adj','Adjust')}<button class="btn" onclick="setBalance('${a.id}')">Set current balance</button></div>
<h2>Recurring schedule</h2>${list(S.plans.filter(p=>p.acct==a.id).map(p=>row(FREQ[p.freq],'Starting '+nice(p.start),money(p.amt),`editPlan('${p.id}')`)),'No schedule.')}<div class="btns"><button class="btn" onclick="editPlan('','${a.id}')">Add schedule</button></div><h2>History</h2>${list(rows(S.moves.filter(m=>m.acct==a.id)),'Nothing recorded yet.')}`},
subscriptions(){const on=S.subs.filter(s=>s.active=='1'),y=on.reduce((t,s)=>t+yearly(s),0);return `<h1>Subscriptions and bills</h1><div class="grid">${stat('Per month',Math.round(y/12),'ink')}${stat('Per year',y,'ink')}</div><div class="btns"><button class="btn pri" onclick="editSub()">Add subscription</button></div>${list(subRows([...S.subs]),'Add Cinemark, streaming, the gym and other bills.')}`},
budget(){const r=range(view,off),ex=S.tx.filter(t=>t.date>=r[0]&&t.date<=r[1]),all=sum(ex)||1,planned=sum(S.plans.flatMap(p=>{const o=[];for(let n=0;n<1000;n++){const d=occ(p.start,p.freq,n,p.days);if(d>r[1])break;if(d>=r[0])o.push(p)}return o}));
const months=[-5,-4,-3,-2,-1,0].map(i=>{const m=range('month',i);return{...stats(m),n:dt(m[0]).toLocaleString('en-US',{month:'short'})}}),max=Math.max(1,...months.flatMap(m=>[m.inc,m.exp]));
return `<h1>Budget</h1>${period()}<p><small>Scheduled savings and investing in this period: ${money(planned)}</small></p><h2>Spending by category</h2>${list(S.cats.map(c=>({c,v:sum(ex.filter(t=>t.cat==c.id))})).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>`<div style="padding:6px 0">${esc(x.c.name)} <b class="num">${money(x.v)}</b><div class="bar" style="height:8px"><i style="width:${x.v/all*100}%;background:var(--spend)"></i></div></div>`),'No spending in this period.')}
<h2>Six months: income (blue) and expenses (red)</h2><div class="card chart">${months.map(m=>`<div title="${money(m.inc)} in, ${money(m.exp)} out"><i style="height:${m.inc/max*90}px;background:var(--blue)"></i><i style="height:${m.exp/max*90}px;background:var(--spend)"></i><br><small>${m.n}</small></div>`).join('')}</div>`},
settings(){return `<h1>Settings</h1><h2>Starting spending money</h2>${list([row('Cash you already have to spend','Not counted as income',money(S.open),'setOpen()')],'')}
<h2>Categories</h2>${list(S.cats.map(c=>row(c.name,'',' ›',`editCat('${c.id}')`)),'')}<div class="btns"><button class="btn" onclick="editCat()">New category</button></div>
<h2>Backup</h2><small>Data lives only on this device. Last backup: ${S.backup?nice(S.backup):'never'}. Save the file to iCloud Drive.</small><div class="btns"><button class="btn pri" onclick="backup()">Back up</button><label class="btn" style="margin:0;color:var(--ink)">Restore<input type="file" accept=".json,application/json" hidden onchange="restore(this.files[0])"></label><button class="btn" onclick="csv()">Export CSV</button></div>
<h2>Data</h2><div class="btns">${S.demo?'<button class="btn" onclick="clearDemo()">Remove sample data</button>':(S.inc.length+S.tx.length+S.moves.length+S.subs.length?'':'<button class="btn" onclick="demo()">Try sample data</button>')}<button class="btn" onclick="if(confirm('Erase everything on this device?')){S=fresh();save();go('home')}">Erase everything</button></div>`}};
function setOpen(){form('Starting spending money',[['open','Amount','money']],S,v=>S.open=v.open)}
function demo(){const d=today();S.demo=true;S.inc=[{id:'d1',amt:100000,source:'Sample paycheck',date:d}];S.tx=[['Groceries',12500,'c0'],['Gas',4500,'c1'],['Electric bill',13000,'c4']].map(([desc,amt,cat],i)=>({id:'t'+i,desc,amt,cat,date:d}));S.moves=S.plans.map(p=>({id:'m'+p.acct,type:'dep',acct:p.acct,amt:p.amt,date:d}));S.subs=[{id:'s1',name:'Cinemark (sample)',amt:1099,freq:'m',next:later(5),anchor:later(5),n:0,cat:'c3',active:'1'}];save();go('home')}
function clearDemo(){if(confirm('Remove sample data and anything added while trying it?')){S=fresh();save();go('home')}}
async function file(name,text,type){const f=new File([text],name,{type});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){return false}}const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();return true}
async function backup(){if(await file('nest-backup-'+today()+'.json',JSON.stringify(S),'application/json')){S.backup=today();save();render()}}
async function restore(f){if(!f)return;try{const d=JSON.parse(await f.text());if(!['inc','tx','moves','subs','plans','cats','accts','skip'].every(k=>Array.isArray(d[k])))throw 0;if(confirm('Replace all current data with this backup?')){S=d;loadError=false;save();go('home')}}catch(e){alert('That is not a Nest backup file.')}}
function csv(){const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s)&&isNaN(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};const rows=[['Date','Type','Name','Amount'],...S.inc.map(x=>[x.date,'Income',x.source,x.amt/100]),...S.tx.map(x=>[x.date,'Expense',x.desc,x.amt/100]),...S.moves.map(x=>[x.date,x.type,acct(x.acct).name,signed(x)/100])];file('nest.csv',rows.map(r=>r.map(q).join(',')).join('\n'),'text/csv')}
function render(){$('#app').innerHTML=(loadError?'<p>Saved data could not be read. Restore a backup in Settings. Nothing is being overwritten.</p>':'')+V[tab]();
$('#nav').innerHTML=[['home','⌂','Home'],['transactions','⇄','Activity'],['savings','◎','Savings'],['add','＋','Add'],['subscriptions','↻','Subs'],['budget','◔','Budget'],['settings','⚙','Settings']].map(([k,i,l])=>`<button class="${tab==k||k=='add'?'on':''}" onclick="${k=='add'?'quick()':`go('${k}')`}"><b>${i}</b>${l}</button>`).join('')}
render();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('#dlg').open)render()});
