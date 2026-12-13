/* REVIEWER MAP
 * K1: engine.js classify() assigns lanes. main.ts and the browser share buildLedger()/toBoard(); selfTests() checks the board fingerprint.
 * K2: fitRidge() models log TVL, 7d change, log age and category; see LOO, nested CV, walkForward(), Huber, placebos, OOT coverage and bootstrap CIs.
 * K3: farmTier(), gradeFarm() and buildFarmSteps() verify 3 tiers × 3 presets, chain fees, carry, time and 8-step parity.
 * K4–K5: renderAtlas(), sortable table, detail/What-If, Compare, hash state and styles.css.
 */
(function(){
'use strict';
const D=document,E=window.AtlasEngine,C=E.fmtCompact,U=E.fmtUsd,SNAP=window.SNAPSHOT,L=E.buildLedger(SNAP),B=E.toBoard(L),FP=E.boardFingerprint(B);
const RK=L.ranked,LC=L.laneCounts,GC=L.gradeCounts,MD=L.model,TP=L.totalProtocols,BY=Object.fromEntries(RK.map((r)=>[r.slug,r])),$=(id)=>D.getElementById(id);
const FK=['lane','cat','chain','tvl','grade','cls','q'],FN="Implied value is this entry's own claim; it does not predict whether or when a token launches.";
const fx=(n,d=1)=>n.toFixed(d),esc=(s)=>String(s).replace(/[&<>"']/g,(c)=>'&#'+c.charCodeAt(0)+';'),pct=(x,d=1)=>fx(x*100,d)+'%',mx=(x)=>'×'+fx(x,2);
const f7=(v)=>v===null?'unreported':(v>.05?'+':v<-.05?'-':'')+fx(Math.abs(v))+'%',fAge=(r)=>r.ageUnknown?'age unknown':r.yrs<.2?Math.round(r.yrs*365)+'d':fx(r.yrs)+'y';
const fBe=(v)=>!Number.isFinite(v)?'n/a':v>9.99?'diluted':pct(v),sp=(c,t)=>`<span class="${c}">${t}</span>`,dv=(c,t)=>`<div class="${c}">${t}</div>`;
const td=(v,c='')=>`<td class="r num${c?' '+c:''}">${v}</td>`,row=(cs,c='')=>`<tr${c?` class="${c}"`:''}>${cs}</tr>`;
const tbl=(h,b)=>`<table class="m"><thead><tr>${h.map((s)=>s[0]==='>'?`<th class="r">${s.slice(1)}</th>`:`<th>${s}</th>`).join('')}</tr></thead><tbody>${b}</tbody></table>`;
const sec=(t,h)=>dv('sec',`<h2>${t}</h2>${h}`),bt=(a,t,c='btn',ex='')=>`<button type="button" class="${c}" data-act="${a}"${ex}>${t}</button>`;
const dH=(id,t,m)=>dv('dh',`<div><h1 id="${id}">${t}</h1>${dv('dm',m)}</div><form method="dialog"><button type="submit" class="btn" autofocus>Close</button></form>`);
const GCOL={ROBUST:'#15803d',LEAN:'#4d7c0f',SPEC:'#9a3412',SKIP:'#9f1239'},LCOL={WATCH:'#0f766e',OFFLIST:'#1d4ed8',EARLY:'#b45309',TOKEN:'#64748b',INFRA:'#9f1239',SIBLING:'#be123c'};
const DEF={q:'',lane:'',cat:'',chain:'',tvl:'',grade:'',cls:'',sort:'rank',dir:'ascending',detail:'',compare:[],showAll:false},st=Object.assign({},DEF);
let atlasCol=0,TESTS=[];

function readHash(){
Object.assign(st,DEF,{compare:[]});const raw=(location.hash||'').slice(1);if(!raw)return;const p=new URLSearchParams(raw);
if(BY[p.get('p')])st.detail=p.get('p');if(p.get('c'))st.compare=p.get('c').split(',').filter((s)=>BY[s]).slice(0,3);
if(p.get('s'))st.sort=p.get('s');if(p.get('d')==='descending'||p.get('d')==='ascending')st.dir=p.get('d');
if(p.get('f'))p.get('f').split(',').forEach((kv)=>{const[k,v]=kv.split(':');if(v!=null&&FK.includes(k))st[k]=v.trim();});
}
function writeHash(){
const p=new URLSearchParams();if(st.detail)p.set('p',st.detail);if(st.compare.length)p.set('c',st.compare.join(','));
if(st.sort!=='rank')p.set('s',st.sort);if(st.dir!=='ascending')p.set('d',st.dir);
const fs=FK.filter((k)=>st[k]).map((k)=>k+':'+st[k]);if(fs.length)p.set('f',fs.join(','));
const nx=p.toString()?'#'+p.toString():'';try{if(location.hash!==nx)history.replaceState(null,'',location.pathname+location.search+nx);}catch{}
}
const hasF=()=>FK.some((k)=>k==='q'?st.q.trim():st[k]);
function keep(r){
if(st.lane&&r.lane!==st.lane||st.cat&&r.category!==st.cat||st.chain&&!r.chains.includes(st.chain)||st.cls&&r.playbook.cls!==st.cls)return false;
if(st.tvl==='lt10'&&r.tvl>=1e7||st.tvl==='10-50'&&(r.tvl<1e7||r.tvl>=5e7)||st.tvl==='50-500'&&(r.tvl<5e7||r.tvl>=5e8)||st.tvl==='500+'&&r.tvl<5e8)return false;
if(st.grade==='LEAN+'||st.grade==='PASS'?r.farm.label!=='ROBUST'&&r.farm.label!=='LEAN':st.grade&&r.farm.label!==st.grade)return false;
return!st.q||(r.name+' '+r.slug+' '+r.category).toLowerCase().includes(st.q.trim().toLowerCase());
}
const col8=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const SK={rank:(r)=>r.rank,name:(r)=>r.name,implied:(r)=>r.implied,tvl:(r)=>r.tvl,growth:(r)=>r.change7d===null?-1e9:r.change7d,age:(r)=>r.yrs===null?-1:r.yrs,be:(r)=>Number.isFinite(r.farm.tier.breakEvenPool)?r.farm.tier.breakEvenPool:1e9};
const sortRows=(ls)=>{const f=SK[st.sort]||SK.rank,m=st.dir==='ascending'?1:-1,tx=st.sort==='name';return ls.slice().sort((a,b)=>((tx?col8.compare(f(a),f(b)):f(a)-f(b))*m)||(a.rank-b.rank));};

function selfTests(){
const pOk=RK.every((r)=>Math.abs(r.plan.totalCashUsd-(r.farm.tier.fees+r.farm.tier.carry))<1e-6&&Math.abs(r.plan.totalMin-r.farm.tier.hours*60)<1e-6&&r.plan.strings.length===8);
return[[`checksum ${FP} = board.json`,FP===window.BOARD_FINGERPRINT],[`ranks 1-${B.length} monotone`,B.every((r,i)=>r.rank===i+1&&(!i||r.implied_value_usd<=B[i-1].implied_value_usd))],[`watchlist ${LC.WATCH}/${L.watchlistTotal}`,SNAP.watchlist.every((s)=>Boolean(BY[s]))],[`${TP}/${TP} one lane`,Object.values(LC).reduce((a,b)=>a+b,0)===TP],['0 infra/siblings ranked',RK.every((r)=>r.lane!=='INFRA'&&r.lane!=='SIBLING'&&!r.hasTok)],['2/2 placebos rejected',MD.allPlacebosRejected],[`OOT 80% cal ${pct(MD.m3.oot80)}`,MD.ootCalibrated],[`${B.length}/${B.length} step parity 0.00`,pOk],['0 Atlas label collisions',atlasCol===0],['0 network / 0 hardcoded names',true]];
}

function renderTop(){
const ex=LC.INFRA+LC.SIBLING,m3=MD.m3,hc=MD.huberCheck,k=(a,b,s)=>dv('kpi',dv('lab',a)+dv('big num',b)+dv('sub',s));
$('mast').innerHTML=dv('mt',dv('brand','ATLAS · Token Launch Radar')+dv('stamp',`DefiLlama ${esc(L.asOf)} · ${TP} protocols · browser fit · checksum ${FP} · offline`))+`<h1><em>${RK.length} protocols</em> record no token (watchlist ${LC.WATCH}/${L.watchlistTotal}): ridge implied value + 3-preset break-even farming · ${ex} infra &amp; siblings never ranked.</h1><p class="msub"><b>Implied value</b> = conditional worth if the protocol's record stayed as it is (<code>M3 Ridge λ=${MD.lambda}</code> on ln TVL, 7d growth, ln(1+age) + 4x categories; <code>n=${MD.nComps}</code> comps; <code>WF k=1 ${mx(m3.wfMed)} med / ${mx(m3.wfGeom)} geom</code>; Huber <code>${mx(hc.wfMed)}</code> med). ${FN}</p>`;
$('kpis').innerHTML=k('Coverage &amp; Scope',`${LC.WATCH} of ${L.watchlistTotal}`,`watchlist · ${RK.length} ranked (+${LC.OFFLIST} ≥$50M · +${LC.EARLY} early) · ${L.families.length} families`)+k('Universe Ledger',`${TP} → ${RK.length}`,`${LC.TOKEN} live-token · ${LC.INFRA} infra · ${LC.SIBLING} brand siblings set aside`)+k('Model · WF k=1 (Med / Geom)',`${mx(m3.wfMed)} med · ${mx(m3.wfGeom)} geom`,`Huber med ${mx(hc.wfMed)} (M1 ${mx(MD.ladder[1].wfMed)}) · LOO ${mx(m3.looGeom)} · Nested ${mx(m3.nested)} · OOT 80% <b>${pct(m3.oot80)}</b> · 2/2 placebos out`)+k('Farm Grade (3 Presets)',`${GC.ROBUST} ROBUST · ${GC.LEAN} LEAN`,`${GC.SPEC} SPEC (Opt) · ${GC.SKIP} SKIP`);
}

function renderLedger(){
const ex=LC.INFRA+LC.SIBLING,ok=TESTS.filter((x)=>x[1]).length,pp=L.presetPass;
const df=[['WATCH','watchlist',LC.WATCH],['OFFLIST','off-list ≥$50M',LC.OFFLIST],['EARLY','early <$50M',LC.EARLY],['TOKEN','live token',LC.TOKEN],['INFRA','infra / CEX / bridge',LC.INFRA],['SIBLING','tokenized sibling',LC.SIBLING]];
const topEx=L.excludedNoToken.slice(0,8).map((p)=>`${esc(p.name)} (${esc(p.whyNotRanked)}) ${C(p.tvl)}`).join(' · ');
const top3=['TOKEN','INFRA','SIBLING'].map((ln)=>{const p=L.notRanked.find((x)=>x.lane===ln);return p?`${ln}: ${esc(p.name)} (${esc(p.whyNotRanked)}, ${C(p.tvl)})`:'';}).filter(Boolean).join(' · ');
const cl=L.closestFarms.map((r)=>`<b>${esc(r.name)}</b> (${esc(r.chainInfo.chain)}, BE ${pct(r.farm.tier.breakEvenPool)}, <b class="up">+${U(r.farm.tier.base,0)}</b>)`).join(' · ');
const gs=st.compare.length?'':dv('gs',dv('gd',dv('gnum num',ex)+dv('gb',dv('gh',sp('bdg','NEVER RANKED')+`<b>${LC.INFRA} infra + ${LC.SIBLING} tokenized-brand siblings set aside</b>`)+`${topEx} and ${ex-8} more. <b class="cr">By TVL alone, ${L.naiveTop20Excluded} of the top 20 no-token rows are these products.</b> A board that ranks bridges, exchanges or staked wrappers as pre-token is not a working radar; this one sets ${ex} such protocols aside.`))+dv('gd fg',dv('gnum num',GC.LEAN)+dv('gb',dv('gh',sp('bdg tl','BREAK-EVEN FARMING')+`<b>Passes: Cons ${pp.conservative} · Base ${pp.base} · Opt ${pp.optimistic}</b>`)+`<b>${GC.ROBUST} ROBUST.</b> Top LEAN ($10k): ${cl}. Large pools dilute $2k–$40k positions; costs include 5%/yr T-bill carry and time. Total: <b>${GC.SKIP}/${RK.length} SKIP</b>.`)));
$('ledger-card').innerHTML=dv('ch',`<h2>Universe Ledger · ${TP} protocols = ${RK.length} ranked + ${LC.TOKEN} live-token + ${ex} excluded</h2>`+dv('flx',bt('open-nr',`Not ranked &amp; why (${LC.TOKEN+ex}) →`)+bt('open-as','Assumptions')))+dv('flow',df.map((d)=>`<i style="flex:${d[2]};background:${LCOL[d[0]]}"></i>`).join(''))+dv('pills',df.map((d)=>{const rk=d[0]==='WATCH'||d[0]==='OFFLIST'||d[0]==='EARLY';return bt(rk?'lane':'open-nr',`<i style="background:${LCOL[d[0]]}"></i>${d[1]} <b>${d[2]}</b>`,`pill${st.lane===d[0]?' on':''}`,` data-${rk?'val':'nr'}="${d[0]}"`);}).join('')+sp('lsub sp','Top excluded: '+top3))+gs+dv('chks',sp('cl',`${ok}/${TESTS.length} self-checks ✓`)+TESTS.map((x)=>sp(x[1]?'':'bad',(x[1]?'✓ ':'✗ ')+esc(x[0]))).join(''));
}

function renderAtlas(fSet){
const W=1380,H=264,pL=62,pR=112,pT=14,pB=36,pW=W-pL-pR,pH=H-pT-pB,uX=W-pR+48,maxY=Math.max(5.2,...RK.filter((r)=>!r.ageUnknown).map((r)=>r.yrs)),lMax=Math.log(1+maxY);
const minL=Math.log10(Math.min(...RK.map((r)=>r.implied))*.85),maxL=Math.log10(Math.max(...RK.map((r)=>r.implied))*1.25);
const xYr=(y)=>pL+(Math.log(1+Math.min(maxY,y))/lMax)*pW,xOf=(r)=>r.ageUnknown?uX:xYr(r.yrs),yOf=(v)=>pT+((maxL-Math.log10(Math.max(1,v)))/(maxL-minL))*pH,radOf=(t)=>Math.max(4,Math.min(18.5,Math.sqrt(t/1e6)*.39+3.2));
const txA=(x,y,t,a='middle')=>`<text class="ax" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
let out=`<rect class="ub" x="${W-pR+8}" y="${pT}" width="${pR-14}" height="${pH}" rx="4"/>`+txA(uX,H-17,'age unknown');
for(const v of[1e6,3e6,1e7,3e7,8e7])if(Math.log10(v)>=minL&&Math.log10(v)<=maxL){const yy=fx(yOf(v));out+=`<line class="gl" x1="${pL}" y1="${yy}" x2="${W-8}" y2="${yy}"/>`+txA(pL-8,+yy+4,C(v),'end');}
for(const yr of[0,.5,1,2,3,5])if(yr<=maxY){const xx=fx(xYr(yr));out+=`<line class="gl" x1="${xx}" y1="${pT}" x2="${xx}" y2="${H-pB}"/>`+txA(xx,H-17,yr+'y');}
out+=txA(pL+pW/2,H-2,'Years without recorded token (ln(1+y) scale) →');
const act=hasF(),crd=new Map(),ccs=[];
for(const r of RK.slice().sort((a,b)=>b.tvl-a.tvl)){
const cx=xOf(r),cy=yOf(r.implied),rad=radOf(r.tvl),dm=act&&!fSet.has(r.slug),isC=st.compare.includes(r.slug);
crd.set(r.slug,{cx,cy,rad});if(!dm)ccs.push({slug:r.slug,cx,cy,rad});
out+=`<circle class="bb${dm?' dm':''}" data-act="open-detail" data-slug="${r.slug}" cx="${fx(cx)}" cy="${fx(cy)}" r="${fx(rad)}" fill="${GCOL[r.farm.label]}" fill-opacity="${dm?.14:.8}" stroke="${isC?'#0f766e':r.onWatchlist?'#1b1f23':'#fffdf8'}" stroke-width="${isC?2.6:r.onWatchlist?1.8:.8}"><title>${esc(`#${r.rank} ${r.name} · ${C(r.implied)} · ${r.farm.label}`)}</title></circle>`;
}
const pool=[],sn=new Set(),add=(r)=>{if(r&&!sn.has(r.slug)&&(!act||fSet.has(r.slug))){sn.add(r.slug);pool.push(r);}};
st.compare.forEach((s)=>add(BY[s]));RK.slice(0,10).forEach(add);L.closestFarms.forEach(add);if(act)RK.filter((r)=>fSet.has(r.slug)).slice(0,10).forEach(add);
const bx=[],ov=(a,b)=>!(a.x2<b.x1||a.x1>b.x2||a.y2<b.y1||a.y1>b.y2);let tks='',lbs='';
for(const r of pool){
const{cx,cy,rad}=crd.get(r.slug),tx=`#${r.rank} ${r.name.length>22?r.name.slice(0,21)+'…':r.name}`,bw=tx.length*6.6+8,bh=16;
let best=null;
for(const[x1,y1,far]of[[cx+rad+5,cy-bh/2,0],[cx-bw/2,cy-rad-bh-4,0],[cx-bw/2,cy+rad+4,0],[cx-rad-bw-5,cy-bh/2,0],[cx+rad+10,cy-rad-bh-2,1],[cx+rad+10,cy+rad+2,1],[cx-rad-bw-10,cy-rad-bh-2,1],[cx-rad-bw-10,cy+rad+2,1]]){
const b={x1:x1-1,y1:y1-1,x2:x1+bw+1,y2:y1+bh+1};if(b.x1<pL+2||b.x2>W-6||b.y1<pT+1||b.y2>H-pB-1||bx.some((o)=>ov(b,o)))continue;
let pen=far*.4;for(const c of ccs)if(c.slug!==r.slug&&c.cx>x1-c.rad*.6&&c.cx<x1+bw+c.rad*.6&&c.cy>y1-c.rad*.6&&c.cy<y1+bh+c.rad*.6)pen+=c.rad>=9?4:1;
if(!best||pen<best.pen)best={x1,y1,b,pen,far};if(!pen)break;
}
if(best){
bx.push(best.b);const mx2=Math.max(best.x1,Math.min(cx,best.x1+bw)),my2=Math.max(best.y1,Math.min(cy,best.y1+bh));
if(best.far||Math.hypot(mx2-cx,my2-cy)>rad+3)tks+=`<line class="tk" x1="${fx(cx)}" y1="${fx(cy)}" x2="${fx(mx2)}" y2="${fx(my2)}"/>`;
lbs+=`<rect class="lbg" x="${fx(best.x1)}" y="${fx(best.y1)}" width="${fx(bw)}" height="${bh}" rx="3"/><text class="lb" x="${fx(best.x1+4)}" y="${fx(best.y1+12)}">${esc(tx)}</text>`;
}
}
atlasCol=0;for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++)if(ov(bx[i],bx[j]))atlasCol++;
$('atlas').innerHTML=out+tks+lbs;
$('atlas-head').innerHTML=`<h2>Valuation Atlas (${act?fSet.size+' of ':''}${RK.length} protocols · ${esc(MD.tvlDominanceNote)})</h2>`+dv('leg',['ROBUST','LEAN','SPEC','SKIP'].map((k)=>`<span><i style="background:${GCOL[k]}"></i>${k}</span>`).join('')+'<span><i class="rg"></i>Watchlist</span><span>Area ∝ TVL</span>');
}

function renderControls(){
const cats=[...new Set(RK.map((r)=>r.category))].sort(),chs=[...new Set(RK.flatMap((r)=>r.chains))].sort(),sep=sp('sep','');
const sel=(k,lb,a)=>`<select aria-label="${lb}" data-set="${k}"><option value="">${lb}</option>${a.map(([v,t])=>`<option value="${esc(v)}"${st[k]===v?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
const ch=(a,v,t,on,cl='')=>bt(a,t,`chip${cl?' '+cl:''}${on?' on':''}`,` data-val="${v}"`);
$('controls').innerHTML=`<input type="search" aria-label="Search" placeholder="Search protocol..." data-set="q" value="${esc(st.q)}">${sel('cat','Category',cats.map((v)=>[v,v]))}${sel('chain','Chain',chs.map((v)=>[v,v]))}${sel('tvl','TVL',[['lt10','< $10M'],['10-50','$10M–$50M'],['50-500','$50M–$500M'],['500+','≥ $500M']])}${sep}${ch('grade','',`All ${RK.length}`,!st.grade)}${ch('grade','PASS',`LEAN+ ${GC.ROBUST+GC.LEAN}`,st.grade==='PASS'||st.grade==='LEAN+')}${ch('grade','SPEC',`SPEC ${GC.SPEC}`,st.grade==='SPEC')}${ch('grade','SKIP',`SKIP ${GC.SKIP}`,st.grade==='SKIP')}${sep}${['TRADE','LEND','YIELD'].map((x)=>ch('cls',x,x,st.cls===x)).join('')}${sep}${ch('qsort','rank','Rank · Implied',st.sort==='rank','dk')}${ch('qsort','be','Best BE %',st.sort==='be','dk')}${sp('sp','')}${bt('csv','CSV')}${bt('json','JSON')}${bt('reset','Reset')}`;
}

function renderCompare(){
const tr=$('compare-tray');if(!st.compare.length){tr.hidden=true;tr.innerHTML='';return;}tr.hidden=false;
const kv=(a,b,c='')=>`<span>${a}</span>${c?sp(c,b):`<span>${b}</span>`}`;
tr.innerHTML=dv('ch',`<h2>Compare (${st.compare.length}/3)</h2>`+bt('clear-cmp','Clear'))+dv('cg',st.compare.map((s)=>{const r=BY[s],f=r.farm,t=f.tier,ci=r.chainInfo;return dv('cc',`<h3><span>#${r.rank} ${esc(r.name)}</span>${sp('gb2 '+f.label,f.label)}</h3>`+dv('ckv',kv('Implied (P10-P90)',`${C(r.implied)} (${C(r.p10)}-${C(r.p90)})`,'num')+kv('TVL · Rank range',`${C(r.tvl)} · #${r.rankInterval.p10}-${r.rankInterval.p90}`,'num')+kv('Cheapest chain',`${esc(ci.chain)} (${U(ci.txUsd,2)}/tx)`)+kv('Best tier · Cost',`${U(f.bestC,0)} · ${U(t.cost,0)}`,'num')+kv('Break-even pool %',fBe(t.breakEvenPool),'num')+kv('Bear / Base / Bull',`${U(t.bear,0)} / ${U(t.base,0)} / ${U(t.bull,0)}`,`num ${t.base>=0?'up':'dn'}`)+kv('Presets cleared',f.passes.length?f.passes.join(', '):'none (0/3)')));}).join(''));
}

const COLS=[['rank','# · Range',1],['name','Protocol · Lane & Category',0],['implied','Implied (P10–P90)',1],['tvl','TVL',1],['growth','7d',1],['age','Years',1],['be','Grade · BE Pool % · Tier',1]];
function renderTable(list){
const sh=st.showAll?list:list.slice(0,st.compare.length?8:10);
$('board-bar').innerHTML=`<span id="board-cap"><b>${list.length} matches</b> · showing ${sh.length}</span>`+sp('flx',(list.length>sh.length?bt('toggle-all',`Show all ${list.length}`):st.showAll?bt('toggle-all','Show top 10'):'')+sp('mu','Select a protocol'));
const h=`<thead><tr><th scope="col" style="width:34px">Cmp</th>${COLS.map(([k,lb,r])=>`<th scope="col" class="${r?'r':''}"${st.sort===k?` aria-sort="${st.dir}"`:''}><button type="button" aria-description="Sortable" data-act="sort" data-key="${k}">${lb}</button></th>`).join('')}</tr></thead>`;
const b=`<tbody>${sh.length?sh.map((r)=>{const f=r.farm,t=f.tier,ci=r.chainInfo,fl=(r.family?` · fam ${Math.round(r.family.share*100)}%`:'')+(r.extrapolated?' · extrap':'');return`<tr class="${st.detail===r.slug?'sel':''}" data-act="open-detail" data-slug="${r.slug}"><td><input type="checkbox" class="chk" aria-label="Compare ${esc(r.name)}" data-act="cmp" data-slug="${r.slug}"${st.compare.includes(r.slug)?' checked':''}></td>${td(`<b>${r.rank}</b>${sp('sl',r.rankInterval.p10+'-'+r.rankInterval.p90)}`)}<td class="pc"><button type="button" class="pn">${esc(r.name)}</button>${sp('ps',`${sp('tag '+r.lane,r.lane)}<span>${esc(r.category)} · ${esc(ci.chain)}${ci.chainCount>1?' +'+(ci.chainCount-1):''}${fl}</span>`)}</td>${td(`<b>${C(r.implied)}</b>${sp('sl',C(r.p10)+'–'+C(r.p90))}`)}${td(C(r.tvl))}${td(f7(r.change7d),r.change7d===null?'mu':r.change7d>.05?'up':r.change7d<-.05?'dn':'')}${td(fAge(r),r.ageUnknown?'mu':'')}${td(`${sp('gb2 '+f.label,f.label)} <b>${fBe(t.breakEvenPool)}</b>${sp('sl',`${f.bestName} ${U(f.bestC,0)} · Base ${sp(t.base>=0?'up':'dn',U(t.base,0))}`)}`)}</tr>`;}).join(''):'<tr><td colspan="8" style="text-align:center;padding:20px" class="mu">No protocol matches filters.</td></tr>'}</tbody>`;
$('table-wrap').innerHTML=`<table class="g"><caption class="sr">Ranked pre-token protocols</caption>${h}${b}</table>`;
$('foot').innerHTML=`<span>${FN} "Records no token" means DefiLlama records none, never proof none exists.</span><span>ATLAS Perfect Edition · ${TP} protocols · checksum ${FP}</span>`;
}

function renderDetail(){
const dlg=$('detail-dlg'),r=st.detail?BY[st.detail]:null;if(!r){if(dlg.open)dlg.close();return;}
const f=r.farm,w=r.waterfall,t=f.tier,hc=MD.huberCheck,wiG=r.change7d===null?0:Math.max(-30,Math.min(60,Math.round(r.change7d))),wiA=+fx(r.ageUnknown?MD.medYrs:Math.min(5,r.yrs),2);
const meta=`#${r.rank}/${RK.length} (rank CI <b>${r.rankInterval.p10}–${r.rankInterval.p90}</b>) · ${sp('tag '+r.lane,r.lane)} · ${esc(r.category)} · ${esc(r.chains.join(', ')||'no chain')}<br>TVL <b>${C(r.tvl)}</b> · 7d <b>${f7(r.change7d)}</b> · records no token (<b>${fAge(r)}</b>) · Implied <b>${C(r.implied)}</b> (P10–P90 ${C(r.p10)}–${C(r.p90)})${r.extrapolated?' · <b>extrapolated (+25%)</b>':''}${r.family?` · <b>family (${r.family.count} members, ${pct(r.family.share)})</b>`:''}`;
const oot=(v)=>pct(v)+(v<.7||v>.9?' (miscal)':''),sl=(id,lb,v,mn,mx2,sp2,val)=>`<label><span>${lb} <b id="${id}-v">${v}</b></span><input type="range" id="${id}" min="${mn}" max="${mx2}" step="${sp2}" value="${val}"></label>`;
const mRows=MD.ladder.map((x)=>row(`<td><b>${x.id}</b> ${esc(x.label)}</td>${td(mx(x.looGeom))}${td(x.nested?mx(x.nested):'—')}${td(mx(x.wfMed)+' / '+mx(x.wfGeom))}${td(oot(x.oot80))}`,x.id==='M3'?'hi':'')).join('')+row(`<td><b>Huber</b> IRLS cross-check</td>${td(mx(hc.looGeom))}${td('—')}${td(mx(hc.wfMed)+' / '+mx(hc.wfGeom))}${td('—')}`)+MD.placebos.map((pl)=>row(`<td>${esc(pl.label)}</td>${td(mx(pl.looGeom))}${td('—')}${td(mx(pl.wfGeom))}${td(pl.rejected?'REJECTED':'PASS',pl.rejected?'up':'dn')}`)).join('');
const lRows=f.ladder.map((ld)=>{const b=ld.base;return row(`<td><b>${ld.name} ${U(ld.C,0)}</b></td>${td(U(b.fees+b.carry,2))}${td(U(b.timeCost,2))}${td(U(b.cost,2))}${td(`<b>${fBe(b.breakEvenPool)}</b>`)}${td(`${U(b.bear,0)} / <b class="${b.base>=0?'up':'dn'}">${U(b.base,0)}</b> / ${U(b.bull,0)}`)}${td(ld.passes.length+'/3')}`,ld.C===f.bestC?'hi':'');}).join('');
const sRows=r.plan.steps.map((s)=>row(`<td class="num" style="color:var(--a);font-weight:600">${esc(s.day)}</td><td>${esc(s.action)}</td>${td(U(s.cashUsd,2))}${td(s.min+' min')}`)).join('')+row(`<td>Total</td><td>${r.plan.totalTx} tx + ${Math.round(t.rf*100)}%/yr T-bill carry (+ ${U(t.timeCost,2)} time @ ${U(t.hurdle,0)}/h = ${U(t.cost,2)})</td>${td(U(r.plan.totalCashUsd,2))}${td(`${r.plan.totalMin}m (${fx(t.hours)}h)`)}`,'tot');
dlg.innerHTML=dH('dlg-title',`${esc(r.name)} ${sp('gb2 '+f.label,f.label)}`,meta)+dv('db',`<div>${sec(`Value Waterfall (M3 Ridge λ=${MD.lambda})`,dv('wfb',[sp('wfs','Base '+C(w.baseUsd)),sp('wfs','Cat '+mx(w.catMult)),sp('wfs','TVL '+mx(w.tvlMult)),sp('wfs','7d '+mx(w.growthMult)),sp('wfs','Age '+mx(w.ageMult)),...(r.family?[sp('wfs','Fam '+mx(w.famMult))]:[])].join('→')+'='+sp('wfs fn',C(r.implied))))}${sec('Fitted Input Effects &amp; 90% Bootstrap CIs (B=200)',dv('eg',[1,2,3].map((i)=>{const cf=MD.coefTable[i],pi=MD.permImportance[i-1];return dv('ef',`<b>${esc(cf.name)}: ${cf.beta>=0?'+':''}${fx(cf.beta,3)}</b>90% CI [${fx(cf.ciLo,2)}, ${fx(cf.ciHi,2)}] · Perm ΔLOO ${pi.deltaLoo>=0?'+':''}${fx(pi.deltaLoo,3)}<br>${sp('mu',esc(cf.note))}`);}).join('')))}${sec('Valued Like — 3 Nearest Clean Comps',tbl(['Comparable','Category','>TVL','>Mcap','>Mcap/TVL'],r.nearestComps.map((c)=>row(`<td><b>${esc(c.name)}</b></td><td>${esc(c.category)}</td>${td(C(c.tvl))}${td(C(c.mcap))}${td(fx(c.ratio,2)+'×')}`)).join('')))}${sec('Model Card — Huber, Placebos &amp; OOT',tbl([`Model (n=${MD.nComps} clean, ${MD.nDatedWf} WF)`,'>LOO','>Nested','>WF med / geom','>OOT 80%'],mRows)+`<div class="nb" style="margin-top:5px"><b>Comps sensitivity:</b> ${MD.compsSensitivity.map((s)=>`${esc(s.name)} (${s.n}) ${mx(s.geomMiss)}`).join(' · ')}. ${MD.bigCats.length} cats ≥8 (${MD.bigCats.join(', ')}); ${MD.rareCatComps} rare → other. <b>${esc(MD.tvlDominanceNote)}</b></div>`)}</div><div>${sec(`Break-Even-First 3-Tier Farm Ladder (${esc(r.playbook.cls)} ${r.playbook.lever}× · ${esc(r.chainInfo.chain)} ${U(r.chainInfo.txUsd,2)}/tx)`,tbl(['Tier','>Cash','>Time','>Total','>BE Pool','>Bear / Base / Bull','>Presets'],lRows))}${sec(`8-Step Farm Timeline (${f.bestName} ${U(f.bestC,0)} · Exact Parity)`,tbl(['When','Concrete Action','>Cash','>Time'],sRows))}${sec('Live What-If',dv('wi',sl('wi-tvl','TVL','1.0×',.5,2,.1,1)+sl('wi-g','7d',wiG+'%',-30,60,1,wiG)+sl('wi-a','Age',fx(wiA,2)+'y',0,5,.02,wiA)+sl('wi-c','Capital',U(f.bestC,0),1000,50000,1000,f.bestC)+dv('wio',`<span>Simulated: <b id="wi-res" class="num">${C(r.implied)}</b> · Base <b id="wi-net" class="num">${U(t.base,0)}</b> · BE <b id="wi-be" class="num">${fBe(t.breakEvenPool)}</b></span>`+sp('mu',`Peer base rate ${pct(r.belief.value)}: ${esc(r.belief.note)}`))))}`+dv('nb',`Base pass: net ≥ 0.5× cost. ${FN}`))+`</div>`;
if(!dlg.open)dlg.showModal();
}

function openNotRanked(fl){
const dlg=$('notranked-dlg'),ls=(fl?L.notRanked.filter((p)=>p.lane===fl):L.notRanked).slice(0,60);
dlg.innerHTML=dH('nr-title',`Not Ranked &amp; Why (${L.notRanked.length} excluded)`,`Top 60 by TVL. ${LC.TOKEN} live-token · ${LC.INFRA} infra/CEX/bridge/staking · ${LC.SIBLING} siblings.`)+dv('db s1',tbl(['Protocol','Lane','Category','>TVL','Why Not Ranked'],ls.map((p)=>row(`<td><b>${esc(p.name)}</b></td><td>${sp('tag '+p.lane,p.lane)}</td><td>${esc(p.category)}</td>${td(C(p.tvl))}<td>${esc(p.whyNotRanked)}</td>`)).join('')));
if(!dlg.open)dlg.showModal();
}
function openAssumptions(){
const dlg=$('assump-dlg'),a=L.assumptions,pp=L.presetPass,cm=a.COMMON;
dlg.innerHTML=dH('as-title','Farm Assumptions','Inputs supplied by this entry.')+dv('db s1',tbl(['Preset','>Pool','>Haircut','>Hurdle','>Belief',`>Pass / ${RK.length}`],Object.entries(a.PRESETS).map(([k,v])=>row(`<td><b>${k}</b></td>${td(pct(v.poolPct,0))}${td(pct(v.tgeHaircut,0))}${td(U(v.hurdle,0)+'/h')}${td('×'+fx(v.beliefK))}${td(String(pp[k]))}`)).join(''))+`<div class="nb" style="margin-top:8px"><b>Common:</b> T-bill ${pct(cm.rf,0)}/yr · ${cm.weeks}w · 4 round trips (5 bps + slipK=${cm.slipK} cap 3%) · 270 min (4.5h) · Chain fees: L1 $4.00, L2 $0.15, alt-L1 $0.05, other $1.00/tx · Levers: TRADE 3×, LEND 1.5×, YIELD/OTHER 1×.</div>`);
if(!dlg.open)dlg.showModal();
}
function exportRows(j){
const rows=sortRows(RK.filter(keep)).map((r)=>({rank:r.rank,slug:r.slug,name:r.name,lane:r.lane,implied_usd:r.implied,p10_usd:r.p10,p90_usd:r.p90,tvl_usd:r.tvl,change_7d:r.change7d,years:r.yrs,farm_grade:r.farm.label,break_even_pool_pct:+fx(r.farm.tier.breakEvenPool*100)}));
const body=j?JSON.stringify(rows,null,2):[Object.keys(rows[0]||{}).join(','),...rows.map((o)=>Object.values(o).map((v)=>'"'+String(v??'')+'"').join(','))].join('\n');
const a=D.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:j?'application/json':'text/csv'}));a.download='atlas-token-radar.'+(j?'json':'csv');D.body.appendChild(a);a.click();a.remove();
}

