(()=>{
'use strict';
const D=document,$=id=>D.getElementById(id),E=window.AtlasEngine,S=window.SNAPSHOT,L=E.buildLedger(S);
const R=L.ranked,N=R.length,M=L.model,Z=M.status,V=M.m3,LC=L.laneCounts,G=L.gradeCounts,B=E.toBoard(L),fp=E.boardFingerprint(B);
const by=new Map(R.map(r=>[r.slug,r])),val=E.fmtCompact,money=E.fmtUsd,abs=Math.abs;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const dec=(x,d=2)=>x.toFixed(d),pct=(v,d=1)=>dec(100*v,d)+'%',mul=x=>'×'+dec(x),sign=x=>x>0?'+':'',cash=(x,d=0)=>sign(x)+money(x,d);
const growth=r=>r.change7d==null?'n/a':abs(r.change7d)<.05?'≈0%':sign(r.change7d)+dec(r.change7d,1)+'%';
const age=r=>r.yrs==null?'Unknown':r.yrs<.25?Math.round(r.yrs*365)+'d':dec(r.yrs,1)+'y';
const span=(c,s)=>`<span class="${c}">${s}</span>`,div=(c,s)=>`<div class="${c}">${s}</div>`;
const sub=s=>`<small>${s}</small>`,signed=(v,s=cash(v))=>span(v>=0?'pos':'neg',s);
const button=(a,s,v='',c='')=>`<button data-act="${a}" data-v="${esc(v)}" class="${c}">${s}</button>`;
const detail=r=>button('p',esc(r.name),r.slug,'pn'),label=r=>span('grade '+r.farm.label,r.farm.label);
const cell=(v,c='')=>`<td class="${c}">${v}</td>`,row=(a,c='')=>`<tr class="${c}">${a.map(x=>cell(x)).join('')}</tr>`;
const table=(heads,body)=>div('scroll',`<table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`);
const title=t=>`<h3>${t}</h3>`,note=t=>`<p class=note>${t}</p>`;
const lanes={WATCH:'Watchlist',EARLY:'Early',OFFLIST:'Off-list'};
const opt={lane:Object.entries(lanes),cat:distinct(r=>r.category),chain:distinct(r=>r.chains),cls:distinct(r=>r.playbook.cls),tvl:[['s','Under $10M'],['m','$10–50M'],['l','$50–500M'],['xl','$500M+']]};
function distinct(f){return [...new Set(R.flatMap(f))].sort().map(x=>[x,x]);}
const base={s:'rank',d:'asc',q:'',grade:'',p:'',c:[],amount:10000,all:false,wide:false},st={};
function reset(){for(const k in st)delete st[k];Object.assign(st,base)}
function read(){
const h=new URLSearchParams(location.hash.slice(1));
reset();
st.c=[...new Set((h.get('c')||'').split(','))].filter(s=>by.has(s)).slice(0,3);
if(by.has(h.get('p')))st.p=h.get('p');
if(keys.includes(h.get('s')))st.s=h.get('s');
if(h.get('d')==='desc')st.d='desc';
if(Object.hasOwn(G,h.get('grade')))st.grade=h.get('grade');
for(const k in opt)if(opt[k].some(a=>a[0]===h.get(k)))st[k]=h.get(k);
if(E.TIERS.includes(+h.get('amount')))st.amount=+h.get('amount');
st.equal=h.get('equal')==='true';st.q=h.get('q')||'';st.wide=h.get('wide')==='true'||st.s==='peer';
}
function save(){
const h=new URLSearchParams();
for(const k in st)if(k!=='all'&&st[k]&&String(st[k])!==String(base[k]??''))h.set(k,st[k]);
try{history.replaceState(null,'',location.pathname+location.search+(h.size?'#'+h:''));}catch{}
}
function selfTests(){
const union=R.concat(L.notRanked),ids=new Set(union.map(r=>r.slug));
return [
['Full board checksum '+fp,fp===window.BOARD_FINGERPRINT],
['One lane per protocol',ids.size===union.length&&ids.size===S.protocols.length&&S.protocols.every(p=>ids.has(p.slug))],
['Watchlist coverage',S.watchlist.every(s=>by.get(s)?.onWatchlist)],
['No token records ranked',S.protocols.every(p=>!by.has(p.slug)||p.symbol==null&&p.gecko_id==null&&!(p.mcap_usd>0))],
['Flagged exceptions withheld',R.every(r=>(!r.infra&&!r.warning)||(r.onWatchlist&&r.warning&&r.farm.label==='SKIP'))],
['Ranks and values',B.every((r,i)=>r.rank===i+1&&r.implied_value_usd>0&&(!i||r.implied_value_usd<=B[i-1].implied_value_usd))],
['Family values at reset',R.every(r=>E.whatIf(L,r)===r.implied)],
['Plans reconcile',R.every(r=>{const t=r.farm.tier;return abs(r.plan.totalCashUsd-t.fees-t.carry)<1e-8&&r.plan.totalMin===t.hours*60&&r.plan.totalTx===t.tx;})],
['Both placebos rejected',M.allPlacebosRejected],
['Status beats prevalence',Z.brier<Z.base]
];
}
const checks=selfTests(),pass=checks.filter(c=>c[1]).length,flags=R.filter(r=>r.warning);
const total=a=>val(a.reduce((s,p)=>s+p.tvl,0));
const top20=L.items.filter(p=>!p.hasTok).sort((a,b)=>b.tvl-a.tvl).slice(0,20);
function screening(sample){
const out=top20.filter(p=>p.whyNotRanked);
const show=[out.find(p=>p.category==='CEX'),...out.filter(p=>p.category!=='CEX').slice(0,4),R.find(r=>top20.some(p=>p.slug===r.slug))];
return table(['TVL #','Protocol','TVL','Category',...(sample?[]:['Screen']),'Value rank'],top20.map((p,i)=>{
const r=by.get(p.slug);
if(sample&&!show.includes(r||p))return '';
return row([i+1,r?detail(r):'<b>'+esc(p.name)+'</b>',val(p.tvl),esc(p.category),...(sample?[]:[r?'Retained':esc(p.whyNotRanked)]),r?'<b>#'+r.rank+'</b>':span('neg','Excluded')],r?'marked':'');
}).join(''));
}
function cover(){
$('date').textContent='DefiLlama  /  '+L.asOf+'  ·  Offline';
$('tools').innerHTML=button('plot','Atlas plot')+button('excluded','Exclusions')+button('method','Method & tests');
const overview=`<div class=line><h2>${L.naiveTop20Excluded} of the top 20 by TVL excluded</h2>${button('screen','See all 20','','plain push')}</div>
<p>No token recorded · ${total(top20.filter(p=>p.whyNotRanked))} of ${total(top20)} screened out as products or exchanges.</p>
<button id=more aria-expanded=false>${N} candidates · Show evidence</button>
${screening(true)}`;
const evidence=`<h2>${N} pre-token candidates</h2>
<p><b>${LC.WATCH}/${S.watchlist.length} watchlist</b> · ${LC.OFFLIST} more at $50M+ · ${LC.EARLY} early below $50M</p>
<p class=ledger>${L.totalProtocols} total − ${LC.TOKEN} with token records − <b>${L.excludedNoToken.length} set aside</b> = ${N}
${sub(LC.INFRA+' products or exchanges and '+LC.SIBLING+' possible siblings set aside.')}</p>
<h3>${M.nComps} priced peers · ${dec(M.fit.ess,1)} effective after weighting</h3>
<p>Ridge on TVL, 7d, age, sector and networks. ${L.families.length} families split by TVL.</p>
${div('measures',[
['Median miss',mul(V.wfMed),mul(M.ladder[1].wfMed)+' TVL alone'],
['80% band hit rate',pct(V.oot80),V.runs.filter(r=>abs(r.e)<=r.w).length+' of '+V.runs.length+' held out'],
['Status Brier',dec(Z.brier,3),dec(Z.base,3)+' base · '+dec(Z.auc,3)+' AUC']
].map(a=>div('',a[0]+'<strong>'+a[1]+'</strong>'+sub(a[2]))).join(''))}
${note('Age-ordered P90 '+mul(V.tail)+' · Worst '+mul(V.worst)+' · '+Z.n+' status peers · No launch forecast.')}`;
$('overview').innerHTML=div('',overview)+div('',evidence);
$('more').onclick=e=>{
const on=$('overview').classList.toggle('open'),b=e.target;
b.textContent=on?'Hide evidence':N+' candidates · Show evidence';b.ariaExpanded=on;
};
$('checks').className=pass<checks.length?'bad':'';
$('checks').innerHTML=button('method',`<b>${pass}/${checks.length} checks</b> · board.json ${fp} · ${N}/${N} prices & plans verified`,'','plain')+
span('',`Review · ${flags.map(p=>detail(p)+' ('+esc(p.infra?p.category:'brand match')+')').join(' · ')} · farming withheld`);
$('foot').innerHTML=`<span>Missing records cannot prove absence.</span><span>ATLAS v3.4  /  ${L.totalProtocols} records  /  USD</span>`;
}
const equal=t=>t.pool/1e4-t.cost;
const tier=r=>st.equal?r.farm.flat:r.farm.tier,need=t=>st.equal?1e4*E.PRESETS.base.poolPct*t.cost/t.pool:t.breakEvenPool,netOf=t=>st.equal?equal(t):t.base;
const getters={rank:r=>r.rank,name:r=>r.name,tvl:r=>r.tvl,change:r=>r.change7d,age:r=>r.yrs,peer:r=>r.peer,implied:r=>r.implied,be:r=>need(tier(r)),net:r=>netOf(tier(r))};
const keys=Object.keys(getters);
function filtered(){
const q=st.q.toLowerCase().trim(),get=getters[st.s];
return R.filter(r=>(!st.grade||r.farm.label===st.grade)&&(!st.lane||st.lane===r.lane)&&(!st.cls||r.playbook.cls===st.cls)&&(!st.cat||st.cat===r.category)&&(!st.chain||r.chains.includes(st.chain))&&(!st.tvl||st.tvl===(r.tvl<1e7?'s':r.tvl<5e7?'m':r.tvl<5e8?'l':'xl'))&&(r.name+' '+r.slug+' '+r.category).toLowerCase().includes(q)).sort((a,b)=>{
const x=get(a),y=get(b);if(x==null||y==null)return (x==null)-(y==null);
return(st.d==='asc'?1:-1)*(typeof x==='string'?x.localeCompare(y):x-y)||a.rank-b.rank;
});
}
function controls(){
$('board').classList.toggle('slim',!st.wide);
const closest=R.filter(r=>r.farm.label==='LEAN').sort((a,b)=>a.farm.tier.required-b.farm.tier.required)[0];
$('insight').innerHTML=closest?`<b>Value vs. farming</b> · ${detail(R[0])} ranks first, but needs a ${pct(R[0].farm.tier.breakEvenPool)} pool to break even. ${detail(closest)} needs ${pct(closest.farm.tier.breakEvenPool)} at ${money(closest.farm.bestC)}. At 40% payout on selected tiers, ${R.filter(r=>r.farm.tier.bear<0).length}/${N} lose.<br><b>Equal split</b> · At the cheapest tier, ${R.filter(r=>!r.warning&&equal(r.farm.flat)>=0).length} unflagged rows cover costs with 10,000 people. Pro rata grades. Verify minimums and payouts.`:'No LEAN rows.';
$('bar').innerHTML='<h2>Value ranking</h2>'+div('tabs line',['',...Object.keys(G).filter(k=>G[k])].map(k=>button('grade',(k||'All')+' '+(k?G[k]:N),k,st.grade===k?'on':'')).join(''))+span('push',button('sort','Lowest break-even','be','plain')+button('split',st.equal?'Use pro rata':'Try equal split')+button('wide',st.wide?'Compact view':'All columns')+button('csv','CSV')+button('json','JSON'));
const select=(k,t)=>`<select data-set="${k}" aria-label="${t}"><option value="">${t}</option>${opt[k].map(([v,s])=>`<option value="${esc(v)}" ${st[k]===v?'selected':''}>${esc(s)}</option>`).join('')}</select>`;
$('controls').innerHTML=`<input type=search data-set="q" aria-label="Search protocols" placeholder="Search name or category" value="${esc(st.q)}">`+select('lane','All sources')+select('cat','Category')+select('chain','Chain')+select('tvl','TVL')+select('cls','Strategy')+button('reset','Reset','','plain')+span('push','Compare up to 3');
}
function results(){
const list=filtered(),shown=st.all?list:list.slice(0,st.c.length?6:7),dir=st.d==='asc'?'ascending':'descending';
const heads=['Rank','Protocol','TVL','7d','Age','Peer status','Implied value',st.equal?'Equal pool needed':'Break-even pool',st.equal?'Equal / 10k':'Net at 1×'];
const head=keys.map((k,i)=>`<th scope=col ${st.s===k?'aria-sort="'+dir+'"':''}>${button('sort',heads[i],k,'plain')}</th>`).join('');
const body=shown.map(r=>{
const t=tier(r),id=r.slug,ri=r.rankInterval;
const pick=`<input type=checkbox aria-label="Compare ${esc(r.name)}" data-act="pick" data-v="${id}" ${st.c.includes(id)?'checked':''}>`;
const name=detail(r)+sub(span(r.lane,lanes[r.lane])+' · '+esc(r.category)+(r.support?'':span('neg',' · No sector peer'))+(st.wide?' · '+esc(r.chainInfo.chain):'')+(r.warning?' · Review':''));
const peer=r.peer==null?'Excluded':`<meter min=0 max=1 value="${r.peer}"></meter> ${pct(r.peer,0)}`;
const implied=`<b>${val(r.implied)}</b>${sub(val(r.p10)+' – '+val(r.p90))}`;
return `<tr data-act="p" data-v="${id}" class="${st.c.includes(id)?'marked':''}">${cell(pick)}${cell('<b>'+r.rank+'</b>'+sub(ri.p10+'–'+ri.p90))}${cell(name)}${cell(val(r.tvl))}${cell(r.change7d==null?'n/a':signed(r.change7d,growth(r)))}${cell(age(r))}${cell(peer)}${cell(implied,'price')}${cell(pct(need(t))+sub(money(t.C)+' tier'))}${cell(label(r)+' '+signed(netOf(t))+(st.wide?sub(cash(netOf(t)/t.hours)+'/h net'):''))}</tr>`;
}).join('');
$('results').innerHTML=`<table class=board><thead><tr><th scope=col><span class=sr>Compare</span></th>${head}</tr></thead><tbody>${body||'<tr><td colspan="10">No matches. Reset filters.</td></tr>'}</tbody></table>`;
$('end').innerHTML=`<b>${shown.length} of ${list.length} results</b>`+(shown.length<list.length||st.all?button('all',st.all?'Show fewer':'Show all '+list.length):'')+span('push','80% band · Rank P10–90 from 200 refits · Grades pro rata · 10% pool less 30% · 12 weeks · 5% carry/year');
$('announce').textContent=list.length+' results, sorted by '+st.s+' '+dir;
}
function compare(){
const area=$('compare');area.hidden=!st.c.length;$('insight').hidden=!!st.c.length;$('overview').hidden=!!st.c.length;
if(area.hidden){area.innerHTML='';return;}
const rr=st.c.map(s=>by.get(s)),tiers=rr.map(r=>E.farmTier(r,st.amount));
area.innerHTML=div('line','<h2>Compare at equal capital</h2>'+E.TIERS.map(v=>button('amount',money(v),v,v===st.amount?'on':'')).join('')+button('clear','Clear comparison','','push'))+
table(['Protocol','Network','Cost','No payout','40% payout','1× net','Pool needed','Low net','Equal / 10k','Max people','Cheapest equal'],rr.map((r,i)=>{
const t=tiers[i];return row([detail(r)+sub(r.warning?'Review required':r.playbook.cls+' · '+dec(t.hours,1)+' hours'),esc(r.chainInfo.chain),money(t.cost),signed(-t.cost),signed(t.bear),signed(t.base),pct(t.breakEvenPool),signed(t.lowNet),signed(equal(t)),E.fmtNum(t.limit),signed(equal(r.farm.flat))+sub(money(r.farm.flat.C)+' tier')]);
}).join(''))+note('10% pool less 30% · Low net at lower bound. Equal shares at common tier. No minimum assumed. Verify eligibility.');
}
const sheet=$('sheet');
function openSheet(name,meta,html){
sheet.innerHTML=div('line dh',`<h2 id=title>${name}</h2>${span('meta',meta)}<form method=dialog class=push><button autofocus>Close</button></form>`)+html;
if(!sheet.open)sheet.showModal();
sheet.scrollTop=0;
}
function renderDetail(r,floor=''){
const f=E.gradeFarm(r,+floor),t=f.tier,ci=r.chainInfo,w=r.waterfall;
r={...r,farm:f};
if(t)r.plan=E.buildFarmSteps(r);
const top=div('line facts',[
['TVL',val(r.tvl)],['7d change',growth(r)],['Listing age',age(r)],['Peer status',r.peer==null?'Excluded':pct(r.peer)],['Implied value',val(r.implied)],['80% value band',val(r.p10)+' – '+val(r.p90)],['Rank P10–90',r.rankInterval.p10+' – '+r.rankInterval.p90]
].map(([k,v])=>div('',k+'<strong>'+v+'</strong>')).join(''));
const walk=title('From peers to value')+div('walk',Object.entries(w).map(([k,v],i)=>div('',k+sub(i?'×'+dec(v,3):val(v)))).join('')+div('','Result'+sub(money(r.implied))))+
note((r.others.length?'Shared by TVL with '+r.others.map(o=>esc(o.name)).join(', ')+'. ':'')+(r.extrapolated?'TVL outside the fitted range. ':'')+(r.support?'Sector peers '+r.support+'. ':'<b>No sector peers.</b> '+(w.TVL>1?'Log TVL effect halved. Full slope gives '+val(r.fullSize)+'. ':'Extrapolated. '))+'Sector includes networks. ±5 pp halves calm. Missing 7d → 0, age → median.')+
note('Omit one peer family · <b>'+r.dropRange.map(val).join(' – ')+'</b> across '+M.stressN+' refits.')+title('Nearest priced peers')+table(['Peer','TVL','Market cap','Held out','Miss'],r.nearestComps.map(p=>row([esc(p.name),val(p.tvl),val(p.mcap),val(p.heldValue),mul(Math.max(p.mcap/p.heldValue,p.heldValue/p.mcap))])).join(''))+
title('Sensitivity to each input')+table(['Ridge term','Coefficient','90% bootstrap interval','WF without term'],M.coef.map(([b,lo,hi],i)=>row([['Log TVL','7d change','Maturity','7d calm'][i],dec(b,3),dec(lo,3)+' to '+dec(hi,3),'×'+dec(M.ablation[i].wfGeom,5)])).join(''))+
note('Only TVL excludes zero. Geometric miss ×'+dec(V.wfGeom,5)+' with all terms, '+mul(M.ablation[5].wfGeom)+' without 7d. Both placebos raise it.');
const ladder=title('Pro rata vs. equal split among 10,000')+
div('line',`<label>Minimum $ <input type=number id=floor min=0 step=.01 placeholder="Unknown" value="${esc(floor)}"></label>`+button('minimum','Apply')+sub('This view only · verify terms'))+
table(['Capital','Fees','Carry','Time','Total','Pool','Pro rata','Equal','Pass'],f.ladder.map(a=>{
if(a.C<+floor)return row([money(a.C),span('neg','Below min'),...Array(7).fill('-')]);
const u=a.base;return row([money(a.C),money(u.fees,2),money(u.carry,2),money(u.timeCost,2),money(u.cost,2),pct(u.breakEvenPool),signed(u.base),signed(equal(u)),a.passes.length+'/3'],a.C===t?.C?'marked':'');
}).join(''))+
note('12 weeks · 5% carry/yr · $25/h · 10% pool less 30%. '+esc(ci.chain)+' at '+money(ci.txUsd,2)+'/tx is cheapest of '+r.chains.length+' modeled.');
const info=`#${r.rank} · ${lanes[r.lane]} · ${esc(r.category)} · ${r.warning?esc(r.warning)+' · Withhold':'No symbol, Gecko ID or cap'}`;
const show=(left,right)=>openSheet(esc(r.name)+' '+label(r),info,top+div('cols',div('left',walk+left)+div('right',ladder+right)));
if(!t)return show('',note('No eligible tier. Clear the minimum and apply to reset.'));
const steps=title('Pro rata plan · '+money(t.C)+' on '+esc(ci.chain)+' · '+r.playbook.cls)+
table(['When','Action','Tx','Cash + carry','Min'],r.plan.steps.map(s=>row([esc(s.day),esc(s.action),s.tx,money(s.cashUsd,2),s.min])).join('')+row(['Total','Including '+money(t.timeCost,2)+' of time → '+money(t.cost,2)+' all in',t.tx,money(r.plan.totalCashUsd,2),r.plan.totalMin],'marked'));
const slider=(key,n,min,max,step,v)=>`<label>${n} <output id="o-${key}"></output><input type=range id="wi-${key}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const live=div('line',title('Allocation scenarios')+button('restore','Reset scenario','','plain push'))+
div('sliders',slider('tvl','TVL',.5,2,.05,1)+slider('g','7d shift',-50,50,1,0)+slider('a','Age shift',-5,5,.1,0)+slider('c','Capital',1000,50000,1000,tier(r).C)+slider('pool','Pool',1,20,.5,10)+slider('pay','Payout',0,100,5,100))+
`<label>Fee/tx $ <input type=number min=0 step=any id=wi-fee value="${ci.txUsd}"></label> · <label>Equal split among <input type=number min=1 max=1000000000 value=10000 id=wi-n> people</label><div id=sim aria-live=polite></div>`;
show(live,div('plan',steps)+div('risk',`<b>Pro rata exit</b> · Stop if pool falls below ${pct(Math.ceil(1e4*t.breakEvenPool)/1e4,2)}, eligibility changes, or fees exceed the plan. Net ${signed(t.lowNet)} at low value, ${signed(t.bear)} at 40% payout and ${signed(-t.cost)} with no payout. Principal risk is additional.`));
simulate(r);
}
function simulate(r){
const get=k=>+$('wi-'+k).value,tm=get('tvl'),g=get('g'),a=get('a'),cap=get('c'),pool=get('pool'),pay=get('pay');
const implied=E.whatIf(L,r,tm,g?(r.change7d??0)+g:r.change7d,a?Math.max(0,(r.yrs??M.fit.age)+a):r.yrs);
const t=E.farmTier({...r,tvl:r.tvl*tm,implied},cap,{...E.PRESETS.base,poolPct:pool/100},get('fee')),net=t.gross*pay/100-t.cost,n=get('n'),pot=t.pool*pay/100;
for(const [k,v] of Object.entries({tvl:tm+'×',g:sign(g)+g+' pp',a:sign(a)+a+'y',c:money(cap),pool:pool+'%',pay:pay+'%'}))$('o-'+k).textContent=v;
if(cap<+$('floor').defaultValue)return $('sim').textContent='Below applied minimum';
if(!$('wi-fee').value||!$('wi-fee').validity.valid||get('fee')>1e6)return $('sim').textContent='Enter a fee from $0 to $1M';
$('sim').innerHTML=`Implied <b id=wi-res data-exact="${implied}">${val(implied)}</b> · Pro rata ${signed(net,cash(net,2))} · Pool needed <b>${pay?pct(t.breakEvenPool*100/pay):'No payout'}</b><br>Equal split ${n&&$('wi-n').validity.valid?signed(pot/n-t.cost):'Enter a whole count'} · Break-even limit <b>${E.fmtNum(Math.floor(pot/t.cost))} people</b>`;
}
function method(){
const statusBins=table(['Peer score','Tested','Avg score','Recorded'],[0,1,2,3,4].map(i=>{
const bin=Z.oof.filter(r=>Math.floor(5*r.p)===i),avg=k=>pct(bin.reduce((s,r)=>s+r[k],0)/bin.length);
return bin.length?row([i*20+'–'+(i+1)*20+'%',bin.length,avg('p'),avg('y')]):'';
}).join(''));
const worst=V.runs.slice().sort((a,b)=>abs(b.e)-abs(a.e)).slice(0,3);
const mistakes=table(['Largest misses','Training rows','Observed cap','Estimate','Error'],worst.map(r=>{
const p=L.items.find(q=>q.slug===r.slug);
return row([esc(p.name),r.n,val(p.mcap),val(p.mcap/Math.exp(r.e)),mul(Math.exp(abs(r.e)))]);
}).join(''));
const variants=[...M.ladder.slice(0,3),M.prior,M.v2,M.v3,V,M.huberCheck,M.wide,...M.placebos];
const names=['Sector median ratio','TVL alone','TVL + sector','Original M3','ATLAS v2','ATLAS v3','ATLAS v3.4','Huber IRLS','All '+M.nAll+' peers','Placebo · hash','Placebo · length'];
const results=title('Model checks on the same snapshot')+table(['Specification','LOO geom','WF median','WF geom','WF P90'],variants.map((m,i)=>row([names[i],...[m.looGeom,m.wfMed,m.wfGeom,m.tail].map(mul)],m===V?'marked':'')).join(''))+
note(`${M.nComps} caps ≥ $1M, cap/TVL 0.02–20. After 25 listings, train on older non-family peers. Broad fit worst miss ${mul(M.wide.worst)}. This snapshot informed model choice.`)+
note(`${M.wins} of ${V.runs.length} errors beat v3. ${M.within2} within 2×. Family-held residuals set bands.`)+mistakes+
note(`Ridge λ 8, sector 96, overlap 4, rarity 3. Rarity 1/(1+3√n) for n sector peers. If unseen, halve positive log TVL z. Weight (1+years)²(1+calm)^1.5/√(1+n/4), n=0 outside services. Cap 2.5× mean. 7d −50…100%. Nested 10-fold (weights vs uniform, λ 1/3/10/30) ${mul(V.nested)}. TVL ρ ${dec(M.rhoTvl)}.`)+
title('Recorded status')+note(`Logistic · ${Z.n} peers · Size, age, 7d, sector, networks, related TVL. Folds by brand. Status never feeds price. Base Brier ${dec(Z.base,3)}.`)+statusBins;
const cost=title('Farm assumptions · hypothetical payout')+table(['Preset','Pool','Haircut','Time','Passing'],Object.entries(E.PRESETS).map(([k,p])=>row([k,pct(p.poolPct,0),pct(p.tgeHaircut,0),money(p.hurdle)+'/h',R.filter(r=>r.farm.ladder.some(a=>a.passes.includes(k))).length])).join(''))+
note(`After haircut × capital/(TVL+capital) or 1/N. Assumes principal returned. Low bound · ${R.filter(r=>r.farm.tier.lowNet>=0).length} of ${N} cover costs at 1×. Unverified.`)+
note('Per leg 5 bps + min(5 × capital/TVL, 3%). Gas L1 $4, L2 $0.15, alt-L1 $0.05, other $1. No minimum on board or exports.')+
note('Net ≥ half cost. Pass 3 (ROBUST), 2 (LEAN), 1 (SPEC) or 0 (SKIP). Review flags always skip.')+
title('Integrity · '+fp)+div('audit',checks.map(([k,ok])=>span(ok?'pos':'neg',(ok?'Pass · ':'Fail · ')+k)).join(''));
openSheet('Method & tests',S.as_of,div('cols',div('',results)+div('',cost)));
}
function excluded(){
openSheet('Excluded protocols',L.notRanked.length+' records · sorted by TVL',div('ex',table(['Name','TVL','Category','Evidence','Reason'],L.notRanked.map(r=>row([esc(r.name),val(r.tvl),esc(r.category),r.lane,esc(r.whyNotRanked)])).join(''))));
}
function plot(){
const seen=new Set(filtered().map(r=>r.slug)),ly=r=>Math.log10(r.implied),logs=R.map(ly),lo=Math.min(...logs),hi=Math.max(...logs),years=Math.max(...R.map(r=>r.yrs));
const x=y=>80+1090*Math.log(1+y)/Math.log(1+years),y=l=>390-350*(l-lo)/(hi-lo);
const marks=R.slice().sort((a,b)=>b.tvl-a.tvl).map(r=>`<circle data-act="p" data-v="${r.slug}" cx="${r.yrs==null?1250:x(r.yrs)}" cy="${y(ly(r))}" r="${Math.min(21,3+Math.sqrt(r.tvl/7e6))}" fill="${r.farm.label==='SKIP'?'#b44432':r.farm.label==='SPEC'?'#ae7925':'#067969'}" opacity="${seen.has(r.slug)?.82:.08}" stroke="${r.onWatchlist?'#162e2a':'white'}"><title>${esc(r.name)} · ${val(r.implied)} · ${r.farm.label}</title></circle>`).join('');
const axes=[0,.5,1,2,3,5].filter(a=>a<=years).map(a=>`<text x="${x(a)}" y="436">${a}y</text>`).join('')+[6,6.5,7,7.5,8].filter(a=>a<=hi&&a>=lo).map(a=>`<path d="M70 ${y(a)}H1290" stroke="#cbd6cc"/><text x="4" y="${y(a)}">${val(10**a)}</text>`).join('');
openSheet('Valuation atlas',seen.size+' in view · Select a protocol',div('plot',`<svg viewBox="0 0 1300 450" role=img aria-label="Implied value by age of listing">${axes}<text x="1214" y="436">Unknown</text>${marks}</svg>`+note('Log age and value. Size = TVL. Dark edge = watchlist. Green Lean/Robust, amber Spec, red Skip.')));
}
function download(kind){
const rows=filtered().map(r=>({...B[r.rank-1],tvl_usd:r.tvl,change_7d:r.change7d,peer_status:r.peer??null,net_usd:+dec(netOf(tier(r))),pro_rata_usd:+dec(r.farm.tier.base),equal_10k_usd:+dec(equal(r.farm.flat)),equal_capital_usd:r.farm.flat.C,equal_pool_pct:+dec(1e5*r.farm.flat.cost/r.farm.flat.pool,3),max_people:r.farm.flat.limit}));
const text=kind==='json'?JSON.stringify(rows,null,2):[Object.keys(rows[0]||{}).join(','),...rows.map(r=>Object.values(r).map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n');
const a=D.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download='atlas-v3.4.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function draw(){controls();compare();results();save();}
D.addEventListener('click',ev=>{
const el=ev.target.closest('[data-act]');if(!el)return;
const {act:k,v}=el.dataset;
if(k==='p'){st.p=v;save();return renderDetail(by.get(v));}
if(k==='method')return method();
if(k==='screen')return openSheet('TVL top 20','Before screening · no token recorded',screening(false));
if(k==='excluded')return excluded();
if(k==='split')st.equal=!st.equal;
if(k==='wide'){st.wide=!st.wide;if(!st.wide&&st.s==='peer'){st.s='rank';st.d='asc'}}
if(k==='plot')return plot();
if(k==='restore')return renderDetail(by.get(st.p));
if(k==='minimum'){const e=$('floor');if(e.reportValidity())renderDetail(by.get(st.p),e.value);return;}
if(k==='csv'||k==='json')return download(k);
if(k==='pick')st.c=el.checked?[...st.c,v].slice(-3):st.c.filter(s=>s!==v);
if(k==='grade'){st.grade=v;st.all=false;}
if(k==='amount')st.amount=+v;
if(k==='clear')st.c=[];
if(k==='sort'){st.d=el.closest('th')&&st.s===v?(st.d==='asc'?'desc':'asc'):['rank','name','be'].includes(v)?'asc':'desc';st.s=v;}
if(k==='all')st.all=!st.all;
if(k==='reset'){reset();}
draw();
const replacement=[...D.querySelectorAll('[data-act="'+k+'"]')].find(e=>e.dataset.v===v&&e.tagName===el.tagName);
replacement?.focus({preventScroll:true});
});
D.addEventListener('input',e=>{
const k=e.target.dataset.set;
if(e.target.id==='floor')sheet.querySelector('[data-act=minimum]').textContent='Apply change';
if(k){st[k]=e.target.value;st.all=false;results();save();}
else if(e.target.id.startsWith('wi-'))simulate(by.get(st.p));
});
sheet.addEventListener('close',()=>{st.p='';save();});
function load(){read();draw();if(st.p)renderDetail(by.get(st.p));else if(sheet.open)sheet.close();}
window.addEventListener('hashchange',load);
cover();load();
})();
