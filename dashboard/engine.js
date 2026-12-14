(function(root){
'use strict';
const M=Math,log=M.log,exp=M.exp,abs=M.abs,rnd=M.round,max=M.max,min=M.min,flr=M.floor,arr=(n,f)=>Array.from({length:n},f),K=Object.keys;
const S=x=>new Set(x.split(','));
const PROD=S('Bridge,Canonical Bridge,Stablecoin Wrapper,Liquid Staking,Liquid Restaking,Restaked BTC,CEX'),FSTOP=S('project,protocol,finance,network,capital,digital,defi');
const L1=S('Ethereum,Bitcoin'),L2=S('Arbitrum,Optimism,Base,Polygon,Linea,Scroll,Mantle,zkSync Era,BOB,Ink,Unichain,Katana,Berachain,Plume Mainnet,Robinhood Chain,Starknet');
const ALT=S('Solana,Sui,Sei,Sonic,Binance,Avalanche,Stellar,Tron,Hyperliquid L1,Monad,Plasma,Flare,Bittensor,Arc,CORE,BSquared,Proton,Stacks,Kava,Babylon Genesis');
const VER=/\s([Vv]\d+(\.\d+)?|\d+\.\d+)$/,PW=/\b(wrapped|staked|staking)\b/i,EX=/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini|Robinhood|Circle)\b/i;
const CHAIN_FEE={L1:4,L2:.15,'alt-L1':.05,other:1},COMMON={rf:.05,weeks:12,slipK:5,feeBps:5,weeklyCheckMin:10};
const PRESETS={conservative:{poolPct:.06,tgeHaircut:.35,hurdle:30},base:{poolPct:.10,tgeHaircut:.30,hurdle:25},optimistic:{poolPct:.15,tgeHaircut:.20,hurdle:20}};
const TIERS=[2000,10000,40000];
const rng=s=>()=>{s=(s+0x6d2b79f5)|0;let t=M.imul(s^(s>>>15),1|s);t=(t+M.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const fnv1a=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=M.imul(h^s.charCodeAt(i),0x01000193)>>>0;return('0000000'+h.toString(16)).slice(-8);};
const sum=(a,f)=>a.reduce((s,v,i)=>s+(f?f(v,i):v),0),mean=a=>a.length?sum(a)/a.length:0,sd=a=>{const m=mean(a);return M.sqrt(mean(a.map(v=>(v-m)**2)))||1;};
const quantile=(a,p)=>{const s=[...a].sort((u,v)=>u-v);return s[min(s.length-1,flr(p*s.length))];},med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[flr(b.length/2)]+b[flr((b.length-1)/2)])/2;};
const missFactor=r=>exp(sum(r,e=>abs(e))/r.length),medianMiss=r=>exp(med(r.map(abs))),predict=(b,x)=>sum(x,(v,j)=>v*b[j]);
function invert(B){
const n=B.length,T=B.map((r,i)=>[...r,...arr(n,(_,j)=>+(i===j))]);
for(let c=0;c<n;c++){
let p=c;for(let r=c+1;r<n;r++)if(abs(T[r][c])>abs(T[p][c]))p=r;[T[c],T[p]]=[T[p],T[c]];
const d=T[c][c];if(abs(d)<1e-12)continue;for(let j=0;j<2*n;j++)T[c][j]/=d;
for(let r=0;r<n;r++)if(r!==c&&T[r][c]){const f=T[r][c];for(let j=0;j<2*n;j++)T[r][j]-=f*T[c][j];}
}
return T.map(r=>r.slice(n));
}
function fitRidgeW(X,y,l,pen,wts){
const p=X[0].length,B=arr(p,()=>Array(p).fill(0)),b=Array(p).fill(0);
for(let i=0;i<X.length;i++){const w=wts?wts[i]:1;for(let j=0;j<p;j++){if(!X[i][j])continue;b[j]+=w*X[i][j]*y[i];for(let k=0;k<p;k++)B[j][k]+=w*X[i][j]*X[i][k];}}
for(let j=0;j<p;j++)B[j][j]+=l*pen[j];const inv=invert(B);return{beta:inv.map(r=>predict(b,r)),inv};
}
function fitHuberRidge(X,y,l,pen){
let{beta}=fitRidgeW(X,y,l,pen);
for(let it=0;it<20;it++){
const res=X.map((x,i)=>y[i]-predict(beta,x)),sc=max(.1,1.4826*med(res.map(abs)));
const nw=fitRidgeW(X,y,l,pen,res.map(r=>{const u=abs(r)/sc;return u<=1.345?1:1.345/u;})).beta;
if(max(...nw.map((v,j)=>abs(v-beta[j])))<1e-7)return nw;beta=nw;
}
return beta;
}
const looResiduals=(X,y,l,pen)=>{const{beta,inv}=fitRidgeW(X,y,l,pen);return X.map((x,i)=>(y[i]-predict(beta,x))/(1-sum(x,(v,j)=>v*predict(x,inv[j]))));};
const rankOf=a=>{const r=Array(a.length);a.map((_,i)=>i).sort((i,j)=>a[i]-a[j]||i-j).forEach((i,k)=>{r[i]=k+1;});return r;};
const spearman=(a,b)=>{const ra=rankOf(a),rb=rankOf(b),n=a.length;return 1-(6*sum(ra,(v,i)=>(v-rb[i])**2))/(n*(n*n-1));};
const fmtNum=(n,d=0)=>n.toFixed(d).replace(/\B(?=(\d{3})+\b)/g,',');
const fmtUsd=(n,d)=>(n<0?'-':'')+'$'+fmtNum(abs(n),d||0);
const fmtCompact=n=>{const a=abs(n),i=a>=1e9?3:a>=1e6?2:a>=1e3?1:0;return fmtUsd(n/1e3**i,i===2?1:i!==1||a<1e4?2:+(a<1e5))+['','K','M','B'][i]};
const stemOf=n=>n.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0]||'',isInfra=p=>PROD.has(p.category)||VER.test(p.name)||PW.test(p.name)||EX.test(p.name);
const hasTok=p=>p.gecko_id!==null||p.symbol!==null||(typeof p.mcap_usd==='number'&&p.mcap_usd>0);
const whyInfra=p=>PROD.has(p.category)?p.category.toLowerCase():EX.test(p.name)?'custodial/exchange':PW.test(p.name)?'wrapped/staked':'versioned release';
function classify(snap){
const w=new Set(snap.watchlist),ms=Date.parse(snap.as_of+'T00:00:00Z');
const items=snap.protocols.map(p=>{const yrs=p.listed_at?max(0,(ms-Date.parse(p.listed_at+'T00:00:00Z'))/(365.25*864e5)):null,h=fnv1a(p.slug);return{slug:p.slug,name:p.name,category:p.category||'Uncategorised',chains:p.chains||[],tvl:p.tvl_usd,change7d:typeof p.change_7d==='number'?p.change_7d:null,mcap:typeof p.mcap_usd==='number'&&p.mcap_usd>0?p.mcap_usd:null,yrs,onWatchlist:w.has(p.slug),stem:stemOf(p.name),hasTok:hasTok(p),infra:isInfra(p),noise:((parseInt(h.slice(0,6),16)%2000)/1000)-1,slugLen:(p.slug.length-12)/10};});
// Other TVL only.
for(const p of items)p.related=sum(items,q=>q!==p&&group(q)===group(p)?q.tvl:0);
const brands=items.filter(p=>p.hasTok&&p.stem.length>=3&&!FSTOP.has(p.stem)),ts=new Map(brands.filter(p=>!p.infra||p.mcap).map(p=>[p.stem,p.name]));
for(const p of items){
if(p.hasTok){p.lane='TOKEN';p.whyNotRanked=p.mcap?'traded token':'token recorded';}
else if(p.onWatchlist){p.warning=p.infra?'Watchlist exception · '+p.category:brands.some(q=>q.stem===p.stem)?'Watchlist · shared brand, check issuer':'';p.lane='WATCH';p.whyNotRanked='';}
else if(p.infra){p.lane='INFRA';p.whyNotRanked=whyInfra(p);}
else if(ts.has(p.stem)){p.lane='SIBLING';p.whyNotRanked='possible sibling of '+ts.get(p.stem);}
else{p.lane=p.tvl>=snap.floor_usd?'OFFLIST':'EARLY';p.whyNotRanked='';}
}
return items;
}
// Train-only scaling.
const group=p=>p.stem.length>=3&&!FSTOP.has(p.stem)?p.stem:p.slug;
const gC=v=>max(-50,min(100,v??0))/100;
const calm=g=>1/(1+20*abs(g));
const maturity=y=>y/(1+y);
const service=p=>+/lend|staking|deriv|bridge|privacy|collateral/i.test(p.category);
const current=k=>['v3','uniform','shrink','no7d','noAge','noCalm','noSector','noWeek','noTVL'].includes(k);
const lambda=k=>current(k)&&k!=='v3'?8:10;
function design(train,k,alt){
const revised=current(k);
const avgCalm=mean(train.filter(p=>p.change7d!=null).map(p=>calm(gC(p.change7d))));
const logs=train.map(p=>log(p.tvl)),mu=mean(logs),scale=sd(logs);
const age=med(train.filter(p=>p.yrs!=null).map(p=>p.yrs)),counts={};
for(const p of train)counts[p.category]=(counts[p.category]||0)+1;
const cats=K(counts).filter(c=>counts[c]>=(k==='status'?2:8)).sort();
const freq={};if(k==='status'||revised)for(const p of train)for(const c of p.chains)freq[c]=(freq[c]||0)+1;
const nets=K(freq).filter(c=>freq[c]>=10);
const x=p=>{
const t=log(p.tvl),v=(t-mu)/scale;
if(k==='TVL')return[1,v];
const a=log(1+(p.yrs??age)),g=gC(p.change7d),cs=cats.map(c=>+(p.category===c));
if(k==='status')return [1,v,g,a,+(p.yrs==null),log(1+p.chains.length),+(p.chains.length===1),+(/curator|allocator|yield|rwa|farm/i.test(p.category)),...cs,...nets.map(c=>+p.chains.includes(c)),1/(1+a),exp(-20*abs(g)),M.tanh(10*g),+(p.change7d==null),+(p.chains.length>2),+(p.tvl>=5e7),a*a,exp(-4*a),exp(-12*a),log(1+(p.chains.length?min(...p.chains.map(c=>freq[c]||0)):0)),log(1+p.related/5e7),+p.chains.some(c=>c.toLowerCase()===p.stem),a*v,v*v];
if(revised){
const n=counts[p.category]||0,old=k==='v3',r=old ? .5/(1+n):1/(1+3*M.sqrt(n));
const size=!old&&!n&&k!=='noSector'&&v>0?v/2:v;
const steady=p.change7d==null?0:calm(g)-avgCalm;
const overlap=mean(p.chains.map(c=>freq[c]||0))/train.length;
const net=old?1:overlap*(1+r/2)/M.sqrt(p.chains.length||1);
return [1,k==='noTVL'?0:size,k==='no7d'||k==='noWeek'?0:g,k==='noAge'?0:maturity(p.yrs??age),k==='noCalm'||k==='noWeek'?0:steady,...(k==='noSector'?[]:[...cs,service(p)*net,r]),...(alt?[p[alt]]:[])];
}
return[1,v,k==='size'?0:g,k==='size'?0:a,...cs,...(alt?[p[alt]]:[])];
};
return{x,mu,scale,cats,age,avgCalm,counts};
}
function trainValue(tr,k='M3',l=lambda(k),alt){
if(k==='ratio')return{est:p=>{const same=tr.filter(q=>p.category===q.category);return log(p.tvl)+med((same.length>=3?same:tr).map(q=>log(q.mcap/q.tvl)));}};
const d=design(tr,k,alt),X=tr.map(d.x),y=tr.map(p=>log(p.mcap));
const pen=X[0].map((_,j)=>{
if(!j)return 0;
if(k==='v3')return j===1||j===4||j>=5+d.cats.length?1:12;
if(current(k))return j<5?1:j<5+d.cats.length?12:[.5,.375,.75][j-5-d.cats.length];
if(j>=4&&j<4+d.cats.length)return 4;
return k==='v2'&&[2,3].includes(j)?4:1;
});
let w;
if(current(k)&&k!=='uniform'){
const raw=tr.map(p=>{
const a=k==='noAge'?1:1+(p.yrs??d.age),b=k==='noWeek'||k==='noCalm'?1:1+(p.change7d==null?d.avgCalm:calm(gC(p.change7d)));
return k==='v3'?M.sqrt(a)*b:a*a*b**1.5/M.sqrt(1+(k==='noSector'?0:service(p)*d.counts[p.category]/4));
});
const cap=k==='v3'?Infinity:2.5*mean(raw),t=raw.map(v=>min(cap,v)),u=mean(t);w=t.map(v=>v/u);
}
const beta=k==='Huber'?fitHuberRidge(X,y,l,pen):fitRidgeW(X,y,l,pen,w).beta;
return{...d,ess:w?tr.length**2/sum(w,x=>x*x):tr.length,beta,est:p=>predict(beta,d.x(p))};
}
const held=(cp,p)=>cp.filter(q=>group(q)!==group(p));
const older=(cp,p)=>held(cp,p).filter(q=>q.yrs>p.yrs);
const ordered=cp=>cp.filter(p=>p.yrs!=null).sort((a,b)=>b.yrs-a.yrs).slice(25);
const err=(f,p)=>log(p.mcap)-f.est(p);
const loo=(cp,...args)=>cp.map(p=>err(trainValue(held(cp,p),...args),p));
const width=res=>quantile(res.map(abs),.8);
function evaluate(cp,k,l=lambda(k),alt,interval=false){
const args=[k,l,alt],res=loo(cp,...args),runs=[];
const wf=ordered(cp).map(p=>{
const tr=older(cp,p),e=err(trainValue(tr,...args),p);
if(interval)runs.push({slug:p.slug,n:tr.length,e,w:width(loo(tr,...args))});
return e;
});
return{kind:k,l,looGeom:missFactor(res),wfMed:medianMiss(wf),wfGeom:missFactor(wf),worst:exp(max(...wf.map(abs))),tail:exp(quantile(wf.map(abs),.9)),band:width(res),runs,oot80:interval?mean(runs.map(r=>+(abs(r.e)<=r.w))):null};
}
const fold=p=>parseInt(fnv1a(group(p)),16)%10;
function nested(cp){
const es=[];
for(let i=0;i<10;i++){
const tr=cp.filter(p=>fold(p)!==i),grid=['shrink','uniform'].flatMap(k=>[1,3,10,30].map(l=>[missFactor(loo(tr,k,l)),k,l])).sort((a,b)=>a[0]-b[0]);
const f=trainValue(tr,...grid[0].slice(1));
for(const p of cp)if(fold(p)===i)es.push(err(f,p));
}
return missFactor(es);
}
function statusFit(tr){
const d=design(tr,'status'),X=tr.map(d.x),pen=X[0].map((_,j)=>j?1:0);
const prob=z=>1/(1+exp(-max(-20,min(20,z))));
let b=pen.map(()=>0);
for(let t=0;t<10;t++){
const z=X.map(x=>predict(b,x)),ps=z.map(prob),w=ps.map(p=>max(.0001,p*(1-p)));
const next=fitRidgeW(X,z.map((v,i)=>v+(+tr[i].hasTok-ps[i])/w[i]),2,pen,w).beta;
const gap=max(...b.map((v,j)=>abs(next[j]-v)));b=next;if(gap<1e-7)break;
}
return p=>prob(predict(b,d.x(p)));
}
function statusScore(pool){
const oof=[],bySlug={};
for(let i=0;i<10;i++){
const tr=pool.filter(p=>fold(p)!==i),score=statusFit(tr),base=mean(tr.map(p=>+p.hasTok));
for(const p of pool)if(fold(p)===i){
bySlug[p.slug]=score(p);
oof.push({slug:p.slug,group:group(p),fold:i,y:+p.hasTok,p:bySlug[p.slug],base});
}
}
const pos=oof.filter(d=>d.y),neg=oof.filter(d=>!d.y),bs=k=>mean(oof.map(d=>(d[k]-d.y)**2));
const auc=mean(pos.map(a=>mean(neg.map(b=>a.p>b.p?1:a.p===b.p?.5:0))));
return{n:pool.length,oof,bySlug,brier:bs('p'),base:bs('base'),auc};
}
function familyInput(p,others){
if(!others?.length)return p;
const ps=[p,...others],tvl=sum(ps,q=>q.tvl),ages=ps.map(q=>q.yrs).filter(a=>a!=null);
const lead=ps.slice().sort((a,b)=>b.tvl-a.tvl||(a.slug<b.slug?-1:1))[0];
return{tvl,chains:[...new Set(ps.flatMap(p=>p.chains))],category:lead.category,yrs:ages.length?max(...ages):null,change7d:sum(ps,q=>gC(q.change7d)*q.tvl)*100/tvl};
}
function price(f,p,others){
const q=familyInput(p,others);
return exp(f.est(q))*p.tvl/q.tvl;
}
function whatIf(L,p,tm=1,gp=p.change7d,yrs=p.yrs){
return max(1,rnd(price(L.model.fit,{...p,tvl:p.tvl*tm,change7d:gp,yrs},p.others)));
}
function playbookOf(c){
const types=[
['LIQUIDITY','Liquidity Manager','check range and simulate a paired deposit','test removal for imbalance',4,40],
['DEX','Dexs','test a spot swap with minimum output','price a reverse swap against the spread cap',4,30],
['INDEX','Indexes','check weights and quote a basket mint','price redemption against NAV',2,35],
['CDP','CDP,CDP Manager','quote collateral fees at zero debt','verify zero debt qualifies and price unlock',2,35],
['CREDIT','Uncollateralized Lending','check access, borrower caps and term','check recovery and redemption dates',2,40],
['LEND','Lending,Collateral Markets','check caps and test unlevered supply','test partial withdrawal against free cash',2,25],
['CURATOR','Risk Curators,Onchain Capital Allocator','check mandate and preview vault shares','check top exposure and price redemption',2,35],
['FARM','Leveraged Farming','verify unlevered access. Skip if debt required','check zero debt and test unwind',2,40],
['VAULT','Yield,Yield Aggregator,Farm','test a deposit and verify vault shares','price redemption and check delay',2,35],
['RWA','RWA','check region, minimum and redemption dates','quote subscription and settlement',2,55],
['EVENT','Prediction Market','check region and resolution rules before quoting','check bids, disputes and settlement',4,45],
['OTC','OTC Marketplace','check access and get a two-way quote','compare fees and settlement dates',2,45],
['MARKET','Basis Trading,Derivatives,Interest Rate Derivatives','verify settlement and quote a funded order','check exit depth and funding cost',4,45],
['STAKE','Staking Pool,Restaking,Anchor BTC,Decentralized BTC','check slashing and unlock queue','test unstaking and settlement lag',2,40],
['PAY','Payments','preview a routed invoice payment','check expiry, fees and refunds',2,40],
['CHAIN','Chain','verify chain ID and simulate a transfer','check finality and price return',2,40],
['CUSTODY','CeDeFi','check custody, deposit and exit limits','quote a withdrawal with fees',2,40],
['GOV','Governance Incentives','verify voting rights and lock term','check voting snapshot and unlock date',2,40],
['COVER','Insurance','verify exclusions, premium and expiry','check claims and cancellation cost',2,40],
['CARD','Crypto Card Issuer','check region, card fees and load minimum','price refund with FX fees',2,40],
['ISSUE','Dual-Token Stablecoin,Stablecoin Wrapper','check backing and simulate issuance','quote redemption vs reference price',2,35]
];
const [cls,,act,check,legs,mins]=types.find(t=>t[1].split(',').includes(c))||['VERIFY','',`confirm that a public ${c} action exists and obtain a fee quote`,'check official eligibility and preview the exit',2,40];
return{cls,act,check,legs,mins,lever:1};
}
const chainInfoOf=ch=>ch.map(chain=>{
const tier=ALT.has(chain)?'alt-L1':L2.has(chain)?'L2':L1.has(chain)?'L1':'other';
return{chain,tier,txUsd:CHAIN_FEE[tier]};
}).sort((a,b)=>a.txUsd-b.txUsd||(a.chain<b.chain?-1:1))[0]||{chain:'unverified',txUsd:1};
function farmTier(p,C,pr=PRESETS.base,txUsd=p.chainInfo.txUsd){
const {legs,mins}=p.playbook,tx=legs+6,slip=min(.03,COMMON.slipK*C/p.tvl);
const cents=x=>rnd(100*x)/100,tradeCost=2*cents(legs*C*(COMMON.feeBps/1e4+slip)/2),gasCost=tx*txUsd,fees=tradeCost+gasCost;
const carry=cents(C*COMMON.rf*COMMON.weeks/52),hours=(110+COMMON.weeks*COMMON.weeklyCheckMin+mins)/60,timeCost=cents(hours*pr.hurdle),cost=fees+carry+timeCost;
const share=C/(p.tvl+C),unit=p.implied*share*(1-pr.tgeHaircut),gross=unit*pr.poolPct;
const lowNet=p.p10==null?null:p.p10*share*(1-pr.tgeHaircut)*pr.poolPct-cost;
const pool=p.implied*pr.poolPct*(1-pr.tgeHaircut),pot=rnd(pool*1e4),due=rnd(cost*1e4);
return{C,cost,pool,limit:flr(pot/due),cutoff:flr(C*pot/due)-C,lowNet,fees,tradeCost,gasCost,carry,timeCost,hours,tx,txUsd,share,slip,gross,required:cost/gross,breakEvenPool:cost/unit,base:gross-cost,x2:2*gross-cost,x3:3*gross-cost,bear:.4*gross-cost,hourly:(gross-cost)/hours};
}
function gradeFarm(p,floor=0){
const ladder=TIERS.map(C=>{
const byPreset=Object.fromEntries(K(PRESETS).map(k=>[k,farmTier(p,C,PRESETS[k])]));
const passes=K(PRESETS).filter(k=>C>=floor&&!p.warning&&byPreset[k].base>=.5*byPreset[k].cost);
return{C,passes,byPreset,base:byPreset.base};
});
const eligible=ladder.filter(a=>a.C>=floor);
if(!eligible.length)return{ladder,label:'HOLD'};
const best=[...eligible].sort((a,b)=>b.passes.length-a.passes.length||b.base.base-a.base.base)[0];
const flat=eligible.map(a=>a.base).reduce((x,y)=>x.cost<=y.cost?x:y);
return{ladder,flat,passes:best.passes,tier:best.base,bestC:best.C,label:['SKIP','SPEC','LEAN','ROBUST'][best.passes.length]};
}
function buildFarmSteps(p){
const t=p.farm.tier,{chain}=p.chainInfo,b=p.playbook,gas=2*t.txUsd,half=t.tradeCost/2+b.legs*t.txUsd/2;
const s=(day,min,cashUsd,tx,action)=>({day,min,cashUsd,tx,action});
const steps=[
s('Before',30,0,0,`${p.name} · ${p.warning||p.category}. ${p.warning?'Stop here until issuer verified.':t.base<.5*t.cost?'Stop here until terms improve.':'Stop if ineligible or pro rata pool below '+(M.ceil(15000*t.breakEvenPool)/100).toFixed(2)+'% for entry.'}`),
s('Day 0',15,gas,2,`Verify minimum ≤ ${fmtUsd(t.C)} and access on ${chain} before test funding.`),
s('Day 1',b.mins,half,b.legs/2,`On ${p.name}, ${b.act}. Cap total entry friction at ${fmtUsd(half,2)}.`),
s('Day 7',20,0,0,`In simulation, ${b.check}. Stop on failure.`),
s('Weeks 1–12',COMMON.weeks*COMMON.weeklyCheckMin,t.carry,0,`Check weekly. At fixed value and cost exit above ${fmtUsd(t.cutoff)} TVL pro rata or ${fmtNum(t.limit)} equal shares.`),
s('Day 84',25,half,b.legs/2,`Close on ${chain} within ${fmtUsd(half,2)} friction. Allow for the withdrawal queue.`),
s('Exit',10,gas,2,'Revoke approvals and reconcile costs.'),
s('If issued',10,gas,2,'Check official contract and eligibility before claiming.')
];
return{steps,strings:steps.map(x=>`${x.day} · ${x.action} ${fmtUsd(x.cashUsd,2)} / ${x.min} min / ${x.tx} tx.`),totalCashUsd:sum(steps,x=>x.cashUsd),totalMin:sum(steps,x=>x.min),totalTx:sum(steps,x=>x.tx)};
}
function buildLedger(snap){
const items=classify(snap),rk=items.filter(p=>!p.whyNotRanked);
const pool=items.filter(p=>!p.infra),nat=pool.filter(p=>p.hasTok&&p.mcap),cp=nat.filter(p=>p.mcap>=1e6&&p.mcap/p.tvl>=.02&&p.mcap/p.tvl<=20);
const status=statusScore(pool),fit=trainValue(cp,'shrink'),m3=evaluate(cp,'shrink',8,null,true);
m3.nested=nested(cp);
const ablation=['noTVL','no7d','noAge','noCalm','noSector','noWeek'].map(k=>evaluate(cp,k));
const v2=evaluate(cp,'v2',10,null,true),v3=evaluate(cp,'v3',10,null,true);
const compare=m3.runs.map((r,i)=>({old:abs(v3.runs[i].e),now:abs(r.e)}));
const wins=compare.filter(p=>p.now<p.old).length;
const within2=compare.filter(p=>p.now<=log(2)).length;
const ladder=['ratio','TVL','size'].map(k=>evaluate(cp,k)).concat(m3);
const huberCheck=evaluate(cp,'Huber'),prior=evaluate(cp,'M3'),wide=evaluate(nat,'shrink');
const placebos=['noise','slugLen'].map(k=>evaluate(cp,'shrink',8,k));
const allPlacebosRejected=placebos.every(m=>m.looGeom>m3.looGeom&&m.wfGeom>m3.wfGeom);
const families=[],byStem={};
for(const p of rk)if(p.stem.length>=4&&!FSTOP.has(p.stem))(byStem[p.stem]??=[]).push(p);
for(const a of Object.values(byStem))if(a.length>1)families.push(a);
const stress=[...new Set(cp.map(group))].map(k=>trainValue(cp.filter(q=>group(q)!==k),'shrink'));
const low=min(...cp.map(p=>p.tvl)),high=max(...cp.map(p=>p.tvl)),res=loo(cp,'shrink');
const ranked=rk.map(p=>{
const others=byStem[p.stem]?.filter(q=>q!==p)||[],z=familyInput(p,others),share=p.tvl/z.tvl;
const x=fit.x(z),b=fit.beta,v=price(fit,p,others),implied=max(1,rnd(v));
const waterfall={base:exp(b[0]),TVL:exp(b[1]*x[1]),growth:exp(b[2]*x[2]),age:exp(b[3]*x[3]),calm:exp(b[4]*x[4]),sector:exp(predict(b.slice(5),x.slice(5))),family:share};
const nearestComps=cp.map((q,i)=>{
const a=fit.x(q);
return{...q,heldValue:q.mcap/exp(res[i]),distance:sum(a,(u,j)=>(x[j]-u)**2)};
}).sort((a,b)=>a.distance-b.distance).slice(0,3);
const r={...p,fullSize:v*waterfall.TVL,support:fit.counts[z.category]||0,others,share,waterfall,nearestComps,implied,extrapolated:z.tvl<low||z.tvl>high,p10:max(1,rnd(v/exp(m3.band))),p90:rnd(v*exp(m3.band)),playbook:playbookOf(p.category),chainInfo:chainInfoOf(p.chains),peer:status.bySlug[p.slug]};
const trials=stress.map(f=>price(f,p,others));
r.dropRange=[rnd(min(...trials)),rnd(max(...trials))];
r.farm=gradeFarm(r);r.plan=buildFarmSteps(r);
return r;
}).sort((a,b)=>b.implied-a.implied||b.tvl-a.tvl||(a.slug<b.slug?-1:1));
const rndm=rng(20261114),ranks=ranked.map(()=>[]),coeff=[];
for(let i=0;i<200;i++){
const f=trainValue(arr(cp.length,()=>cp[flr(rndm()*cp.length)]),'shrink');
coeff.push([f.beta[1]/f.scale,f.beta[2],f.beta[3],f.beta[4]]);
const pos=rankOf(ranked.map(r=>-price(f,r,r.others)));
pos.forEach((v,j)=>ranks[j].push(v));
}
ranked.forEach((r,i)=>{r.rank=i+1;r.rankInterval={p10:quantile(ranks[i],.1),p90:quantile(ranks[i],.9)};});
const coef=[fit.beta[1]/fit.scale,fit.beta[2],fit.beta[3],fit.beta[4]].map((v,j)=>[v,...[.05,.95].map(q=>quantile(coeff.map(c=>c[j]),q))]);
const rhoTvl=spearman(ranked.map(r=>r.implied),ranked.map(r=>r.tvl));
const count=(a,key)=>a.reduce((m,p)=>{const k=key(p);m[k]=(m[k]||0)+1;return m;},{});
const byTvl=(a,b)=>b.tvl-a.tvl,excludedNoToken=items.filter(p=>!p.hasTok&&p.whyNotRanked).sort(byTvl);
return{asOf:snap.as_of,totalProtocols:items.length,watchlistTotal:snap.watchlist.length,items,ranked,families,excludedNoToken,
notRanked:items.filter(p=>p.whyNotRanked).sort(byTvl),laneCounts:count(items,p=>p.lane),
naiveTop20Excluded:items.filter(p=>!p.hasTok).sort(byTvl).slice(0,20).filter(p=>p.whyNotRanked).length,
gradeCounts:{ROBUST:0,LEAN:0,SPEC:0,SKIP:0,...count(ranked,r=>r.farm.label)},
model:{stressN:stress.length,fit,ablation,v2,v3,wins,within2,coef,status,m3,ladder,huberCheck,prior,wide,placebos,allPlacebosRejected,rhoTvl,nComps:cp.length,nAll:nat.length,ootCalibrated:m3.oot80>=.7&&m3.oot80<=.9}};
}
const toBoard=L=>L.ranked.map(r=>({slug:r.slug,name:r.name,rank:r.rank,lane:r.lane,warning:r.warning||'',implied_value_usd:r.implied,p10_usd:r.p10,p90_usd:r.p90,drop_range_usd:r.dropRange,rank_p10:r.rankInterval.p10,rank_p90:r.rankInterval.p90,farm_grade:r.farm.label,farm_tier_usd:r.farm.bestC,plan_type:r.playbook.cls,net_low_usd:rnd(r.farm.tier.lowNet*100)/100,break_even_pool_pct:rnd(r.farm.tier.breakEvenPool*1e3)/10,farm_steps:r.plan.strings}));
const boardFingerprint=b=>fnv1a(JSON.stringify(b));
const API={buildLedger,classify,toBoard,boardFingerprint,whatIf,farmTier,gradeFarm,buildFarmSteps,fitRidge:fitRidgeW,fitHuberRidge,predict,looResiduals,trainValue,evaluate,statusScore,missFactor,medianMiss,quantile,spearman,rng,fmtUsd,fmtCompact,fmtNum,COMMON,PRESETS,TIERS,CHAIN_FEE};
root.AtlasEngine=API;if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