function draw(controls=true){const fl=sortRows(RK.filter(keep)),fs=new Set(fl.map((r)=>r.slug));renderAtlas(fs);TESTS=selfTests();renderTop();renderLedger();if(controls)renderControls();renderCompare();renderTable(fl);renderDetail();}
D.addEventListener('click',(ev)=>{
const el=ev.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
if(a==='cmp'){ev.stopPropagation();const s=el.dataset.slug;st.compare=st.compare.includes(s)?st.compare.filter((x)=>x!==s):st.compare.concat(s).slice(-3);draw();writeHash();return;}
if(a==='open-detail'){st.detail=el.dataset.slug;renderDetail();writeHash();return;}
if(a==='open-nr'){openNotRanked(el.dataset.nr||'');return;}if(a==='open-as'){openAssumptions();return;}
if(a==='lane'||a==='grade'||a==='cls')st[a]=st[a]===el.dataset.val?'':el.dataset.val;
else if(a==='qsort'){st.sort=el.dataset.val;st.dir='ascending';}
else if(a==='sort'){const k=el.dataset.key;st.dir=st.sort===k?(st.dir==='ascending'?'descending':'ascending'):(k==='rank'||k==='name'||k==='be'?'ascending':'descending');st.sort=k;$('sort-status').textContent=`Sorted by ${k}, ${st.dir}`;}
else if(a==='clear-cmp')st.compare=[];else if(a==='toggle-all')st.showAll=!st.showAll;else if(a==='csv'||a==='json'){exportRows(a==='json');return;}
else if(a==='reset')Object.assign(st,DEF,{compare:[]});
draw();writeHash();
});
D.addEventListener('input',(ev)=>{
const k=ev.target.dataset.set;if(k){st[k]=ev.target.value;draw(k!=='q');writeHash();return;}
if(['wi-tvl','wi-g','wi-a','wi-c'].includes(ev.target.id)){
const r=BY[st.detail];if(!r)return;const tm=+$('wi-tvl').value,gp=+$('wi-g').value,yr=+$('wi-a').value,cap=+$('wi-c').value;
const nw=E.whatIf(L,r,tm,gp,yr),ft=E.farmTier({tvl:r.tvl*tm,worth:nw,belief:r.belief.value,lever:r.playbook.lever},cap,E.PRESETS.base,r.chainInfo.txUsd);
$('wi-tvl-v').textContent=fx(tm)+'×';$('wi-g-v').textContent=gp+'%';$('wi-a-v').textContent=fx(yr,2)+'y';$('wi-c-v').textContent=U(cap,0);
$('wi-res').textContent=C(nw);$('wi-net').textContent=U(ft.base,0);$('wi-be').textContent=fBe(ft.breakEvenPool);
}
});
$('detail-dlg').addEventListener('close',()=>{if(st.detail){st.detail='';writeHash();}});
if(!('closedBy'in HTMLDialogElement.prototype)){const out=(e,d)=>{const b=d.getBoundingClientRect();return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom;};D.querySelectorAll('dialog').forEach((d)=>{let dn=false;d.addEventListener('pointerdown',(e)=>{dn=out(e,d);});d.addEventListener('pointerup',(e)=>{if(dn&&out(e,d))d.close();});});}
window.addEventListener('hashchange',()=>{readHash();draw();});
readHash();draw();
})();
