/* ATLAS. The browser recomputes every rank, range and farm plan from the same sealed rows as main.ts. */
(()=>{
'use strict';
const D=document,$=id=>D.getElementById(id),E=window.AtlasEngine,S=window.SNAPSHOT,L=E.buildLedger(S);
const R=L.ranked,N=R.length,M=L.model,Z=M.status,V=M.m3,LC=L.laneCounts,G=L.gradeCounts,B=E.toBoard(L),fp=E.boardFingerprint(B);
const by=new Map(R.map(r=>[r.slug,r])),val=E.fmtCompact,money=E.fmtUsd,abs=Math.abs;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const dec=(x,d=2)=>x.toFixed(d),pct=(v,d=1)=>dec(100*v,d)+'%',mul=x=>'×'+dec(x),sign=x=>x>0?'+':'',cash=(x,d=0)=>sign(x)+money(x,d);
const growth=r=>r.change7d==null?'n/a':sign(r.change7d)+dec(r.change7d,1)+'%';
const age=r=>r.yrs==null?'Unknown':r.yrs<.25?Math.round(r.yrs*365)+'d':dec(r.yrs,1)+'y';
const span=(c,s)=>`<span class="${c}">${s}</span>`,div=(c,s)=>`<div class="${c}">${s}</div>`;
const sub=s=>`<small>${s}</small>`,signed=(v,s=cash(v))=>span(v>=0?'pos':'neg',s);
const button=(a,s,v='',c='')=>`<button data-act="${a}" data-v="${esc(v)}" class="${c}">${s}</button>`;
const detail=r=>button('p',esc(r.name),r.slug,'pn'),label=r=>span('grade '+r.farm.label,r.farm.label);
const cell=(v,c='')=>`<td class="${c}">${v}</td>`,row=(a,c='')=>`<tr class="${c}">${a.map(x=>cell(x)).join('')}</tr>`;
const table=(heads,body)=>div('scroll',`<table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`);
const title=t=>`<h3>${t}</h3>`,note=t=>`<p class="note">${t}</p>`;
const lanes={WATCH:'Watchlist',EARLY:'Early',OFFLIST:'Off-list'};
const opt={lane:Object.entries(lanes),cat:distinct(r=>r.category),chain:distinct(r=>r.chains),cls:distinct(r=>r.playbook.cls),tvl:[['s','Under $10M'],['m','$10–50M'],['l','$50–500M'],['xl','$500M+']]};
function distinct(f){return [...new Set(R.flatMap(f))].sort().map(x=>[x,x]);}
const base={s:'rank',d:'asc',q:'',grade:'',p:'',c:[],amount:10000,all:false,wide:false},st={};
const keys=['rank','name','tvl','change','age','peer','implied','be','net'];
function read(){
 const h=new URLSearchParams(location.hash.slice(1));
 Object.keys(st).forEach(k=>delete st[k]);Object.assign(st,base);
 st.c=[...new Set((h.get('c')||'').split(','))].filter(s=>by.has(s)).slice(0,3);
 if(by.has(h.get('p')))st.p=h.get('p');
 if(keys.includes(h.get('s')))st.s=h.get('s');
 if(h.get('d')==='desc')st.d='desc';
 if(Object.hasOwn(G,h.get('grade')))st.grade=h.get('grade');
 for(const k in opt)if(opt[k].some(a=>a[0]===h.get(k)))st[k]=h.get(k);
 if(E.TIERS.includes(+h.get('amount')))st.amount=+h.get('amount');
 st.q=h.get('q')||'';st.wide=h.get('wide')==='true'||st.s==='peer';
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
 ['No token records ranked',R.every(r=>!r.hasTok)],
 ['Flagged exceptions withheld',R.every(r=>(!r.infra&&!r.warning)||(r.onWatchlist&&r.warning&&r.farm.label==='SKIP'))],
 ['Ranks and values',B.every((r,i)=>r.rank===i+1&&r.implied_value_usd>0&&(!i||r.implied_value_usd<=B[i-1].implied_value_usd))],
 ['Family values at reset',R.every(r=>E.whatIf(L,r)===r.implied)],
 ['Plans reconcile',R.every(r=>{const t=r.farm.tier;return abs(r.plan.totalCashUsd-t.fees-t.carry)<1e-8&&r.plan.totalMin===t.hours*60&&r.plan.totalTx===t.tx;})],
 ['Both placebos rejected',M.allPlacebosRejected],
 ['Status beats prevalence',Z.brier<Z.base]
 ];
}
const checks=selfTests(),pass=checks.filter(c=>c[1]).length,flags=R.filter(r=>r.warning);
function cover(){
 $('date').textContent='DefiLlama  /  '+L.asOf+'  ·  Offline';
 $('tools').innerHTML=button('plot','Atlas plot')+button('excluded','Exclusions')+button('method','Method & tests');
 const examples=L.excludedNoToken.filter(p=>p.category!=='CEX').slice(0,4).map(p=>esc(p.name)).join('  ·  ');
 const count=L.excludedNoToken.length,stack=[['ranked',N],['token recorded',LC.TOKEN],['set aside',count]];
 const overview=`<h2>${N} pre-token candidates</h2>
 <p><b>${LC.WATCH}/${S.watchlist.length} watchlist</b> · ${LC.OFFLIST} more at $50M+ · ${LC.EARLY} early below $50M</p>
 <button id="more" aria-expanded="false">Show evidence</button>
 <div class="strip">${stack.map(a=>`<i style="flex:${a[1]}"></i>`).join('')}</div>
 ${div('legend',stack.map(a=>`<span><b>${a[1]}</b> ${a[0]}</span>`).join('')+`<b>${L.totalProtocols} total</b>`)}
 <h3>${button('screen',L.naiveTop20Excluded+' of the top 20 by TVL excluded · See why','','plain')}</h3>
 <p>${examples}</p>
 ${note('Of those with no token record, we exclude '+LC.INFRA+' products or exchanges and '+LC.SIBLING+' likely siblings.') }`;
 const evidence=`<h2>Valuation from ${M.nComps} priced peers</h2>
 <p>Weighted ridge uses TVL, 7d change, age and sector. ${L.families.length} families split by TVL.</p>
 ${div('measures',[
 ['Median miss',mul(V.wfMed),mul(M.ladder[1].wfMed)+' TVL alone'],
 ['80% band hit rate',pct(V.oot80),V.runs.filter(r=>abs(r.e)<=r.w).length+' of '+V.runs.length+' held out'],
 ['Status Brier',dec(Z.brier,3),dec(Z.base,3)+' base · '+dec(Z.auc,3)+' AUC']
 ].map(a=>div('',a[0]+'<strong>'+a[1]+'</strong>'+sub(a[2]))).join(''))}
 ${note('Age-ordered tests. Token records on '+Z.n+' peers in 10 folds. No launch forecast.')}`;
 $('overview').innerHTML=div('',overview)+div('',evidence);
 $('more').onclick=e=>{
 const on=$('overview').classList.toggle('open'),b=e.target;
 b.textContent=on?'Hide evidence':'Show evidence';b.ariaExpanded=on;
 };
 $('checks').className=pass<checks.length?'bad':'';
 $('checks').innerHTML=button('method',`<b>${pass}/${checks.length} checks</b> · board.json ${fp} · ${N}/${N} prices & plans verified`,'','plain')+
 span('',`Review · ${flags.map(p=>detail(p)+' ('+esc(p.infra?p.category:'brand match')+')').join(' · ')} · farming withheld`);
 $('foot').innerHTML=`<span>Snapshot values. Missing records cannot prove absence.</span><span>ATLAS v2.3  /  ${L.totalProtocols} records  /  USD</span>`;
}
const getters={rank:r=>r.rank,name:r=>r.name,tvl:r=>r.tvl,change:r=>r.change7d,age:r=>r.yrs,peer:r=>r.peer,implied:r=>r.implied,be:r=>r.farm.tier.breakEvenPool,net:r=>r.farm.tier.base};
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
 $('insight').innerHTML=closest?`<b>Value vs. farming</b> · ${detail(R[0])} ranks first, but needs a ${pct(R[0].farm.tier.breakEvenPool)} pool to break even. ${detail(closest)} needs ${pct(closest.farm.tier.breakEvenPool)} at ${money(closest.farm.bestC)}. At 40% payout, ${R.filter(r=>r.farm.tier.bear<0).length}/${N} plans lose money.`:'No LEAN candidates at these assumptions.';

 $('bar').innerHTML='<h2>Value ranking</h2>'+div('tabs line',['',...Object.keys(G).filter(k=>G[k])].map(k=>button('grade',(k||'All')+' '+(k?G[k]:N),k,st.grade===k?'on':'')).join(''))+span('push',button('sort','Lowest break-even','be','plain')+button('wide',st.wide?'Compact view':'All columns')+button('csv','CSV')+button('json','JSON'));
 const select=(k,t)=>`<select data-set="${k}" aria-label="${t}"><option value="">${t}</option>${opt[k].map(([v,s])=>`<option value="${esc(v)}" ${st[k]===v?'selected':''}>${esc(s)}</option>`).join('')}</select>`;
 $('controls').innerHTML=`<input type="search" data-set="q" aria-label="Search protocols" placeholder="Search name or category" value="${esc(st.q)}">`+select('lane','All sources')+select('cat','Category')+select('chain','Chain')+select('tvl','TVL')+select('cls','Strategy')+button('reset','Reset','','plain')+span('push','Select up to 3 to compare');
}
function results(){
 const list=filtered(),shown=st.all?list:list.slice(0,st.c.length?6:7),dir=st.d==='asc'?'ascending':'descending';
 const heads=['Rank','Protocol','TVL','7d','Age','Peer status','Implied value','Break-even pool','Net at 1×'];
 const head=keys.map((k,i)=>`<th scope="col" ${st.s===k?'aria-sort="'+dir+'"':''}>${button('sort',heads[i],k,'plain')}</th>`).join('');
 const body=shown.map(r=>{
 const t=r.farm.tier,id=r.slug,ri=r.rankInterval;
 const pick=`<input type="checkbox" aria-label="Compare ${esc(r.name)}" data-act="pick" data-v="${id}" ${st.c.includes(id)?'checked':''}>`;
 const name=detail(r)+sub(span(r.lane,lanes[r.lane])+' · '+esc(r.category)+(st.wide?' · '+esc(r.chainInfo.chain):'')+(r.warning?' · Review':''));
 const peer=r.peer==null?'Excluded':`<meter min="0" max="1" value="${r.peer}"></meter> ${pct(r.peer,0)}`;
 const implied=`<b>${val(r.implied)}</b>${sub(val(r.p10)+' – '+val(r.p90))}`;
 return `<tr data-act="p" data-v="${id}" class="${st.c.includes(id)?'marked':''}">${cell(pick)}${cell('<b>'+r.rank+'</b>'+sub(ri.p10+'–'+ri.p90))}${cell(name)}${cell(val(r.tvl))}${cell(r.change7d==null?'n/a':signed(r.change7d,growth(r)))}${cell(age(r))}${cell(peer)}${cell(implied,'price')}${cell(pct(t.breakEvenPool)+sub(money(t.C)+' tier'))}${cell(label(r)+' '+signed(t.base)+(st.wide?sub(cash(t.hourly)+'/h net'):''))}</tr>`;
 }).join('');
 $('results').innerHTML=`<table class="board"><thead><tr><th scope="col"><span class="sr">Compare</span></th>${head}</tr></thead><tbody>${body||'<tr><td colspan="10">No matches. Clear a filter or reset to see every protocol.</td></tr>'}</tbody></table>`;
 $('end').innerHTML=`<b>${shown.length} of ${list.length} results</b>`+(shown.length<list.length||st.all?button('all',st.all?'Show fewer':'Show all '+list.length):'')+span('push','80% value band · Rank P10–90 from 200 refits · 1× pro rata if paid · 10% pool · 12 weeks · 5% carry/year');
 $('announce').textContent=list.length+' results, sorted by '+st.s+' '+dir;
}
function compare(){
 const area=$('compare');area.hidden=!st.c.length;$('insight').hidden=!!st.c.length;$('overview').hidden=!!st.c.length;
 if(area.hidden){area.innerHTML='';return;}
 const rr=st.c.map(s=>by.get(s)),tiers=rr.map(r=>E.farmTier(r,st.amount));
 area.innerHTML=div('line','<h2>Compare at equal capital</h2>'+E.TIERS.map(v=>button('amount',money(v),v,v===st.amount?'on':'')).join('')+button('clear','Clear comparison','','push'))+
 table(['Protocol','Network','All-in cost','No payout','40% payout','1× net','2× net','3× net','Pool to break even','Low value net'],rr.map((r,i)=>{
 const t=tiers[i];return row([detail(r)+sub(r.warning?'Review required':r.playbook.cls+' · '+dec(t.hours,1)+' hours'),esc(r.chainInfo.chain),money(t.cost),signed(-t.cost),signed(t.bear),signed(t.base),signed(t.x2),signed(t.x3),pct(t.breakEvenPool),signed(t.lowNet)]);
 }).join(''))+note('1× assumes a 10% pro rata pool less 30%. Low net uses the lower 80% bound at 1×. At 40% payout, '+tiers.filter(t=>t.bear<0).length+' of '+tiers.length+' fall below break-even. Grades use the best tier.');
}
const sheet=$('sheet');
function openSheet(name,meta,html){
 sheet.innerHTML=div('line dh',`<h2 id="title">${name}</h2>${span('meta',meta)}<form method="dialog" class="push"><button autofocus>Close</button></form>`)+html;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function renderDetail(r){
 const t=r.farm.tier,f=r.farm,ci=r.chainInfo,w=r.waterfall;
 const top=div('line facts',[
 ['TVL',val(r.tvl)],['7d change',growth(r)],['Listing age',age(r)],['Peer status',r.peer==null?'Excluded':pct(r.peer)],['Implied value',val(r.implied)],['80% value band',val(r.p10)+' – '+val(r.p90)],['Rank P10–90',r.rankInterval.p10+' – '+r.rankInterval.p90]
 ].map(([k,v])=>div('',k+'<strong>'+v+'</strong>')).join(''));
 const walk=title('From peers to value')+div('walk',Object.entries(w).map(([k,v],i)=>div('',k+sub(i?'×'+dec(v,3):val(v)))).join('')+div('','Result'+sub(money(r.implied))))+
 note((r.others.length?'Shared valuation with '+r.others.map(o=>esc(o.name)).join(', ')+'. ':'')+(r.extrapolated?'TVL outside the fitted range. ':'')+'Log TVL, signed growth, age and sector. A 5 pp move halves calm. Missing 7d terms use zero, age uses the training median. Families split by TVL.')+
 note('Omitting each family gives <b>'+r.dropRange.map(val).join(' – ')+'</b> across '+M.stressN+' refits.')+title('Nearest priced peers')+table(['Peer','TVL','Market cap','Held out','Miss'],r.nearestComps.map(p=>row([esc(p.name),val(p.tvl),val(p.mcap),val(p.heldValue),mul(Math.max(p.mcap/p.heldValue,p.heldValue/p.mcap))])).join(''))+
 title('Sensitivity to each input')+table(['Ridge term','Coefficient','90% bootstrap interval','WF without term'],M.coef.map(([b,lo,hi],i)=>row([['Log TVL','7d change','Maturity','7d calm'][i],dec(b,3),dec(lo,3)+' to '+dec(hi,3),'×'+dec(M.ablation[i].wfGeom,4)])).join(''))+
 note('Only log TVL excludes zero in 200 refits. WF geometric miss ×'+dec(V.wfGeom,4)+' with all terms, '+mul(M.ablation[5].wfGeom)+' without 7d. Both placebos raise it.');
 const ladder=title('Capital and break-even')+
 table(['Capital','Fees','Carry','Time','Total','Pool needed','Net at 1×','Pass'],f.ladder.map(a=>{
 const u=a.base;return row([money(a.C),money(u.fees,2),money(u.carry,2),money(u.timeCost,2),money(u.cost,2),pct(u.breakEvenPool),signed(u.base),a.passes.length+'/3'],a.C===t.C?'marked':'');
 }).join(''))+
 note('12 weeks · 5% annual carry · $25/h · 10% pool less 30% haircut. '+esc(ci.chain)+' at '+money(ci.txUsd,2)+'/tx is the lowest modeled fee on '+r.chains.length+' listed '+(r.chains.length===1?'network.':'networks.')+' Verify access and fees.');
 const steps=title('Conditional plan · '+money(t.C)+' on '+esc(ci.chain)+' · '+r.playbook.cls)+
 table(['When','Action','Tx','Cash + carry','Min'],r.plan.steps.map(s=>row([esc(s.day),esc(s.action),s.tx,money(s.cashUsd,2),s.min])).join('')+row(['Total','Including '+money(t.timeCost,2)+' of time → '+money(t.cost,2)+' all in',t.tx,money(r.plan.totalCashUsd,2),r.plan.totalMin],'marked'));
 const slider=(key,n,min,max,step,v)=>`<label>${n} <output id="o-${key}"></output><input aria-label="${n}" type="range" id="wi-${key}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
 const live=div('line',title('Test assumptions')+button('restore','Reset scenario','','plain push'))+
 div('sliders',slider('tvl','TVL',.5,2,.05,1)+slider('g','7d shift',-50,50,1,0)+slider('a','Age shift',-5,5,.1,0)+slider('c','Capital',1000,50000,1000,t.C)+slider('pool','Pool',1,20,.5,10)+slider('pay','Payout',0,100,5,100))+
 '<div id="sim" aria-live="polite"></div>';
 const info=`#${r.rank} · ${lanes[r.lane]} · ${esc(r.category)} · ${r.warning?esc(r.warning)+' · Withhold':'No token recorded'}`;
 openSheet(esc(r.name)+' '+label(r),info,top+div('cols',div('left',walk+live)+div('right',ladder+div('plan',steps)+div('risk',`<b>Exit rule</b> · Stop if the pool falls below ${pct(t.breakEvenPool,2)}, eligibility changes, or fees exceed the plan. Net ${signed(t.lowNet)} at the lower value bound, ${signed(t.bear)} at 40% payout and ${signed(-t.cost)} with no payout. Principal risk is additional.`))));
 simulate(r);
}
function simulate(r){
 const get=k=>+$('wi-'+k).value,tm=get('tvl'),g=get('g'),a=get('a'),cap=get('c'),pool=get('pool'),pay=get('pay');
 const implied=E.whatIf(L,r,tm,g?(r.change7d??0)+g:r.change7d,a?Math.max(0,(r.yrs??M.fit.age)+a):r.yrs);
 const t=E.farmTier({...r,tvl:r.tvl*tm,implied,p10:Math.max(1,Math.round(implied/Math.exp(V.band)))},cap,{...E.PRESETS.base,poolPct:pool/100}),net=t.gross*pay/100-t.cost;
 for(const [k,v] of Object.entries({tvl:tm+'×',g:sign(g)+g+' pp',a:sign(a)+a+'y',c:money(cap),pool:pool+'%',pay:pay+'%'}))$('o-'+k).textContent=v;
 $('sim').innerHTML=`Implied <b id="wi-res" data-exact="${implied}">${val(implied)}</b> · Net ${signed(net,cash(net,2))} · Pool needed <b>${pay?pct(t.breakEvenPool*100/pay):'No payout'}</b>`;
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
 const variants=[...M.ladder.slice(0,3),M.prior,M.v2,M.v22,V,M.huberCheck,M.curve,M.wide,...M.placebos];
 const names=['Sector median ratio','TVL alone','TVL + sector','Original M3','ATLAS v2','ATLAS v2.2','ATLAS v2.3','Huber IRLS','TVL hinge','All '+M.nAll+' peers','Placebo · hash','Placebo · length'];
 const results=title('Model checks on the same snapshot')+table(['Specification','LOO geom','WF median','WF geom','WF P90'],variants.map((m,i)=>row([names[i],...[m.looGeom,m.wfMed,m.wfGeom,m.tail].map(mul)],m===V?'marked':'')).join(''))+
 note(`${M.nComps} peers with cap ≥ $1M and cap/TVL 0.02–20. After 25 listings, each test trains on older records outside the family. The broad sample keeps extremes. Medians use log midpoints. This snapshot also informed model choice.`)+
 note(`${M.wins} of ${V.runs.length} errors beat v2. ${M.within2} land within 2×. P90 falls from ${mul(M.v22.tail)} in v2.2 to ${mul(V.tail)}.`)+mistakes+
 note(`Ridge λ 10. Weights ∝ √(1 + years) × (1 + calm), mean 1. Calm halves at a 5 pp move. Sector includes a service group and rarity. Signed growth, maturity and individual sectors get a 12× penalty. Growth spans −50% to +100%. Absolute family holdout errors set bands. Nested 10-fold miss ${mul(V.nested)}. TVL rank correlation ${dec(M.rhoTvl)}.`)+
 title('Recorded status')+note(`Logistic fit on ${Z.n} peers uses size, age, 7d, sector, chain overlap and other TVL under the same brand stem. Families stay in one fold. No related token labels. Status never affects value or rewards. Baseline Brier ${dec(Z.base,3)}.`)+statusBins;
 const cost=title('Farm assumptions · hypothetical payout')+table(['Preset','Pool','Haircut','Time','Passing'],Object.entries(E.PRESETS).map(([k,p])=>row([k,pct(p.poolPct,0),pct(p.tgeHaircut,0),money(p.hurdle)+'/h',R.filter(r=>r.farm.ladder.some(a=>a.passes.includes(k))).length])).join(''))+
 note(`Gross if paid = value × pool × (1 − haircut) × capital / (TVL + capital). Assumes full principal recovery. At the low bound, ${R.filter(r=>r.farm.tier.lowNet>=0).length} of ${N} selected plans cover costs at 1×. No rewards are verified.`)+
 note('Share is a proxy. Each leg costs 5 bps plus slippage of 5 × capital / TVL capped at 3%. Assumed gas per tx is $4 on L1, $0.15 L2, $0.05 alt-L1, $1 elsewhere.')+
 note('Pass if net ≥ half of cost. Best tier passes 3 (ROBUST), 2 (LEAN), 1 (SPEC) or 0 (SKIP). Review flags always skip.')+
 title('Integrity · '+fp)+div('audit',checks.map(([k,ok])=>span(ok?'pos':'neg',(ok?'Pass · ':'Fail · ')+k)).join(''));
 openSheet('Method & tests',S.as_of,div('cols',div('',results)+div('',cost)));
}
function screen(){
 const top=L.items.filter(p=>!p.hasTok).sort((a,b)=>b.tvl-a.tvl).slice(0,20);
 openSheet('The TVL top 20','Before screening · no token recorded',table(['TVL rank','Protocol','TVL','Category','Screen','Value rank'],top.map((p,i)=>{
 const r=by.get(p.slug);
 return row([i+1,r?detail(r):esc(p.name),val(p.tvl),esc(p.category),r?'Retained':esc(p.whyNotRanked),r?'#'+r.rank:'Excluded'],r?'marked':'');
 }).join('')));
}
function excluded(){
 openSheet('Excluded protocols',L.notRanked.length+' records · sorted by TVL',div('ex',table(['Name','TVL','Category','Evidence','Reason'],L.notRanked.map(r=>row([esc(r.name),val(r.tvl),esc(r.category),r.lane,esc(r.whyNotRanked)])).join(''))));
}
function plot(){
 const seen=new Set(filtered().map(r=>r.slug)),ly=r=>Math.log10(r.implied),logs=R.map(ly),lo=Math.min(...logs),hi=Math.max(...logs),years=Math.max(...R.map(r=>r.yrs));
 const x=y=>80+1090*Math.log(1+y)/Math.log(1+years),y=l=>390-350*(l-lo)/(hi-lo);
 const marks=R.slice().sort((a,b)=>b.tvl-a.tvl).map(r=>`<circle data-act="p" data-v="${r.slug}" cx="${r.yrs==null?1250:x(r.yrs)}" cy="${y(ly(r))}" r="${Math.min(21,3+Math.sqrt(r.tvl/7e6))}" fill="${r.farm.label==='SKIP'?'#b44432':r.farm.label==='SPEC'?'#ae7925':'#067969'}" opacity="${seen.has(r.slug)?.82:.08}" stroke="${r.onWatchlist?'#162e2a':'white'}"><title>${esc(r.name)} · ${val(r.implied)} · ${r.farm.label}</title></circle>`).join('');
 const axes=[0,.5,1,2,3,5].filter(a=>a<=years).map(a=>`<text x="${x(a)}" y="436">${a}y</text>`).join('')+[6,6.5,7,7.5,8].filter(a=>a<=hi&&a>=lo).map(a=>`<path d="M70 ${y(a)}H1290" stroke="#cbd6cc"/><text x="4" y="${y(a)}">${val(10**a)}</text>`).join('');
 openSheet('Valuation atlas',seen.size+' in view · Click a protocol to inspect',div('plot',`<svg viewBox="0 0 1300 450" role="img" aria-label="Implied value by age of listing">${axes}<text x="1214" y="436">Unknown</text>${marks}</svg>`+note('Log listing age and implied value. Larger circles have more TVL. Watchlist rows have dark outlines. Green is Lean or Robust, amber is Spec and red is Skip. The ranking table provides the same entries by keyboard.')));
}
function download(kind){
 const rows=filtered().map(r=>({...B[r.rank-1],tvl_usd:r.tvl,change_7d:r.change7d,peer_status:r.peer??null,net_usd:+dec(r.farm.tier.base)}));
 const text=kind==='json'?JSON.stringify(rows,null,2):[Object.keys(rows[0]||{}).join(','),...rows.map(r=>Object.values(r).map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n');
 const a=D.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download='atlas-v2.3.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function draw(){controls();compare();results();save();}
D.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-act]');if(!el)return;
 const {act:k,v}=el.dataset;
 if(k==='p'){st.p=v;save();return renderDetail(by.get(v));}
 if(k==='method')return method();
 if(k==='screen')return screen();
 if(k==='excluded')return excluded();
 if(k==='wide'){st.wide=!st.wide;if(!st.wide&&st.s==='peer'){st.s='rank';st.d='asc'}}
 if(k==='plot')return plot();
 if(k==='restore'){sheet.querySelectorAll('input').forEach(e=>e.value=e.defaultValue);return simulate(by.get(st.p));}
 if(k==='csv'||k==='json')return download(k);
 if(k==='pick')st.c=el.checked?[...st.c,v].slice(-3):st.c.filter(s=>s!==v);
 if(k==='grade'){st.grade=v;st.all=false;}
 if(k==='amount')st.amount=+v;
 if(k==='clear')st.c=[];
 if(k==='sort'){st.d=el.closest('th')&&st.s===v?(st.d==='asc'?'desc':'asc'):['rank','name','be'].includes(v)?'asc':'desc';st.s=v;}
 if(k==='all')st.all=!st.all;
 if(k==='reset'){Object.keys(st).forEach(k=>delete st[k]);Object.assign(st,base);}
 draw();
 const replacement=[...D.querySelectorAll('[data-act="'+k+'"]')].find(e=>e.dataset.v===v&&e.tagName===el.tagName);
 replacement?.focus({preventScroll:true});
});
D.addEventListener('input',e=>{
 const k=e.target.dataset.set;
 if(k){st[k]=e.target.value;st.all=false;results();save();}
 else if(e.target.id.startsWith('wi-'))simulate(by.get(st.p));
});
sheet.addEventListener('close',()=>{st.p='';save();});
function load(){read();draw();if(st.p)renderDetail(by.get(st.p));else if(sheet.open)sheet.close();}
window.addEventListener('hashchange',load);
cover();load();
})();
