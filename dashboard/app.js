(()=>{
'use strict';
let D=document,keysOf=Object.keys,entries=Object.entries,$=id=>D.getElementById(id),E=window.AtlasEngine,S=window.SNAPSHOT,L=E.buildLedger(S);
let R=L.ranked,tiers=E.TIERS,N=R.length,M=L.model,Z=M.status,V=M.m3,LC=L.laneCounts,A=M.audit,G=L.gradeCounts,B=E.toBoard(L),fp=E.boardFingerprint(B);
let {max,min,exp,floor,round,abs,log1p,log10,sqrt}=Math,by=new Map(R.map(r=>[r.slug,r])),val=E.fmtCompact,usd=E.fmtUsd;
let esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let dec=(x,d=2)=>x.toFixed(d),pct=(v,d=1)=>dec(100*v,d)+'%',mul=x=>'×'+dec(x),sign=x=>x>0?'+':'',cash=(x,d=0)=>sign(x)+usd(x,d);
let growth=({change7d:g})=>g==null?'n/a':abs(g)<.05?'≈0%':sign(g)+dec(g,1)+'%';
let age=r=>r.yrs==null?'Unknown':r.yrs<.25?round(r.yrs*365)+'d':dec(r.yrs,1)+'y';
let tag=k=>(c,s)=>`<${k} class="${c}">${s}</${k}>`,span=tag('span'),div=tag('div');
let sub=s=>`<small>${s}</small>`,ink=(v,s=cash(v))=>span(v>=0?'pos':'neg',s);
let btn=(a,s,v='',c='')=>`<button data-act="${a}" data-v="${esc(v)}" class="${c}">${s}</button>`;
let detail=r=>btn('p',esc(r.name),r.slug,'pn'),label=r=>span('grade '+r.farm.label,r.farm.label);
let row=(a,c='',id='')=>`<tr class="${c}" ${id?'data-act=p data-v="'+esc(id)+'"':''}><td>${a.join('<td>')}`;
let table=(h,b)=>div('scroll',`<table><thead><tr><th>${h.join('<th>')}<tbody>${b}</table>`);
let title=t=>`<h3>${t}</h3>`,note=t=>`<p class=note>${t}</p>`;
let lanes={WATCH:'Watchlist',EARLY:'Early',OFFLIST:'Off-list'};
let opt={lane:entries(lanes),cat:distinct(r=>r.category),chain:distinct(r=>r.chains),cls:distinct(r=>r.playbook.cls),tvl:[['s','Under $10M'],['m','$10–50M'],['l','$50–500M'],['xl','$500M+']]};
function distinct(f){return [...new Set(R.flatMap(f))].sort().map(x=>[x,x]);}
let base={s:'rank',d:'asc',q:'',grade:'',p:'',c:[],amount:10000},st;
function reset(){st={...base}}
function read(){
let h=new URLSearchParams(location.hash.slice(1));
reset();
st.c=[...new Set((h.get('c')||'').split(','))].filter(s=>by.has(s)).slice(0,3);
if(by.has(h.get('p')))st.p=h.get('p');
if(keys.includes(h.get('s')))st.s=h.get('s');
if(h.get('d')==='desc')st.d='desc';
if(Object.hasOwn(G,h.get('grade')))st.grade=h.get('grade');
for(let k in opt)if(opt[k].some(a=>a[0]===h.get(k)))st[k]=h.get(k);
if(tiers.includes(+h.get('amount')))st.amount=+h.get('amount');
st.equal=h.get('equal')==='true';st.q=h.get('q')||'';st.wide=h.get('wide')==='true'||st.s==='peer';
}
function save(){
let h=new URLSearchParams;
for(let k in st)if(k!=='all'&&st[k]&&String(st[k])!==String(base[k]??''))h.set(k,st[k]);
try{history.replaceState(null,'',location.pathname+location.search+(h.size?'#'+h:''));}catch{}
}
function selfTests(){
let union=R.concat(L.notRanked),ids=new Set(union.map(r=>r.slug));
return [
['Full board checksum '+fp,fp===window.BOARD_FINGERPRINT],
['Unique lanes',ids.size===union.length&&ids.size===S.protocols.length&&S.protocols.every(p=>ids.has(p.slug))],
['Watchlist coverage',S.watchlist.every(s=>by.get(s)?.onWatchlist)],
['No token leaks',S.protocols.every(p=>!by.has(p.slug)||p.symbol==null&&p.gecko_id==null&&!(p.mcap_usd>0))],
['Flags withheld',R.every(r=>(!r.infra&&!r.warning)||(r.onWatchlist&&r.warning&&r.farm.label==='SKIP'))],
['Rank order',B.every((r,i)=>r.rank===i+1&&r.implied_value_usd>0&&(!i||r.implied_value_usd<=B[i-1].implied_value_usd))],
['Prices from factors',R.every(r=>E.whatIf(L,r)===r.implied&&round(Object.values(r.waterfall).reduce((a,b)=>a*b))===r.implied)],
['Plans reconcile',R.every(r=>{let t=r.farm.tier;return abs(r.plan.totalCashUsd-t.fees-t.carry)<1e-8&&r.plan.totalMin===t.hours*60&&r.plan.totalTx===t.tx;})],
['Both placebos rejected',M.allPlacebosRejected],
['Status vs prevalence',Z.brier<Z.base],
['Screen reconciles',screened.every(p=>by.has(p.slug)!==blocked.includes(p))&&screened.length-blocked.length===LC.WATCH+LC.OFFLIST]
];
}

let {raw,large,screened,blocked}=E.screenPool(L.items,S.floor_usd);
let checks=selfTests(),pass=checks.filter(c=>c[1]).length,flags=R.filter(r=>r.warning);
let sumTVL=val(blocked.reduce((s,p)=>s+p.tvl,0));
function screening(list,mini=false){
return table(['TVL #','Protocol','TVL',mini?'Product type':'Category',...(mini?[]:['Decision']),'Value rank'],list.map((p,i)=>{
let r=by.get(p.slug);
return row([i+1,r?detail(r):'<b>'+esc(p.name)+'</b>',val(p.tvl),esc(p.category),...(mini?[]:[esc(p.whyNotRanked||r.warning||lanes[p.lane])]),r?'<b>#'+r.rank+'</b>':span('neg','Excluded')],r?'marked':'');
}).join(''));
}
function cover(){
$('date').textContent='DefiLlama  /  '+L.asOf+'  ·  Offline';
$('tools').innerHTML=btn('plot','Plot')+btn('excluded','Exclusions')+btn('method','Method & tests');
let overview=`<div class=line><h2>${blocked.length} of ${screened.length} set aside</h2>${btn('audit','Inspect all '+screened.length,'','plain push')}</div>
<p>${large.length} rows ≥ $50M lack token data. Remove ${large.length-screened.length} exchanges or custodians. Of the rest, <b>${screened.length-blocked.length} rank</b> and <b class=neg>${sumTVL} TVL</b> is set aside.</p>
<button id=more aria-expanded=false>${N} candidates · Show evidence</button>
${screening(screened.slice(0,6),true)}
${note('Bridges and staking receipts get no plan. '+btn('screen','Raw top 20','','plain'))}`;
let evidence=`<h2>${LC.WATCH}/${S.watchlist.length} watchlist · ${N} ranked by value</h2>
${div('strip',[LC.TOKEN,L.excludedNoToken.length,N].map(v=>`<i style="flex:${v}"></i>`).join(''))}
<div class=key><b>${LC.TOKEN} with token data</b><b>${L.excludedNoToken.length} set aside</b><b>${N} ranked</b></div>
<p>${L.totalProtocols} checked · ${LC.OFFLIST} more at $50M+ · ${LC.EARLY} early below $50M</p>
<h3>Implied market cap if issued</h3>
Weighted ridge · ${M.nComps} peers · TVL, 7d, age, sector and chains
${div('measures',[
['Median miss',mul(V.wfMed),mul(M.ladder[1].wfMed)+' TVL alone'],
['80% band · core',pct(V.oot80),V.runs.filter(r=>abs(r.e)<=r.w).length+' of '+V.runs.length+' held out'],
['Token status Brier',dec(Z.brier,3),dec(Z.base,3)+' base · '+dec(Z.auc,3)+' AUC']
].map(a=>div('',a[0]+'<strong>'+a[1]+'</strong>'+sub(a[2]))).join(''))}
${note('Age split · P90 '+mul(V.tail)+' · Worst '+mul(V.worst)+' · Status ≠ launch odds.')}
${note(`Untrimmed test · 80% band hits ${A.hits('old')} → <b>${A.hits('w')}/${A.runs.length}</b> with wider calibration.`)}`;
$('overview').innerHTML=div('',overview)+div('',evidence);
$('more').onclick=e=>{
let on=$('overview').classList.toggle('open'),b=e.target;
b.textContent=on?'Hide evidence':'Show evidence';b.ariaExpanded=on;
};
$('checks').className=pass<checks.length?'bad':'';
$('checks').innerHTML=btn('method',`<b>${pass}/${checks.length} checks</b> · board.json ${fp} · ${N} values rechecked · ${R.filter(r=>r.hasTok).length}/${LC.TOKEN} token records ranked`,'','plain')+
span('',`Withheld · ${flags.map(p=>detail(p)+' ('+esc(p.infra?p.category:'brand match')+')').join(' · ')}`);
$('foot').innerHTML=`<span>Missing data ≠ no token.</span><span>ATLAS v4.1 / ${L.totalProtocols} records  /  USD</span>`;
}
let reprice=(r,t)=>r.refits.map(x=>t.gross*x/r.implied-t.cost);
let funded=R.filter(r=>r.farm.tier.base>0),stable=funded.filter(r=>min(...reprice(r,r.farm.tier))>0);
let equal=t=>t.pool/1e4-t.cost;
let tier=r=>st.equal?r.farm.flat:r.farm.tier,need=t=>st.equal?1e4*E.PRESETS.base.poolPct*t.cost/t.pool:t.breakEvenPool,netOf=t=>st.equal?equal(t):t.base;
let getters={rank:r=>r.rank,name:r=>r.name,tvl:r=>r.tvl,change:r=>r.change7d,age:r=>r.yrs,peer:r=>r.peer,implied:r=>r.implied,be:r=>need(tier(r)),net:r=>netOf(tier(r))};
let keys=keysOf(getters);
function filtered(){
let q=st.q.toLowerCase().trim(),get=getters[st.s];
return R.filter(r=>(!st.grade||r.farm.label===st.grade)&&(!st.lane||st.lane===r.lane)&&(!st.cls||r.playbook.cls===st.cls)&&(!st.cat||st.cat===r.category)&&(!st.chain||r.chains.includes(st.chain))&&(!st.tvl||st.tvl===(r.tvl<1e7?'s':r.tvl<5e7?'m':r.tvl<5e8?'l':'xl'))&&(r.name+' '+r.slug+' '+r.category).toLowerCase().includes(q)).sort((a,b)=>{
let x=get(a),y=get(b);if(x==null||y==null)return (x==null)-(y==null);
return(st.d==='asc'?1:-1)*(typeof x==='string'?x.localeCompare(y):x-y)||a.rank-b.rank;
});
}
function controls(){
$('board').classList.toggle('slim',!st.wide);
let trials=R.flatMap(r=>r.farm.ladder.map(t=>[r,t.base])),survive=trials.filter(([,t])=>t.bear>=0);
$('insight').innerHTML=`<b>${stable.length}/${funded.length} stay net positive in both refits</b> · 40% payout ${survive.length}/${trials.length} · ${survive.map(([r,t])=>btn('case',esc(r.name),r.slug,'pn')+' '+ink(t.bear)+' on '+usd(t.C)).join(', ')} · Low cap · ${trials.filter(([,t])=>t.lowNet>=0).length}/${trials.length}`;
$('bar').innerHTML='<h2>Value ranking</h2>'+div('tabs line',['',...keysOf(G).filter(k=>G[k])].map(k=>btn('grade',(k||'All')+' '+(k?G[k]:N),k,st.grade===k?'on':'')).join(''))+span('push',btn('sort','Lowest break-even','be','plain')+btn('split',st.equal?'Use pro rata':'Try equal split')+btn('wide',st.wide?'Compact':'Chain & net/h')+btn('csv','CSV')+btn('json','JSON'));
let select=(k,t)=>`<select data-set="${k}" aria-label="${t}"><option value="">${t}</option>${opt[k].map(([v,s])=>`<option value="${esc(v)}" ${st[k]===v?'selected':''}>${esc(s)}</option>`).join('')}</select>`;
$('controls').innerHTML=`<input type=search data-set=q aria-label="Search" placeholder="Name or category" value="${esc(st.q)}">`+select('lane','All sources')+select('cat','Category')+select('chain','Chain')+select('tvl','TVL')+select('cls','Strategy')+btn('reset','Reset','','plain')+span('push','Compare up to 3');
}
function results(){
let list=filtered(),shown=st.all?list:list.slice(0,st.c.length?5:7),dir=st.d==='asc'?'ascending':'descending';
let heads=['Rank','Protocol','TVL','7d','Age','Status score','Implied value',st.equal?'Equal pool':'Break-even pool',st.equal?'Equal / 10k':'Plan net at 1×'];
let head=keys.map((k,i)=>`<th scope=col ${st.s===k?'aria-sort="'+dir+'"':''}>${btn('sort',heads[i],k,'plain')}</th>`).join('');
let body=shown.map(r=>{
let t=tier(r),{slug:id,rankInterval:ri}=r;
let pick=`<input type=checkbox aria-label="Compare ${esc(r.name)}" data-act=pick data-v="${id}" ${st.c.includes(id)?'checked':''}>`;
let name=detail(r)+sub(span(r.lane,lanes[r.lane])+' · '+esc(r.category)+(r.support?'':span('neg',' · No sector peer'))+(st.wide?' · '+esc(r.chainInfo.chain):'')+(r.warning?' · Review':''));
let peer=r.peer==null?'Excluded':`<meter min=0 max=1 value="${r.peer}"></meter> ${pct(r.peer,0)}`;
let implied=`<div class=price><i style="width:${pct(r.implied/R[0].implied)}"></i><b>${val(r.implied)}</b>${sub(val(r.p10)+' – '+val(r.p90))}</div>`;
return row([pick,'<b>'+r.rank+'</b>'+sub(ri.p10+'–'+ri.p90),name,val(r.tvl),r.change7d==null?'n/a':ink(r.change7d,growth(r)),age(r),peer,implied,pct(need(t))+sub(usd(t.C)+' tier'),label(r)+' '+ink(netOf(t))+(st.wide?sub(cash(netOf(t)/t.hours)+'/h net'):'')],st.c.includes(id)?'marked':'',id);
}).join('');
$('results').innerHTML=`<table class=board><thead><tr><th scope=col><span class=sr>Compare</span></th>${head}</tr></thead><tbody>${body||'<tr><td colspan="10">No matches. Reset filters.</td></tr>'}</tbody></table>`;
$('end').innerHTML=`<b>${shown.length} of ${list.length} results</b>`+(shown.length<list.length||st.all?btn('all',st.all?'Show fewer':'Show all '+list.length):'')+span('push','80% bands · Rank P10–90, 200 refits · Pro rata grades · 10% less 30% · 12 weeks · 5%/yr');
$('announce').textContent=list.length+' results, sorted by '+st.s+' '+dir;
}
function compare(){
let area=$('compare');area.hidden=!st.c.length;$('insight').hidden=$('overview').hidden=!area.hidden;
if(area.hidden){area.innerHTML='';return;}
let rr=st.c.map(s=>by.get(s));
area.innerHTML=div('line','<h2>Compare at equal capital</h2>'+tiers.map(v=>btn('amount',usd(v),v,v===st.amount?'on':'')).join('')+btn('clear','Clear comparison','','push'))+
table(['Protocol','Network','Cost','No payout','40% payout','1× net','Pool needed','Low net','Equal / 10k','Max people','Cheapest equal'],rr.map(r=>{
let t=E.farmTier(r,st.amount);return row([detail(r)+sub(r.warning?'Review':r.playbook.cls+' · '+dec(t.hours,1)+' hours'),esc(r.chainInfo.chain),usd(t.cost),ink(-t.cost),ink(t.bear),ink(t.base),pct(t.breakEvenPool),ink(t.lowNet),ink(equal(t)),E.fmtNum(t.limit),ink(equal(r.farm.flat))+sub(usd(r.farm.flat.C)+' tier')]);
}).join(''))+title('40% by tier · Plan under three models')+
table(['Protocol','Peers',...tiers.map(c=>usd(c)),'Plan','40%','100%','All peers','No sector/chains'],rr.map(r=>{
let t=r.farm.tier;
return row([esc(r.name),r.support||span('neg','None'),...r.farm.ladder.map(a=>ink(a.base.bear)),usd(t.C),ink(t.bear),ink(t.base),...reprice(r,t).map(v=>ink(v))]);
}).join(''))+note('Final two columns show full payout at plan size. Check terms.');
}
let sheet=$('sheet');
function openSheet(name,meta,html){
sheet.innerHTML=div('line dh',`<h2 id=title>${name}</h2>${span('meta',meta)}<form method=dialog class=push><button autofocus>Close</button></form>`)+html;
if(!sheet.open)sheet.showModal();
sheet.scrollTop=0;
}
function detailView(r,floor=''){
let f=E.gradeFarm(r,+floor),t=f.tier,ci=r.chainInfo,w=r.waterfall;
r={...r,farm:f};
if(t)r.plan=E.buildFarmSteps(r);
let top=div('line facts',[
['TVL',val(r.tvl)],['7d change',growth(r)],['Listing age',age(r)],['Status score',r.peer==null?'Excluded':pct(r.peer)],['Implied value',val(r.implied)],['80% value band',val(r.p10)+' – '+val(r.p90)],['Rank P10–90',r.rankInterval.p10+' – '+r.rankInterval.p90]
].map(([k,v])=>div('',k+'<strong>'+v+'</strong>')).join(''));
let walk=title('From peers to value')+div('walk',entries(w).map(([k,v],i)=>div('',k+sub(i?'×'+dec(v,3):val(v)))).join('')+div('','Result'+sub(usd(r.implied))))+
note((r.others.length?'Shared by TVL with '+r.others.map(o=>esc(o.name)).join(', ')+'. ':'')+(r.extrapolated?'TVL outside the fitted range. ':'')+(r.support?'Sector peers '+r.support+'. ':'<b>No sector peers.</b> '+(w.TVL>1?'Half log TVL effect. Full slope gives '+val(r.fullSize)+'. ':'Extrapolated. '))+'Sector includes chains. ±5 pp halves calm. Missing 7d → 0, age → median.')+
note('Drop one family · '+r.dropRange.map(val).join(' – ')+'. Wide 80% · '+[1,-1].map(i=>val(r.implied/exp(i*A.band))).join(' – '))+
(t?table(['Refit','Cap','Plan net'],reprice(r,t).map((n,i)=>row([i?'No sector or chains':'All '+M.nAll+' peers',val(r.refits[i]),ink(n)])).join('')):'')+title('Nearest peers')+table(['Peer','TVL','Cap','Held out','Miss'],r.nearestComps.map(p=>row([esc(p.name),val(p.tvl),val(p.mcap),val(p.heldValue),mul(max(p.mcap/p.heldValue,p.heldValue/p.mcap))])).join(''))+
title('Term sensitivity')+table(['Ridge term','Coefficient','90% bootstrap interval','WF without term'],M.coef.map(([b,lo,hi],i)=>row([['Log TVL','7d change','Maturity','7d calm'][i],dec(b,3),dec(lo,3)+' to '+dec(hi,3),'×'+dec(M.ablation[i].wfGeom,5)])).join(''))+
note('Only TVL excludes zero. Geom. miss ×'+dec(V.wfGeom,5)+' with all terms, '+mul(M.ablation[5].wfGeom)+' without 7d. Both placebos lose.');
let ladder=title('Pro rata vs. 10k equal shares')+
div('line',`<label>Minimum $ <input type=number id=floor min=0 step=.01 placeholder="Unknown" value="${esc(floor)}"></label>`+btn('minimum','Apply')+sub('Detail only'))+
table(['Capital','Fees','Carry','Time','Total','Pool','Pro rata','Equal','Pass'],f.ladder.map(a=>{
if(a.C<+floor)return row([usd(a.C),span('neg','Below min'),...Array(7).fill('-')]);
let u=a.base;return row([usd(a.C),usd(u.fees,2),usd(u.carry,2),usd(u.timeCost,2),usd(u.cost,2),pct(u.breakEvenPool),ink(u.base),ink(equal(u)),a.passes.length+'/3'],a.C===t?.C?'marked':'');
}).join(''))+
note('12 weeks · 5% carry/yr · $25/h · 10% pool less 30%. '+esc(ci.chain)+' at '+usd(ci.txUsd,2)+'/tx · lowest of '+r.chains.length+' chains.');
let info=`#${r.rank} · ${lanes[r.lane]} · ${esc(r.category)} · ${r.warning?esc(r.warning)+' · Withhold':'No symbol, ID or cap'}`;
let show=(left,right)=>openSheet(esc(r.name)+' '+label(r),info,top+div('cols',div('left',walk+left)+div('right',ladder+right)));
if(!t)return show('',note('No eligible tier. Clear minimum.'));
let steps=title('Pro rata plan · '+usd(t.C)+' on '+esc(ci.chain)+' · '+r.playbook.cls)+
table(['When','Action','Tx','Cash + carry','Min'],r.plan.steps.map(s=>row([esc(s.day),esc(s.action),s.tx,usd(s.cashUsd,2),s.min])).join('')+row(['Total','Incl. '+usd(t.timeCost,2)+' of time → '+usd(t.cost,2)+' all in',t.tx,usd(r.plan.totalCashUsd,2),r.plan.totalMin],'marked'));
let slider=(key,n,min,max,step,v)=>`<label>${n} <output id="o-${key}"></output><input type=range id="wi-${key}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
let live=div('line',title('Scenarios')+btn('restore','Reset scenario','','plain push'))+
div('sliders',slider('tvl','TVL',.5,2,.05,1)+slider('g','7d shift',-50,50,1,0)+slider('a','Age shift',-5,5,.1,0)+slider('c','Capital',1000,50000,1000,tier(r).C)+slider('pool','Pool',1,20,.5,10)+slider('pay','Payout',0,100,5,100))+
`<label>Fee/tx $ <input type=number min=0 step=any id=wi-fee value="${ci.txUsd}"></label> · <label>Split among <input type=number min=1 max=1000000000 value=10000 id=wi-n> people</label><div id=sim aria-live=polite></div>`;
show(live,div('plan',steps)+div('risk',`<b>Exit</b> · Stop if pool falls below ${pct(Math.ceil(1e4*t.breakEvenPool)/1e4,2)}, eligibility changes, or fees exceed the plan. Net ${ink(t.lowNet)} at low cap, ${ink(t.bear)} at 40% payout and ${ink(-t.cost)} with no payout. Plus principal risk.`));
simulate(r);
}
function simulate(r){
let get=k=>+$('wi-'+k).value,tm=get('tvl'),g=get('g'),a=get('a'),cap=get('c'),pool=get('pool'),pay=get('pay');
let implied=E.whatIf(L,r,tm,g?(r.change7d??0)+g:r.change7d,a?max(0,(r.yrs??M.fit.age)+a):r.yrs);
let t=E.farmTier({...r,tvl:r.tvl*tm,implied},cap,{...E.PRESETS.base,poolPct:pool/100},get('fee')),net=t.gross*pay/100-t.cost,n=get('n'),pot=t.pool*pay/100;
for(let [k,v] of entries({tvl:tm+'×',g:sign(g)+g+' pp',a:sign(a)+a+'y',c:usd(cap),pool:pool+'%',pay:pay+'%'}))$('o-'+k).textContent=v;
if(cap<+$('floor').defaultValue)return $('sim').textContent='Below applied minimum';
if(!$('wi-fee').value||!$('wi-fee').validity.valid||get('fee')>1e6)return $('sim').textContent='Enter a fee from $0 to $1M';
$('sim').innerHTML=`Implied <b id=wi-res data-exact="${implied}">${val(implied)}</b> · Pro rata ${ink(net,cash(net,2))} · Pool needed <b>${pay?pct(t.breakEvenPool*100/pay):'No payout'}</b><br>Equal split ${n&&$('wi-n').validity.valid?ink(pot/n-t.cost):'Enter a whole count'} · Break-even limit <b>${E.fmtNum(floor(pot/t.cost))} people</b>`;
}
function method(){
let statusBins=table(['Score','Tested','Avg score','Recorded'],[0,1,2,3,4].map(i=>{
let bin=Z.oof.filter(r=>floor(5*r.p)===i),avg=k=>pct(bin.reduce((s,r)=>s+r[k],0)/bin.length);
return bin.length?row([i*20+'–'+(i+1)*20+'%',bin.length,avg('p'),avg('y')]):'';
}).join(''));
let worst=V.runs.slice().sort((a,b)=>abs(b.e)-abs(a.e)).slice(0,3);
let mistakes=table(['Worst misses','Train','Actual','Estimate','Error'],worst.map(r=>{
let p=L.items.find(q=>q.slug===r.slug);
return row([esc(p.name),r.n,val(p.mcap),val(p.mcap/exp(r.e)),mul(exp(abs(r.e)))]);
}).join(''));
let variants=[...M.ladder.slice(0,3),M.prior,M.v2,M.v3,V,M.huberCheck,M.wide,...M.placebos];
let names=['Sector median ratio','TVL alone','TVL + sector','Original M3','ATLAS v2','ATLAS v3','ATLAS v4.1','Huber IRLS','All '+M.nAll+' peers','Hash placebo','Length placebo'];
let results=title('Model tests')+table(['Specification','LOO geom','WF median','WF geom','WF P90'],variants.map((m,i)=>row([names[i],...[m.looGeom,m.wfMed,m.wfGeom,m.tail].map(mul)],m===V?'marked':'')).join(''))+
note(`${M.nComps} caps ≥ $1M, cap/TVL 0.02–20. After 25 listings, train on older non-family peers. Worst all-peer fit ${mul(M.wide.worst)}. Snapshot used for tuning.`)+
note(`${M.wins} of ${V.runs.length} errors beat v3. ${M.within2} within 2×. 80% bands use family-held errors on core or all caps. Both train on core.`)+mistakes+
note(`Ridge λ 8, sector 96, overlap 4, rarity 3. Rarity 1/(1+3√n) for n sector peers. If unseen, halve positive log TVL z. Weight (1+years)²(1+calm)^1.5/√(1+n/4), n=0 outside services. Cap 2.5× mean. 7d −50…100%. Nested 10-fold (weights vs uniform, λ 1/3/10/30) ${mul(V.nested)}. TVL ρ ${dec(M.rhoTvl)}.`)+
title('Recorded status')+note(`Logit · ${Z.n} peers · Size, age, 7d, sector, networks, related TVL. Folds by brand. Separate from price. Base Brier ${dec(Z.base,3)}.`)+statusBins;
let cost=title('Farm assumptions')+table(['Preset','Pool','Haircut','Time','Passing'],entries(E.PRESETS).map(([k,p])=>row([k,pct(p.poolPct,0),pct(p.tgeHaircut,0),usd(p.hurdle)+'/h',R.filter(r=>r.farm.ladder.some(a=>a.passes.includes(k))).length])).join(''))+
note(`After haircut × capital/(TVL+capital) or 1/N. Assumes principal returned. Low bound · ${R.filter(r=>r.farm.tier.lowNet>=0).length} of ${N} cover costs at 1×. Unverified.`)+
note('5 bps + min(5 × capital/TVL, 3%) per leg. Gas L1 $4, L2 $0.15, alt-L1 $0.05, other $1. No minimum on board or exports.')+
note('Net ≥ half cost. Pass 3 (ROBUST), 2 (LEAN), 1 (SPEC) or 0 (SKIP). Review flags always skip.')+
title('Integrity · '+fp)+div('audit',checks.map(([k,ok])=>span(ok?'pos':'neg',(ok?'Pass · ':'Fail · ')+k)).join(''));
openSheet('Method & tests',S.as_of,div('cols',div('',results)+div('',cost)));
}
function excluded(){
openSheet('Exclusions',L.notRanked.length+' by TVL','<input id=find type=search aria-label="Find exclusions" placeholder="Name, symbol, ID or reason">'+div('ex',table(['Name','TVL','Category','Lane','Symbol / ID / cap or reason'],L.notRanked.map(r=>row([esc(r.name),val(r.tvl),esc(r.category),r.lane,esc(r.whyNotRanked)])).join(''))));
}
function plot(){
let seen=new Set(filtered()),ly=r=>log10(r.implied),logs=R.map(ly),lo=min(...logs),hi=max(...logs),years=max(...R.map(r=>r.yrs));
let x=y=>80+1090*log1p(y)/log1p(years),y=l=>390-350*(l-lo)/(hi-lo);
let marks=R.slice().sort((a,b)=>b.tvl-a.tvl).map(r=>`<circle data-act=p data-v="${r.slug}" cx="${r.yrs==null?1250:x(r.yrs)}" cy="${y(ly(r))}" r="${min(21,3+sqrt(r.tvl/7e6))}" fill="${({SKIP:'#b44432',SPEC:'#ae7925'})[r.farm.label]||'#067969'}" opacity="${seen.has(r)?.82:.08}" stroke="${r.onWatchlist?'#162e2a':'white'}"><title>${esc(r.name)} · ${val(r.implied)} · ${r.farm.label}</title></circle>`).join('');
let axes=[0,.5,1,2,3,5].filter(a=>a<=years).map(a=>`<text x="${x(a)}" y="436">${a}y</text>`).join('')+[6,6.5,7,7.5,8].filter(a=>a<=hi&&a>=lo).map(a=>`<path d="M70 ${y(a)}H1290" stroke="#cbd6cc"/><text x="4" y="${y(a)}">${val(10**a)}</text>`).join('');
openSheet('Valuation atlas',seen.size+' in view · Select a protocol',div('plot',`<svg viewBox="0 0 1300 450" role=img aria-label="Value by age">${axes}<text x="1214" y="436">Unknown</text>${marks}</svg>`+note('Log axes · Size by TVL · Outlined watchlist · Green Lean/Robust, amber Spec, red Skip.')));
}
function download(kind){
let rows=filtered().map(r=>({...B[r.rank-1],tvl_usd:r.tvl,change_7d:r.change7d,peer_status:r.peer??null,net_usd:+dec(netOf(tier(r))),pro_rata_usd:+dec(r.farm.tier.base),equal_10k_usd:+dec(equal(r.farm.flat)),equal_capital_usd:r.farm.flat.C,equal_pool_pct:+dec(1e5*r.farm.flat.cost/r.farm.flat.pool,3),max_people:r.farm.flat.limit}));
let text=kind==='json'?JSON.stringify(rows,null,2):[keysOf(rows[0]||{}).join(','),...rows.map(r=>Object.values(r).map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n');
let a=D.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download='atlas-v4.1.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function draw(){controls();compare();results();save()}
D.addEventListener('click',ev=>{
let el=ev.target.closest('[data-act]');if(!el)return;
let {act:k,v}=el.dataset;
if(k==='p'){st.p=v;save();return detailView(by.get(v));}
if(k==='method')return method();
if(k==='screen')return openSheet('TVL top 20',L.naiveTop20Excluded+' excluded · No token data',screening(raw.slice(0,20)));
if(k==='audit')return openSheet('Launch screen',sumTVL+' across '+blocked.length+' exclusions · '+(screened.length-blocked.length)+' retained · Review flags cannot farm',div('ex',screening(screened)));
if(k==='excluded')return excluded();
if(k==='case'){st.c=[v];st.amount=by.get(v).farm.ladder.find(a=>a.base.bear>=0).C}
if(k==='split')st.equal=!st.equal;
if(k==='wide'){st.wide=!st.wide;if(!st.wide&&st.s==='peer'){st.s='rank';st.d='asc'}}
if(k==='plot')return plot();
if(k==='restore')return detailView(by.get(st.p));
if(k==='minimum'){let e=$('floor');if(e.reportValidity())detailView(by.get(st.p),e.value);return;}
if(k==='csv'||k==='json')return download(k);
if(k==='pick')st.c=el.checked?[...st.c,v].slice(-3):st.c.filter(s=>s!==v);
if(k==='grade'){st.grade=v;st.all=false;}
if(k==='amount')st.amount=+v;
if(k==='clear')st.c=[];
if(k==='sort'){st.d=el.closest('th')&&st.s===v?(st.d==='asc'?'desc':'asc'):['rank','name','be'].includes(v)?'asc':'desc';st.s=v;}
if(k==='all')st.all=!st.all;
if(k==='reset'){reset();}
draw();
D.querySelector(el.tagName+'[data-act='+k+'][data-v="'+CSS.escape(v)+'"]')?.focus({preventScroll:true});
});
D.addEventListener('input',e=>{
let k=e.target.dataset.set;
if(e.target.id==='floor')sheet.querySelector('[data-act=minimum]').textContent='Apply change';
if(e.target.id==='find')for(let tr of sheet.querySelector('tbody').rows)tr.hidden=!tr.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim());
if(k){st[k]=e.target.value;st.all=false;results();save();}
else if(e.target.id.startsWith('wi-'))simulate(by.get(st.p));
});
sheet.addEventListener('close',()=>{st.p='';save();});
function load(){read();draw();if(st.p)detailView(by.get(st.p));else sheet.close();}
window.addEventListener('hashchange',load);
cover();load();
})();
