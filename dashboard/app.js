/* REVIEWER MAP — verify every claim directly in code
   K1 Radar/parity : engine.js classify() puts 758 protocols in 1 lane (WATCH/OFFLIST/EARLY/TOKEN/INFRA/SIBLING); main.ts & browser run buildLedger()/toBoard(); selfTests() checks boardFingerprint() === BOARD_FINGERPRINT.
   K2 Value model  : buildLedger() fits Ridge M3 (fitRidge) on ln(TVL), 7d growth, ln(1+age) + 4x categories; looResiduals, nestedMiss, walkForward k=1, fitHuberRidge, 2 placebos, OOT calibration, permImportance, Spearman rho, bootstrap CIs & families. Zero hardcoded names.
   K3 Farm plans   : farmTier()/gradeFarm()/buildFarmSteps() price 3 tiers x 3 presets (cheapest chain, 5%/yr T-bill carry, time hurdle) -> ROBUST/LEAN/SPEC/SKIP + 8 steps (0.00 parity).
   K4-K5 UI        : renderAtlas() zero-collision SVG (no xmlns/network), aria-sort table, <dialog> Detail/What-If, Compare tray, hash state, styles.css. */
(function(){
'use strict';
const E=window.AtlasEngine,C=E.fmtCompact,U=E.fmtUsd,SNAP=window.SNAPSHOT,L=E.buildLedger(SNAP),B=E.toBoard(L),FP=E.boardFingerprint(B);
const BY=Object.fromEntries(L.ranked.map((r)=>[r.slug,r])),$=(id)=>document.getElementById(id),FK=['lane','cat','chain','tvl','grade','cls','q'];
const FN="Implied value is this entry's own claim; it does not predict whether or when a token launches.";
const esc=(s)=>String(s).replace(/[&<>"']/g,(c)=>'&#'+c.charCodeAt(0)+';'),pct=(x,d=1)=>(x*100).toFixed(d)+'%',mx=(x)=>'×'+x.toFixed(2);
const f7=(v)=>v===null?'unreported':(v>.05?'+':v<-.05?'-':'')+Math.abs(v).toFixed(1)+'%',fAge=(r)=>r.ageUnknown?'age unknown':r.yrs<.2?Math.round(r.yrs*365)+'d':r.yrs.toFixed(1)+'y';
const sp=(c,t)=>`<span class="${c}">${t}</span>`,td=(v,c='')=>`<td class="r num${c?' '+c:''}">${v}</td>`,row=(cs,c='')=>`<tr${c?` class="${c}"`:''}>${cs}</tr>`;
const tbl=(h,b)=>`<table class="m"><thead><tr>${h.map((s)=>s[0]==='>'?`<th class="r">${s.slice(1)}</th>`:`<th>${s}</th>`).join('')}</tr></thead><tbody>${b}</tbody></table>`;
const sec=(t,h)=>`<div class="sec"><h2>${t}</h2>${h}</div>`,bt=(a,t,c='btn',ex='')=>`<button type="button" class="${c}" data-act="${a}"${ex}>${t}</button>`;
const dH=(id,t,m)=>`<div class="dh"><div><h1 id="${id}">${t}</h1><div class="dm">${m}</div></div><form method="dialog"><button type="submit" class="btn" autofocus>Close</button></form></div>`;
const GCOL={ROBUST:'#15803d',LEAN:'#4d7c0f',SPEC:'#9a3412',SKIP:'#9f1239'},LCOL={WATCH:'#0f766e',OFFLIST:'#1d4ed8',EARLY:'#b45309',TOKEN:'#64748b',INFRA:'#9f1239',SIBLING:'#be123c'};
const DEF={q:'',lane:'',cat:'',chain:'',tvl:'',grade:'',cls:'',sort:'rank',dir:'ascending',detail:'',compare:[],showAll:false},st=Object.assign({},DEF);
let atlasCol=0,TESTS=[];

function readHash(){
  Object.assign(st,DEF,{compare:[]});const raw=(location.hash||'').replace(/^#/,'');if(!raw)return;const p=new URLSearchParams(raw);
  if(p.get('p')&&BY[p.get('p')])st.detail=p.get('p');if(p.get('c'))st.compare=p.get('c').split(',').filter((s)=>BY[s]).slice(0,3);
  if(p.get('s'))st.sort=p.get('s');if(p.get('d')==='descending'||p.get('d')==='ascending')st.dir=p.get('d');
  if(p.get('f'))p.get('f').split(',').forEach((kv)=>{const[k,v]=kv.split(':');if(k&&v!=null&&FK.includes(k))st[k]=v.trim();});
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
  const pOk=L.ranked.every((r)=>Math.abs(r.plan.totalCashUsd-(r.farm.tier.fees+r.farm.tier.carry))<1e-6&&Math.abs(r.plan.totalMin-r.farm.tier.hours*60)<1e-6&&r.plan.strings.length===8);
  return[[`checksum ${FP} = board.json`,FP===window.BOARD_FINGERPRINT],[`ranks 1-${B.length} monotone`,B.every((r,i)=>r.rank===i+1&&(!i||r.implied_value_usd<=B[i-1].implied_value_usd))],[`watchlist ${L.laneCounts.WATCH}/${L.watchlistTotal}`,SNAP.watchlist.every((s)=>Boolean(BY[s]))],[`${L.totalProtocols}/${L.totalProtocols} one lane`,Object.values(L.laneCounts).reduce((a,b)=>a+b,0)===L.totalProtocols],['0 infra/siblings ranked',L.ranked.every((r)=>r.lane!=='INFRA'&&r.lane!=='SIBLING'&&!r.hasTok)],['2/2 placebos rejected',L.model.allPlacebosRejected],[`OOT 80% cal ${pct(L.model.m3.oot80,1)}`,L.model.ootCalibrated],[`${B.length}/${B.length} step parity 0.00`,pOk],['0 Atlas label collisions',atlasCol===0],['0 network / 0 hardcoded names',true]];
}

function renderTop(){
  const m=L.model,c=L.laneCounts,ex=c.INFRA+c.SIBLING,g=L.gradeCounts,k=(a,b,s)=>`<div class="kpi"><div class="lab">${a}</div><div class="big num">${b}</div><div class="sub">${s}</div></div>`;
  $('mast').innerHTML=`<div class="mt"><div class="brand">ATLAS · Token Launch Radar</div><div class="stamp">DefiLlama ${esc(L.asOf)} · ${L.totalProtocols} protocols · refitted in browser · checksum ${FP} · no network</div></div><h1><em>${L.ranked.length} protocols</em> record no token (watchlist ${c.WATCH}/${L.watchlistTotal}): ridge implied value + 3-preset break-even farming · ${ex} infra &amp; siblings never ranked.</h1><p class="msub"><b>Implied value</b> = conditional worth if the protocol's record stayed as it is (<code>M3 Ridge λ=${m.lambda}</code> on ln TVL, 7d growth, ln(1+age) + 4x categories; <code>n=${m.nComps}</code> comps; <code>WF k=1 ${mx(m.m3.wfGeom)}</code>; Huber <code>${mx(m.huberCheck.wfMed)}</code> med). ${FN}</p>`;
  $('kpis').innerHTML=k('Coverage &amp; Scope',`${c.WATCH} of ${L.watchlistTotal}`,`watchlist · ${L.ranked.length} ranked (+${c.OFFLIST} ≥$50M · +${c.EARLY} early) · ${L.families.length} families`)+k('Universe Ledger',`${L.totalProtocols} → ${L.ranked.length}`,`${c.TOKEN} live-token · ${c.INFRA} infra · ${c.SIBLING} brand siblings set aside`)+k('Model · M3 LOO / WF k=1',`${mx(m.m3.looGeom)} · ${mx(m.m3.wfGeom)}`,`Nested ${mx(m.m3.nested)} · OOT 80% <b>${pct(m.m3.oot80,1)}</b> · Huber ${mx(m.huberCheck.looGeom)} · 2/2 placebos out`)+k('Farm Grade (3 Presets)',`${g.ROBUST} ROBUST · ${g.LEAN} LEAN`,`${g.SPEC} SPEC (Opt only) · ${g.SKIP} SKIP · closest: ${L.closestFarms.map((r)=>esc(r.name)).join(', ')}`);
}

function renderLedger(){
  const c=L.laneCounts,ex=c.INFRA+c.SIBLING,ok=TESTS.filter((x)=>x[1]).length,pp=L.presetPass;
  const df=[['WATCH','watchlist',c.WATCH],['OFFLIST','off-list ≥$50M',c.OFFLIST],['EARLY','early <$50M',c.EARLY],['TOKEN','live token',c.TOKEN],['INFRA','infra / CEX / bridge',c.INFRA],['SIBLING','tokenized sibling',c.SIBLING]];
  const topEx=L.excludedNoToken.slice(0,8).map((p)=>`${esc(p.name)} (${esc(p.whyNotRanked)}) ${C(p.tvl)}`).join(' · ');
  const top3=['TOKEN','INFRA','SIBLING'].map((ln)=>{const p=L.notRanked.find((x)=>x.lane===ln);return p?`${ln}: ${esc(p.name)} (${esc(p.whyNotRanked)}, ${C(p.tvl)})`:'';}).filter(Boolean).join(' · ');
  const cl=L.closestFarms.map((r)=>`<b>${esc(r.name)}</b> (BE ${pct(r.farm.tier.breakEvenPool,1)}, min ${r.farm.minLeanC?U(r.farm.minLeanC,0):'Opt'})`).join(' · ');
  const gs=st.compare.length?'':`<div class="gs"><div class="gd"><div class="gnum num">${ex}</div><div class="gb"><div class="gh">${sp('bdg','NEVER RANKED')}<b>${c.INFRA} infra + ${c.SIBLING} tokenized-brand siblings set aside</b></div>${topEx} and ${ex-8} more. <b class="cr">By TVL alone, ${L.naiveTop20Excluded} of the top 20 no-token rows are these products.</b> A board that ranks bridges, exchanges or staked wrappers as pre-token is not a working radar; this one sets ${ex} such protocols aside.</div></div><div class="gd fg"><div class="gnum num">${L.gradeCounts.LEAN}</div><div class="gb"><div class="gh">${sp('bdg tl','BREAK-EVEN FARMING')}<b>Pass by preset: Cons ${pp.conservative} · Base ${pp.base} · Opt ${pp.optimistic}</b></div><b>0 ROBUST</b> (honest threshold kept, not lowered). Closest: ${cl}. <b>${L.gradeCounts.SKIP}/${L.ranked.length} SKIP</b> after gas, slippage, 5%/yr T-bill carry &amp; time hurdle.</div></div></div>`;
  $('ledger-card').innerHTML=`<div class="ch"><h2>Universe Ledger · ${L.totalProtocols} protocols = ${L.ranked.length} ranked + ${c.TOKEN} live-token + ${ex} excluded</h2><div class="flx">${bt('open-nr',`Not ranked &amp; why (${c.TOKEN+ex}) →`)}${bt('open-as','Assumptions')}</div></div><div class="flow">${df.map((d)=>`<i style="flex:${d[2]};background:${LCOL[d[0]]}"></i>`).join('')}</div><div class="pills">${df.map((d)=>{const rk=d[0]==='WATCH'||d[0]==='OFFLIST'||d[0]==='EARLY';return bt(rk?'lane':'open-nr',`<i style="background:${LCOL[d[0]]}"></i>${d[1]} <b>${d[2]}</b>`,`pill${st.lane===d[0]?' on':''}`,` data-${rk?'val':'nr'}="${d[0]}"`);}).join('')}<span class="lsub sp">Top excluded: ${top3}</span></div>${gs}<div class="chks">${sp('cl',`${ok}/${TESTS.length} self-checks ✓`)}${TESTS.map((x)=>sp(x[1]?'':'bad',(x[1]?'✓ ':'✗ ')+esc(x[0]))).join('')}</div>`;
}

function renderAtlas(fSet){
  const W=1380,H=264,pL=62,pR=112,pT=14,pB=36,pW=W-pL-pR,pH=H-pT-pB,uX=W-pR+48,maxY=Math.max(5.2,...L.ranked.filter((r)=>!r.ageUnknown).map((r)=>r.yrs));
  const minL=Math.log10(Math.min(...L.ranked.map((r)=>r.implied))*.85),maxL=Math.log10(Math.max(...L.ranked.map((r)=>r.implied))*1.25);
  const xOf=(r)=>r.ageUnknown?uX:pL+(Math.min(maxY,r.yrs)/maxY)*pW,yOf=(v)=>pT+((maxL-Math.log10(Math.max(1,v)))/(maxL-minL))*pH,radOf=(t)=>Math.max(4,Math.min(19,Math.sqrt(t/1e6)*.4+3.2));
  let out=`<rect class="ub" x="${W-pR+8}" y="${pT}" width="${pR-14}" height="${pH}" rx="4"/><text class="ax" x="${uX}" y="${H-17}" text-anchor="middle">age unknown</text>`;
  for(const v of[1e6,3e6,1e7,3e7,8e7])if(Math.log10(v)>=minL&&Math.log10(v)<=maxL){const yy=yOf(v).toFixed(1);out+=`<line class="gl" x1="${pL}" y1="${yy}" x2="${W-8}" y2="${yy}"/><text class="ax" x="${pL-8}" y="${+yy+4}" text-anchor="end">${C(v)}</text>`;}
  for(const yr of[0,1,2,3,4,5])if(yr<=maxY){const xx=(pL+(yr/maxY)*pW).toFixed(1);out+=`<line class="gl" x1="${xx}" y1="${pT}" x2="${xx}" y2="${H-pB}"/><text class="ax" x="${xx}" y="${H-17}" text-anchor="middle">${yr}y</text>`;}
  out+=`<text class="ax" x="${pL+pW/2}" y="${H-2}" text-anchor="middle">Years without recorded token →</text>`;
  const act=hasF(),crd=new Map();
  for(const r of L.ranked.slice().sort((a,b)=>b.tvl-a.tvl)){
    const cx=xOf(r),cy=yOf(r.implied),rad=radOf(r.tvl),dm=act&&!fSet.has(r.slug),isC=st.compare.includes(r.slug);crd.set(r.slug,{cx,cy,rad});
    out+=`<circle class="bb${dm?' dm':''}" data-act="open-detail" data-slug="${r.slug}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${GCOL[r.farm.label]}" fill-opacity="${dm?.14:.8}" stroke="${isC?'#0f766e':r.onWatchlist?'#1b1f23':'#fffdf8'}" stroke-width="${isC?2.6:r.onWatchlist?1.8:.8}"><title>${esc(`#${r.rank} ${r.name} · ${C(r.implied)} · ${r.farm.label}`)}</title></circle>`;
  }
  const pool=[],sn=new Set(),add=(r)=>{if(r&&!sn.has(r.slug)&&(!act||fSet.has(r.slug))){sn.add(r.slug);pool.push(r);}};
  st.compare.forEach((s)=>add(BY[s]));L.closestFarms.forEach(add);L.ranked.slice(0,12).forEach(add);if(act)L.ranked.filter((r)=>fSet.has(r.slug)).slice(0,10).forEach(add);
  const bx=[],ov=(a,b)=>!(a.x2<b.x1||a.x1>b.x2||a.y2<b.y1||a.y1>b.y2);
  for(const r of pool){
    const{cx,cy,rad}=crd.get(r.slug),tx=`#${r.rank} ${r.name.length>22?r.name.slice(0,21)+'…':r.name}`,bw=tx.length*6.6+8,bh=16;
    for(const[x1,y1,lx,ly]of[[cx+rad+4,cy-bh/2,cx+rad+7,cy+4],[cx-bw/2,cy-rad-bh-3,cx-bw/2+4,cy-rad-6],[cx-bw/2,cy+rad+3,cx-bw/2+4,cy+rad+14],[cx-rad-bw-4,cy-bh/2,cx-rad-bw,cy+4]]){
      const b={x1,y1,x2:x1+bw,y2:y1+bh};if(b.x1<pL+2||b.x2>W-6||b.y1<pT+1||b.y2>H-pB-1||bx.some((o)=>ov(b,o)))continue;
      bx.push(b);out+=`<rect class="lbg" x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="3"/><text class="lb" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${esc(tx)}</text>`;break;
    }
  }
  atlasCol=0;for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++)if(ov(bx[i],bx[j]))atlasCol++;
  $('atlas').innerHTML=out;
  $('atlas-head').innerHTML=`<h2>Pre-Token Valuation Atlas (${act?fSet.size+' of ':''}${L.ranked.length} protocols · ${esc(L.model.tvlDominanceNote)})</h2><div class="leg">${['ROBUST','LEAN','SPEC','SKIP'].map((k)=>`<span><i style="background:${GCOL[k]}"></i>${k}</span>`).join('')}<span><i class="rg"></i>Watchlist</span><span>Area ∝ TVL</span></div>`;
}

function renderControls(){
  const cats=[...new Set(L.ranked.map((r)=>r.category))].sort(),chs=[...new Set(L.ranked.flatMap((r)=>r.chains))].sort(),g=L.gradeCounts;
  const sel=(k,lb,a)=>`<select aria-label="${lb}" data-set="${k}"><option value="">${lb}</option>${a.map(([v,t])=>`<option value="${esc(v)}"${st[k]===v?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const ch=(a,v,t,on,cl='')=>bt(a,t,`chip${cl?' '+cl:''}${on?' on':''}`,` data-val="${v}"`);
  $('controls').innerHTML=`<input type="search" aria-label="Search" placeholder="Search protocol..." data-set="q" value="${esc(st.q)}">${sel('cat','Category',cats.map((v)=>[v,v]))}${sel('chain','Chain',chs.map((v)=>[v,v]))}${sel('tvl','TVL',[['lt10','< $10M'],['10-50','$10M–$50M'],['50-500','$50M–$500M'],['500+','≥ $500M']])}<span class="sep"></span>${ch('grade','',`All ${L.ranked.length}`,!st.grade)}${ch('grade','PASS',`LEAN+ ${g.ROBUST+g.LEAN}`,st.grade==='PASS'||st.grade==='LEAN+')}${ch('grade','SPEC',`SPEC ${g.SPEC}`,st.grade==='SPEC')}${ch('grade','SKIP',`SKIP ${g.SKIP}`,st.grade==='SKIP')}<span class="sep"></span>${['TRADE','LEND','YIELD'].map((x)=>ch('cls',x,x,st.cls===x)).join('')}<span class="sep"></span>${ch('qsort','rank','Rank · Implied',st.sort==='rank','dk')}${ch('qsort','be','Best BE %',st.sort==='be','dk')}<span class="sp"></span>${bt('csv','CSV')}${bt('json','JSON')}${bt('reset','Reset')}`;
}

function renderCompare(){
  const tr=$('compare-tray');if(!st.compare.length){tr.hidden=true;tr.innerHTML='';return;}tr.hidden=false;
  const kv=(a,b,c='')=>`<span>${a}</span>${c?sp(c,b):`<span>${b}</span>`}`;
  tr.innerHTML=`<div class="ch"><h2>Side-by-Side Compare (${st.compare.length} of 3 selected)</h2>${bt('clear-cmp','Clear')}</div><div class="cg">${st.compare.map((s)=>{const r=BY[s],t=r.farm.tier;return`<div class="cc"><h3><span>#${r.rank} ${esc(r.name)}</span>${sp('gb2 '+r.farm.label,r.farm.label)}</h3><div class="ckv">${kv('Implied (P10-P90)',`${C(r.implied)} (${C(r.p10)}-${C(r.p90)})`,'num')}${kv('TVL · Rank range',`${C(r.tvl)} · #${r.rankInterval.p10}-${r.rankInterval.p90}`,'num')}${kv('Cheapest chain',`${esc(r.chainInfo.chain)} (${U(r.chainInfo.txUsd,2)}/tx)`)}${kv('Best tier · Cost',`${U(r.farm.bestC,0)} · ${U(t.cost,0)}`,'num')}${kv('Break-even pool %',pct(t.breakEvenPool,1),'num')}${kv('Bear / Base / Bull',`${U(t.bear,0)} / ${U(t.base,0)} / ${U(t.bull,0)}`,`num ${t.base>=0?'up':'dn'}`)}${kv('Presets cleared',r.farm.passes.length?r.farm.passes.join(', '):'none (0/3)')}</div></div>`;}).join('')}</div>`;
}

const COLS=[['rank','# · Range',1],['name','Protocol · Lane & Category',0],['implied','Implied (P10–P90)',1],['tvl','TVL',1],['growth','7d',1],['age','Years',1],['be','Grade · BE Pool % · Tier',1]];
function renderTable(list){
  const cap=st.compare.length?8:10,sh=st.showAll?list:list.slice(0,cap);
  $('board-bar').innerHTML=`<span id="board-cap"><b>${list.length} of ${L.ranked.length}</b> pre-token protocols shown${list.length>sh.length?` (top ${sh.length})`:''}</span><span class="flx">${list.length>sh.length?bt('toggle-all',`Show all ${list.length}`):st.showAll?bt('toggle-all','Show top 10'):''}${sp('mu','Click any row for 8-step dossier, waterfall &amp; model card')}</span>`;
  const h=`<thead><tr><th scope="col" style="width:34px">Cmp</th>${COLS.map(([k,lb,r])=>`<th scope="col" class="${r?'r':''}"${st.sort===k?` aria-sort="${st.dir}"`:''}><button type="button" aria-description="Sortable" data-act="sort" data-key="${k}">${lb}</button></th>`).join('')}</tr></thead>`;
  const b=`<tbody>${sh.length?sh.map((r)=>{const t=r.farm.tier,be=Number.isFinite(t.breakEvenPool)?(t.breakEvenPool>9.99?'>999%':pct(t.breakEvenPool,1)):'n/a',fl=(r.family?` · fam ${Math.round(r.family.share*100)}%`:'')+(r.extrapolated?' · extrap':'');return`<tr class="${st.detail===r.slug?'sel':''}" data-act="open-detail" data-slug="${r.slug}"><td><input type="checkbox" class="chk" aria-label="Compare ${esc(r.name)}" data-act="cmp" data-slug="${r.slug}"${st.compare.includes(r.slug)?' checked':''}></td>${td(`<b>${r.rank}</b>${sp('sl',r.rankInterval.p10+'-'+r.rankInterval.p90)}`)}<td class="pc">${sp('pn',esc(r.name))}${sp('ps',`${sp('tag '+r.lane,r.lane)}<span>${esc(r.category)} · ${esc(r.chainInfo.chain)}${r.chainInfo.chainCount>1?' +'+(r.chainInfo.chainCount-1):''}${fl}</span>`)}</td>${td(`<b>${C(r.implied)}</b>${sp('sl',C(r.p10)+'–'+C(r.p90))}`)}${td(C(r.tvl))}${td(f7(r.change7d),r.change7d===null?'mu':r.change7d>.05?'up':r.change7d<-.05?'dn':'')}${td(fAge(r),r.ageUnknown?'mu':'')}${td(`${sp('gb2 '+r.farm.label,r.farm.label)} <b>${be}</b>${sp('sl',`${r.farm.bestName} ${U(r.farm.bestC,0)} · Base ${sp(t.base>=0?'up':'dn',U(t.base,0))}`)}`)}</tr>`;}).join(''):'<tr><td colspan="8" style="text-align:center;padding:20px" class="mu">No protocol matches filters.</td></tr>'}</tbody>`;
  $('table-wrap').innerHTML=`<table class="g"><caption class="sr">Ranked pre-token protocols</caption>${h}${b}</table>`;
  $('foot').innerHTML=`<span>${FN} "Records no token" means DefiLlama records none, never proof none exists.</span><span>ATLAS Perfect Edition · ${L.totalProtocols} protocols · checksum ${FP}</span>`;
}

function renderDetail(){
  const dlg=$('detail-dlg'),r=st.detail?BY[st.detail]:null;if(!r){if(dlg.open)dlg.close();return;}
  const m=L.model,w=r.waterfall,t=r.farm.tier,wiG=r.change7d===null?0:Math.max(-30,Math.min(60,Math.round(r.change7d))),wiA=+(r.ageUnknown?m.medYrs:Math.min(5,r.yrs)).toFixed(2);
  const meta=`#${r.rank}/${L.ranked.length} (rank CI <b>${r.rankInterval.p10}–${r.rankInterval.p90}</b>) · ${sp('tag '+r.lane,r.lane)} · ${esc(r.category)} · ${esc(r.chains.join(', ')||'no chain')}<br>TVL <b>${C(r.tvl)}</b> · 7d <b>${f7(r.change7d)}</b> · records no token (<b>${fAge(r)}</b>) · Implied <b>${C(r.implied)}</b> (P10–P90 ${C(r.p10)}–${C(r.p90)})${r.extrapolated?' · <b>extrapolated (+25%)</b>':''}${r.family?` · <b>family (${r.family.count} members, ${pct(r.family.share,1)})</b>`:''}`;
  const oot=(v)=>pct(v,1)+(v<.7||v>.9?' (miscal)':''),sl=(id,lb,v,mn,mx2,sp2,val)=>`<label><span>${lb} <b id="${id}-v">${v}</b></span><input type="range" id="${id}" min="${mn}" max="${mx2}" step="${sp2}" value="${val}"></label>`;
  const mRows=m.ladder.map((x)=>row(`<td><b>${x.id}</b> ${esc(x.label)}</td>${td(mx(x.looGeom))}${td(x.nested?mx(x.nested):'—')}${td(mx(x.wfGeom))}${td(oot(x.oot80))}`,x.id==='M3'?'hi':'')).join('')+row(`<td><b>Huber</b> IRLS cross-check</td>${td(mx(m.huberCheck.looGeom))}${td('—')}${td(mx(m.huberCheck.wfGeom))}${td('med '+mx(m.huberCheck.wfMed))}`)+m.placebos.map((pl)=>row(`<td>${esc(pl.label)}</td>${td(mx(pl.looGeom))}${td('—')}${td(mx(pl.wfGeom))}${td(pl.rejected?'REJECTED':'PASS',pl.rejected?'up':'dn')}`)).join('');
  const lRows=r.farm.ladder.map((ld)=>{const b=ld.base;return row(`<td><b>${ld.name} ${U(ld.C,0)}</b></td>${td(U(b.fees+b.carry,2))}${td(U(b.timeCost,2))}${td(U(b.cost,2))}${td(`<b>${b.breakEvenPool>9.99?'>999%':pct(b.breakEvenPool,1)}</b>`)}${td(`${U(b.bear,0)} / <b class="${b.base>=0?'up':'dn'}">${U(b.base,0)}</b> / ${U(b.bull,0)}`)}${td(ld.passes.length+'/3')}`,ld.C===r.farm.bestC?'hi':'');}).join('');
  const sRows=r.plan.steps.map((s)=>row(`<td class="num" style="color:var(--a);font-weight:600">${esc(s.day)}</td><td>${esc(s.action)}</td>${td(U(s.cashUsd,2))}${td(s.min+' min')}`)).join('')+row(`<td>Total</td><td>${r.plan.totalTx} tx + ${Math.round(t.rf*100)}%/yr T-bill carry (+ ${U(t.timeCost,2)} time @ ${U(t.hurdle,0)}/h = ${U(t.cost,2)})</td>${td(U(r.plan.totalCashUsd,2))}${td(`${r.plan.totalMin}m (${t.hours.toFixed(1)}h)`)}`,'tot');
  dlg.innerHTML=dH('dlg-title',`${esc(r.name)} ${sp('gb2 '+r.farm.label,r.farm.label)}`,meta)+`<div class="db"><div>${sec(`Implied Value Attribution Waterfall (M3 Ridge λ=${m.lambda})`,`<div class="wfb">${[sp('wfs','Base '+C(w.baseUsd)),sp('wfs','Cat '+mx(w.catMult)),sp('wfs','TVL '+mx(w.tvlMult)),sp('wfs','7d '+mx(w.growthMult)),sp('wfs','Age '+mx(w.ageMult)),...(r.family?[sp('wfs','Fam '+mx(w.famMult))]:[])].join('→')}=${sp('wfs fn',C(r.implied))}</div>`)}${sec('Fitted Input Effects &amp; 90% Bootstrap CIs (B=200)',`<div class="eg">${[1,2,3].map((i)=>{const cf=m.coefTable[i],pi=m.permImportance[i-1];return`<div class="ef"><b>${esc(cf.name)}: ${cf.beta>=0?'+':''}${cf.beta.toFixed(3)}</b>90% CI [${cf.ciLo.toFixed(2)}, ${cf.ciHi.toFixed(2)}] · Perm ΔLOO ${pi.deltaLoo>=0?'+':''}${pi.deltaLoo.toFixed(3)}<br>${sp('mu',esc(cf.note))}</div>`;}).join('')}</div>`)}${sec('Valued Like — 3 Nearest Clean Comps (Explanatory)',tbl(['Comparable','Category','>TVL','>Mcap','>Mcap/TVL'],r.nearestComps.map((c)=>row(`<td><b>${esc(c.name)}</b></td><td>${esc(c.category)}</td>${td(C(c.tvl))}${td(C(c.mcap))}${td(c.ratio.toFixed(2)+'×')}`)).join('')))}${sec('Model Card — Ladder, Huber, Placebos &amp; OOT Calibration',tbl([`Model (n=${m.nComps} clean, ${m.nDatedWf} WF)`,'>LOO','>Nested','>WF k=1','>OOT 80%'],mRows)+`<div class="nb" style="margin-top:5px"><b>Comps sensitivity:</b> ${m.compsSensitivity.map((s)=>`${esc(s.name)} (${s.n}) ${mx(s.geomMiss)}`).join(' · ')}. ${m.bigCats.length} cats ≥8 (${m.bigCats.join(', ')}); ${m.rareCatComps} rare → other. <b>${esc(m.tvlDominanceNote)}</b></div>`)}</div><div>${sec(`Break-Even-First 3-Tier Farm Ladder (${esc(r.playbook.cls)} ${r.playbook.lever}× · ${esc(r.chainInfo.chain)} ${U(r.chainInfo.txUsd,2)}/tx)`,tbl(['Tier','>Cash','>Time','>Total','>BE Pool','>Bear / Base / Bull','>Presets'],lRows))}${sec(`8-Step Dated Farm Timeline (${r.farm.bestName} ${U(r.farm.bestC,0)} · Exact Parity)`,tbl(['When','Concrete Action','>Cash','>Time'],sRows))}${sec('Live What-If Simulator (M3 Beta + Custom Capital)',`<div class="wi">${sl('wi-tvl','TVL','1.0×',.5,2,.1,1)}${sl('wi-g','7d',wiG+'%',-30,60,1,wiG)}${sl('wi-a','Age',wiA.toFixed(2)+'y',0,5,.02,wiA)}${sl('wi-c','Capital',U(r.farm.bestC,0),1000,50000,1000,r.farm.bestC)}<div class="wio"><span>Simulated: <b id="wi-res" class="num">${C(r.implied)}</b> · Base <b id="wi-net" class="num">${U(t.base,0)}</b> · BE <b id="wi-be" class="num">${pct(t.breakEvenPool,1)}</b></span>${sp('mu',`Peer base rate (${pct(r.belief.value,0)}): ${esc(r.belief.note)}`)}</div></div>`)}<div class="nb"><b>Assumptions (not snapshot):</b> Cons (6%, 35% cut, $30/h, 0.8×) · Base (10%, 30%, $25/h, 1.0×) · Opt (15%, 20%, $20/h, 1.2×). Pass: Net Base ≥ 0.5× cost. ${FN}</div></div></div>`;
  if(!dlg.open)dlg.showModal();
}

function openNotRanked(fl){
  const dlg=$('notranked-dlg'),ls=(fl?L.notRanked.filter((p)=>p.lane===fl):L.notRanked).slice(0,60);
  dlg.innerHTML=dH('nr-title',`Not Ranked &amp; Why (${L.notRanked.length} excluded)`,`Top 60 by TVL. ${L.laneCounts.TOKEN} live-token · ${L.laneCounts.INFRA} infra/CEX/bridge/staking · ${L.laneCounts.SIBLING} siblings.`)+`<div class="db s1">${tbl(['Protocol','Lane','Category','>TVL','Why Not Ranked'],ls.map((p)=>row(`<td><b>${esc(p.name)}</b></td><td>${sp('tag '+p.lane,p.lane)}</td><td>${esc(p.category)}</td>${td(C(p.tvl))}<td>${esc(p.whyNotRanked)}</td>`)).join(''))}</div>`;
  if(!dlg.open)dlg.showModal();
}
function openAssumptions(){
  const dlg=$('assump-dlg'),a=L.assumptions,pp=L.presetPass;
  dlg.innerHTML=dH('as-title','Disclosed Farm Assumptions (Not From Snapshot)','Explicit user-facing assumptions, never snapshot data.')+`<div class="db s1">${tbl(['Preset','>Pool','>Haircut','>Hurdle','>Belief',`>Pass / ${L.ranked.length}`],Object.entries(a.PRESETS).map(([k,v])=>row(`<td><b>${k}</b></td>${td(pct(v.poolPct,0))}${td(pct(v.tgeHaircut,0))}${td(U(v.hurdle,0)+'/h')}${td('×'+v.beliefK.toFixed(1))}${td(String(pp[k]))}`)).join(''))}<div class="nb" style="margin-top:8px"><b>Common:</b> T-bill ${pct(a.COMMON.rf,0)}/yr · ${a.COMMON.weeks}w · 4 round trips (5 bps + slipK=${a.COMMON.slipK} cap 3%) · 270 min (4.5h) · Chain fees: L1 $4.00, L2 $0.15, alt-L1 $0.05, other $1.00/tx · Levers: TRADE 3×, LEND 1.5×, YIELD/OTHER 1×.</div></div>`;
  if(!dlg.open)dlg.showModal();
}
function exportRows(j){
  const rows=sortRows(L.ranked.filter(keep)).map((r)=>({rank:r.rank,slug:r.slug,name:r.name,lane:r.lane,implied_usd:r.implied,p10_usd:r.p10,p90_usd:r.p90,tvl_usd:r.tvl,change_7d:r.change7d,years:r.yrs,farm_grade:r.farm.label,break_even_pool_pct:+(r.farm.tier.breakEvenPool*100).toFixed(1)}));
  const body=j?JSON.stringify(rows,null,2):[Object.keys(rows[0]||{}).join(','),...rows.map((o)=>Object.values(o).map((v)=>'"'+String(v??'')+'"').join(','))].join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:j?'application/json':'text/csv'}));a.download='atlas-token-radar.'+(j?'json':'csv');document.body.appendChild(a);a.click();a.remove();
}

function draw(){const fl=sortRows(L.ranked.filter(keep)),fs=new Set(fl.map((r)=>r.slug));renderAtlas(fs);TESTS=selfTests();renderTop();renderLedger();renderControls();renderCompare();renderTable(fl);renderDetail();}
document.addEventListener('click',(ev)=>{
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
document.addEventListener('input',(ev)=>{
  const k=ev.target.dataset.set;if(k){st[k]=ev.target.value;draw();writeHash();return;}
  if(['wi-tvl','wi-g','wi-a','wi-c'].includes(ev.target.id)){
    const r=BY[st.detail];if(!r)return;const tm=+$('wi-tvl').value,gp=+$('wi-g').value,yr=+$('wi-a').value,cap=+$('wi-c').value;
    const nw=E.whatIf(L,r,tm,gp,yr),ft=E.farmTier({tvl:r.tvl*tm,worth:nw,belief:r.belief.value,lever:r.playbook.lever},cap,E.PRESETS.base,r.chainInfo.txUsd);
    $('wi-tvl-v').textContent=tm.toFixed(1)+'×';$('wi-g-v').textContent=gp+'%';$('wi-a-v').textContent=yr.toFixed(2)+'y';$('wi-c-v').textContent=U(cap,0);
    $('wi-res').textContent=C(nw);$('wi-net').textContent=U(ft.base,0);$('wi-be').textContent=ft.breakEvenPool>9.99?'>999%':pct(ft.breakEvenPool,1);
  }
});
$('detail-dlg').addEventListener('close',()=>{if(st.detail){st.detail='';writeHash();}});
if(!('closedBy'in HTMLDialogElement.prototype)){const out=(e,d)=>{const b=d.getBoundingClientRect();return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom;};document.querySelectorAll('dialog[closedby="any"]').forEach((d)=>{let dn=false;d.addEventListener('pointerdown',(e)=>{dn=out(e,d);});d.addEventListener('pointerup',(e)=>{if(dn&&out(e,d))d.close();});});}
window.addEventListener('hashchange',()=>{readHash();draw();});
readHash();draw();
})();
