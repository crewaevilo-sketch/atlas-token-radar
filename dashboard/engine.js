(function(root){
'use strict';
let M=Math,{log,exp,abs,round:rnd,max,min,floor:flr,sqrt}=M,arr=(n,f)=>Array.from({length:n},f),K=Object.keys;
let S=x=>new Set(x.split(','));
let PROD=S('Bridge,Canonical Bridge,Stablecoin Wrapper,Liquid Staking,Liquid Restaking,Restaked BTC,CEX'),FSTOP=S('project,protocol,finance,network,capital,digital,defi');
let L1=S('Ethereum,Bitcoin'),L2=S('Arbitrum,Optimism,Base,Polygon,Linea,Scroll,Mantle,zkSync Era,BOB,Ink,Unichain,Katana,Berachain,Plume Mainnet,Robinhood Chain,Starknet');
let ALT=S('Solana,Sui,Sei,Sonic,Binance,Avalanche,Stellar,Tron,Hyperliquid L1,Monad,Plasma,Flare,Bittensor,Arc,CORE,BSquared,Proton,Stacks,Kava,Babylon Genesis');
let VER=/\s([Vv]\d+(\.\d+)?|\d+\.\d+)$/,PW=/\b(wrapped|staked|staking)\b/i,EX=/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini|Robinhood|Circle)\b/i;
let CHAIN_FEE={L1:4,L2:.15,'alt-L1':.05,other:1},COMMON={rf:.05,weeks:12,slipK:5,feeBps:5,weeklyCheckMin:10};
let PRESETS={conservative:{poolPct:.06,tgeHaircut:.35,hurdle:30},base:{poolPct:.10,tgeHaircut:.30,hurdle:25},optimistic:{poolPct:.15,tgeHaircut:.20,hurdle:20}};
let TIERS=[2000,10000,40000];
let rng=s=>()=>{s=(s+0x6d2b79f5)|0;let t=M.imul(s^(s>>>15),1|s);t=(t+M.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
let fnv1a=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=M.imul(h^s.charCodeAt(i),0x01000193)>>>0;return('0000000'+h.toString(16)).slice(-8);};
let sum=(a,f)=>a.reduce((s,v,i)=>s+(f?f(v,i):v),0),mean=a=>a.length?sum(a)/a.length:0,sd=a=>{let m=mean(a);return sqrt(mean(a.map(v=>(v-m)**2)))||1;};
let sorted=a=>[...a].sort((u,v)=>u-v),quantile=(a,p)=>sorted(a)[min(a.length-1,flr(p*a.length))],med=a=>{let b=sorted(a),n=b.length;return (b[n>>1]+b[n-1>>1])/2};
let missFactor=r=>exp(sum(r,e=>abs(e))/r.length),medianMiss=r=>exp(med(r.map(abs))),predict=(b,x)=>sum(x,(v,j)=>v*b[j]);
function invert(B){
let n=B.length,T=B.map((r,i)=>[...r,...arr(n,(_,j)=>+(i===j))]);
for(let c=0;c<n;c++){
let p=c;for(let r=c+1;r<n;r++)if(abs(T[r][c])>abs(T[p][c]))p=r;[T[c],T[p]]=[T[p],T[c]];
let d=T[c][c];if(abs(d)<1e-12)continue;for(let j=0;j<2*n;j++)T[c][j]/=d;
for(let r=0;r<n;r++)if(r!==c&&T[r][c]){let f=T[r][c];for(let j=0;j<2*n;j++)T[r][j]-=f*T[c][j];}
}
return T.map(r=>r.slice(n));
}
function fitRidgeW(X,y,l,pen,wts){
let p=X[0].length,B=arr(p,()=>Array(p).fill(0)),b=Array(p).fill(0);
for(let i=0;i<X.length;i++){let w=wts?wts[i]:1;for(let j=0;j<p;j++){if(!X[i][j])continue;b[j]+=w*X[i][j]*y[i];for(let k=0;k<p;k++)B[j][k]+=w*X[i][j]*X[i][k];}}
for(let j=0;j<p;j++)B[j][j]+=l*pen[j];let inv=invert(B);return{beta:inv.map(r=>predict(b,r)),inv};
}
function fitHuberRidge(X,y,l,pen){
let{beta}=fitRidgeW(X,y,l,pen);
for(let it=0;it<20;it++){
let res=X.map((x,i)=>y[i]-predict(beta,x)),sc=max(.1,1.4826*med(res.map(abs)));
let nw=fitRidgeW(X,y,l,pen,res.map(r=>{let u=abs(r)/sc;return u<=1.345?1:1.345/u;})).beta;
if(max(...nw.map((v,j)=>abs(v-beta[j])))<1e-7)return nw;beta=nw;
}
return beta;
}
let looResiduals=(X,y,l,pen)=>{const{beta,inv}=fitRidgeW(X,y,l,pen);return X.map((x,i)=>(y[i]-predict(beta,x))/(1-sum(x,(v,j)=>v*predict(x,inv[j]))));};
let rankOf=a=>{let r=Array(a.length);a.map((_,i)=>i).sort((i,j)=>a[i]-a[j]||i-j).forEach((i,k)=>{r[i]=k+1;});return r;};
let spearman=(a,b)=>{let ra=rankOf(a),rb=rankOf(b),n=a.length;return 1-(6*sum(ra,(v,i)=>(v-rb[i])**2))/(n*(n*n-1));};
let fmtNum=(n,d=0)=>n.toFixed(d).replace(/\B(?=(\d{3})+\b)/g,',');
let fmtUsd=(n,d)=>(n<0?'-':'')+'$'+fmtNum(abs(n),d||0);
let fmtCompact=n=>{let a=abs(n),i=a>=1e9?3:a>=1e6?2:a>=1e3?1:0;return fmtUsd(n/1e3**i,i===2?1:i!==1||a<1e4?2:+(a<1e5))+['','K','M','B'][i]};
let stemOf=n=>n.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0]||'',isInfra=p=>PROD.has(p.category)||VER.test(p.name)||PW.test(p.name)||EX.test(p.name);
let hasTok=p=>p.gecko_id!==null||p.symbol!==null||(p.mcap_usd>0);
let whyInfra=p=>PROD.has(p.category)?p.category.toLowerCase():EX.test(p.name)?'custodial/exchange':PW.test(p.name)?'wrapped/staked':'versioned release';
function classify(snap){
let w=new Set(snap.watchlist),ms=Date.parse(snap.as_of);
let items=snap.protocols.map(p=>{
let {slug,name,category,chains,tvl_usd:tvl,listed_at,mcap_usd:m}=p;
return{slug,name,category:category||'Uncategorised',chains:chains||[],symbol:p.symbol,id:p.gecko_id,tvl,change7d:p.change_7d??null,mcap:m>0?m:null,yrs:listed_at?max(0,(ms-Date.parse(listed_at))/315576e5):null,onWatchlist:w.has(slug),stem:stemOf(name),hasTok:hasTok(p),infra:isInfra(p),noise:parseInt(fnv1a(slug).slice(0,6),16)%2000/1000-1,slugLen:(slug.length-12)/10};
});
// Other TVL only.
for(let p of items)p.related=sum(items,q=>q!==p&&group(q)===group(p)?q.tvl:0);
let brands=items.filter(p=>p.hasTok&&p.stem.length>=3&&!FSTOP.has(p.stem)),ts=new Map(brands.filter(p=>!p.infra||p.mcap).map(p=>[p.stem,p.name]));
for(let p of items){
if(p.hasTok){p.lane='TOKEN';p.whyNotRanked=[p.symbol,p.id,p.mcap?fmtCompact(p.mcap):'cap n/a'].filter(Boolean).join(' · ');}
else if(p.onWatchlist){p.warning=p.infra?'Watchlist exception · '+p.category:brands.some(q=>q.stem===p.stem)?'Watchlist · shared brand, check issuer':'';p.lane='WATCH';p.whyNotRanked='';}
else if(p.infra){p.lane='INFRA';p.custody=p.category==='CEX'||!PROD.has(p.category)&&EX.test(p.name);p.whyNotRanked=whyInfra(p);}
else if(ts.has(p.stem)){p.lane='SIBLING';p.whyNotRanked='possible sibling of '+ts.get(p.stem);}
else{p.lane=p.tvl>=snap.floor_usd?'OFFLIST':'EARLY';p.whyNotRanked='';}
}
return items;
}
// Train-only scaling.
let group=p=>p.stem.length>=3&&!FSTOP.has(p.stem)?p.stem:p.slug;
let gC=v=>max(-50,min(100,v??0))/100;
let calm=g=>1/(1+20*abs(g));
let maturity=y=>y/(1+y);
let service=p=>+/lend|staking|deriv|bridge|privacy|collateral/i.test(p.category);
let current=k=>k==='v3'||k==='uniform'||k==='shrink'||k?.startsWith('no');
let lambda=k=>current(k)&&k!=='v3'?8:10;
function design(train,k,alt){
let revised=current(k);
let avgCalm=mean(train.filter(p=>p.change7d!=null).map(p=>calm(gC(p.change7d))));
let logs=train.map(p=>log(p.tvl)),mu=mean(logs),scale=sd(logs);
let age=med(train.map(p=>p.yrs).filter(y=>y!=null)),counts={};
for(let p of train)counts[p.category]=(counts[p.category]||0)+1;
let cats=K(counts).filter(c=>counts[c]>=(k==='status'?2:8)).sort();
let freq={};if(k==='status'||revised)for(let p of train)for(let c of p.chains)freq[c]=(freq[c]||0)+1;
let nets=K(freq).filter(c=>freq[c]>=10);
let x=p=>{
let t=log(p.tvl),v=(t-mu)/scale;
if(k==='TVL')return[1,v];
let a=log(1+(p.yrs??age)),g=gC(p.change7d),cs=cats.map(c=>+(p.category===c));
if(k==='status')return [1,v,g,a,+(p.yrs==null),log(1+p.chains.length),+(p.chains.length===1),+(/curator|allocator|yield|rwa|farm/i.test(p.category)),...cs,...nets.map(c=>+p.chains.includes(c)),1/(1+a),exp(-20*abs(g)),M.tanh(10*g),+(p.change7d==null),+(p.chains.length>2),+(p.tvl>=5e7),a*a,exp(-4*a),exp(-12*a),log(1+(p.chains.length?min(...p.chains.map(c=>freq[c]||0)):0)),log(1+p.related/5e7),+p.chains.some(c=>c.toLowerCase()===p.stem),a*v,v*v];
if(revised){
let n=counts[p.category]||0,old=k==='v3',r=old ? .5/(1+n):1/(1+3*sqrt(n));
let size=!old&&!n&&k!=='noSector'&&v>0?v/2:v;
let steady=p.change7d==null?0:calm(g)-avgCalm;
let overlap=mean(p.chains.map(c=>freq[c]||0))/train.length;
let net=old?1:overlap*(1+r/2)/sqrt(p.chains.length||1);
return [1,k==='noTVL'?0:size,k==='no7d'||k==='noWeek'?0:g,k==='noAge'?0:maturity(p.yrs??age),k==='noCalm'||k==='noWeek'?0:steady,...(k==='noSector'?[]:[...cs,service(p)*net,r]),...(alt?[p[alt]]:[])];
}
return[1,v,k==='size'?0:g,k==='size'?0:a,...cs,...(alt?[p[alt]]:[])];
};
return{x,mu,scale,cats,age,avgCalm,counts};
}
function trainValue(tr,k='M3',l=lambda(k),alt){
if(k==='ratio')return{est:p=>{let same=tr.filter(q=>p.category===q.category);return log(p.tvl)+med((same.length>=3?same:tr).map(q=>log(q.mcap/q.tvl)));}};
let d=design(tr,k,alt),X=tr.map(d.x),y=tr.map(p=>log(p.mcap));
let pen=X[0].map((_,j)=>{
if(!j)return 0;
if(k==='v3')return j===1||j===4||j>=5+d.cats.length?1:12;
if(current(k))return j<5?1:j<5+d.cats.length?12:[.5,.375,.75][j-5-d.cats.length];
if(j>=4&&j<4+d.cats.length)return 4;
return k==='v2'&&[2,3].includes(j)?4:1;
});
let w;
if(current(k)&&k!=='uniform'){
let raw=tr.map(p=>{
let a=k==='noAge'?1:1+(p.yrs??d.age),b=k==='noWeek'||k==='noCalm'?1:1+(p.change7d==null?d.avgCalm:calm(gC(p.change7d)));
return k==='v3'?sqrt(a)*b:a*a*b**1.5/sqrt(1+(k==='noSector'?0:service(p)*d.counts[p.category]/4));
});
let cap=k==='v3'?Infinity:2.5*mean(raw),t=raw.map(v=>min(cap,v)),u=mean(t);w=t.map(v=>v/u);
}
let beta=k==='Huber'?fitHuberRidge(X,y,l,pen):fitRidgeW(X,y,l,pen,w).beta;
return{...d,ess:w?tr.length**2/sum(w,x=>x*x):tr.length,beta,est:p=>predict(beta,d.x(p))};
}
let held=(cp,p)=>cp.filter(q=>group(q)!==group(p));
let older=(cp,p)=>held(cp,p).filter(q=>q.yrs>p.yrs);
let ordered=cp=>cp.filter(p=>p.yrs!=null).sort((a,b)=>b.yrs-a.yrs).slice(25);
let err=(f,p)=>log(p.mcap)-f.est(p);
let loo=(cp,...args)=>cp.map(p=>err(trainValue(held(cp,p),...args),p));
let width=res=>quantile(res.map(abs),.8);
function evaluate(cp,k,l=lambda(k),alt,interval=false){
let args=[k,l,alt],res=loo(cp,...args),runs=[];
let wf=ordered(cp).map(p=>{
let tr=older(cp,p),e=err(trainValue(tr,...args),p);
if(interval)runs.push({slug:p.slug,n:tr.length,e,w:width(loo(tr,...args))});
return e;
});
return{kind:k,l,looGeom:missFactor(res),wfMed:medianMiss(wf),wfGeom:missFactor(wf),worst:exp(max(...wf.map(abs))),tail:exp(quantile(wf.map(abs),.9)),band:width(res),runs,oot80:interval?mean(runs.map(r=>+(abs(r.e)<=r.w))):null};
}
// Keep all test caps, even if the training rule would discard them.
function transfer(core,all){
let fit=tr=>trainValue(tr,'shrink'),band=(tr,peers)=>width(peers.map(q=>err(fit(held(tr,q)),q)));
let runs=ordered(all).map(p=>{
 let tr=older(core,p);
 return{slug:p.slug,e:err(fit(tr),p),w:band(tr,older(all,p)),old:width(loo(tr,'shrink'))};
});
return{runs,band:band(core,all),hits:k=>runs.filter(r=>abs(r.e)<=r[k]).length};
}
let fold=p=>parseInt(fnv1a(group(p)),16)%10;
function nested(cp){
let es=[];
for(let i=0;i<10;i++){
let tr=cp.filter(p=>fold(p)!==i),grid=['shrink','uniform'].flatMap(k=>[1,3,10,30].map(l=>[missFactor(loo(tr,k,l)),k,l])).sort((a,b)=>a[0]-b[0]);
let f=trainValue(tr,...grid[0].slice(1));
for(let p of cp)if(fold(p)===i)es.push(err(f,p));
}
return missFactor(es);
}
function statusFit(tr){
let d=design(tr,'status'),X=tr.map(d.x),pen=X[0].map((_,j)=>j?1:0);
let prob=z=>1/(1+exp(-max(-20,min(20,z))));
let b=pen.map(()=>0);
for(let t=0;t<10;t++){
let z=X.map(x=>predict(b,x)),ps=z.map(prob),w=ps.map(p=>max(.0001,p*(1-p)));
let next=fitRidgeW(X,z.map((v,i)=>v+(+tr[i].hasTok-ps[i])/w[i]),2,pen,w).beta;
let gap=max(...b.map((v,j)=>abs(next[j]-v)));b=next;if(gap<1e-7)break;
}
return p=>prob(predict(b,d.x(p)));
}
function statusScore(pool){
let oof=[],bySlug={};
for(let i=0;i<10;i++){
let tr=pool.filter(p=>fold(p)!==i),score=statusFit(tr),base=mean(tr.map(p=>+p.hasTok));
for(let p of pool)if(fold(p)===i){
bySlug[p.slug]=score(p);
oof.push({slug:p.slug,group:group(p),fold:i,y:+p.hasTok,p:bySlug[p.slug],base});
}
}
let pos=oof.filter(d=>d.y),neg=oof.filter(d=>!d.y),bs=k=>mean(oof.map(d=>(d[k]-d.y)**2));
let auc=mean(pos.map(a=>mean(neg.map(b=>a.p>b.p?1:a.p===b.p?.5:0))));
return{n:pool.length,oof,bySlug,brier:bs('p'),base:bs('base'),auc};
}
function familyInput(p,others){
if(!others?.length)return p;
let ps=[p,...others],tvl=sum(ps,q=>q.tvl),ages=ps.map(q=>q.yrs).filter(a=>a!=null);
let lead=ps.slice().sort((a,b)=>b.tvl-a.tvl||(a.slug<b.slug?-1:1))[0];
return{tvl,chains:[...new Set(ps.flatMap(p=>p.chains))],category:lead.category,yrs:ages.length?max(...ages):null,change7d:sum(ps,q=>gC(q.change7d)*q.tvl)*100/tvl};
}
function price(f,p,others){
let q=familyInput(p,others);
return exp(f.est(q))*p.tvl/q.tvl;
}
function whatIf(L,p,tm=1,gp=p.change7d,yrs=p.yrs){
return max(1,rnd(price(L.model.fit,{...p,tvl:p.tvl*tm,change7d:gp,yrs},p.others)));
}
function playbookOf(c){
let types=[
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
let [cls,,act,check,legs,mins]=types.find(t=>t[1].split(',').includes(c))||['VERIFY','',`confirm that public ${c} access and quote fees`,'check eligibility and exit',2,40];
return{cls,act,check,legs,mins,lever:1};
}
let chainInfoOf=ch=>ch.map(chain=>{
let tier=ALT.has(chain)?'alt-L1':L2.has(chain)?'L2':L1.has(chain)?'L1':'other';
return{chain,tier,txUsd:CHAIN_FEE[tier]};
}).sort((a,b)=>a.txUsd-b.txUsd||(a.chain<b.chain?-1:1))[0]||{chain:'unverified',txUsd:1};
function farmTier(p,C,pr=PRESETS.base,txUsd=p.chainInfo.txUsd){
let {legs,mins}=p.playbook,tx=legs+6,slip=min(.03,COMMON.slipK*C/p.tvl);
let cents=x=>rnd(100*x)/100,tradeCost=2*cents(legs*C*(COMMON.feeBps/1e4+slip)/2),gasCost=tx*txUsd,fees=tradeCost+gasCost;
let carry=cents(C*COMMON.rf*COMMON.weeks/52),hours=(110+COMMON.weeks*COMMON.weeklyCheckMin+mins)/60,timeCost=cents(hours*pr.hurdle),cost=fees+carry+timeCost;
let share=C/(p.tvl+C),unit=p.implied*share*(1-pr.tgeHaircut),gross=unit*pr.poolPct;
let lowNet=p.p10==null?null:p.p10*share*(1-pr.tgeHaircut)*pr.poolPct-cost;
let pool=p.implied*pr.poolPct*(1-pr.tgeHaircut),pot=rnd(pool*1e4),due=rnd(cost*1e4);
return{C,cost,pool,limit:flr(pot/due),cutoff:flr(C*pot/due)-C,lowNet,fees,tradeCost,gasCost,carry,timeCost,hours,tx,txUsd,share,slip,gross,required:cost/gross,breakEvenPool:cost/unit,base:gross-cost,x2:2*gross-cost,x3:3*gross-cost,bear:.4*gross-cost,hourly:(gross-cost)/hours};
}
function gradeFarm(p,floor=0){
let ladder=TIERS.map(C=>{
let byPreset=Object.fromEntries(K(PRESETS).map(k=>[k,farmTier(p,C,PRESETS[k])]));
let passes=K(PRESETS).filter(k=>C>=floor&&!p.warning&&byPreset[k].base>=.5*byPreset[k].cost);
return{C,passes,byPreset,base:byPreset.base};
});
let eligible=ladder.filter(a=>a.C>=floor);
if(!eligible.length)return{ladder,label:'HOLD'};
let best=[...eligible].sort((a,b)=>b.passes.length-a.passes.length||b.base.base-a.base.base)[0];
let flat=eligible.map(a=>a.base).reduce((x,y)=>x.cost<=y.cost?x:y);
return{ladder,flat,passes:best.passes,tier:best.base,bestC:best.C,label:['SKIP','SPEC','LEAN','ROBUST'][best.passes.length]};
}
function buildFarmSteps(p){
let t=p.farm.tier,{chain}=p.chainInfo,b=p.playbook,gas=2*t.txUsd,half=t.tradeCost/2+b.legs*t.txUsd/2;
let s=(day,min,cashUsd,tx,action)=>({day,min,cashUsd,tx,action});
let steps=[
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
function screenPool(items,floor){
let raw=items.filter(p=>!p.hasTok).sort((a,b)=>b.tvl-a.tvl),large=raw.filter(p=>p.tvl>=floor);
let screened=large.filter(p=>!p.custody),blocked=screened.filter(p=>p.lane==='INFRA'||p.lane==='SIBLING');
return{raw,large,screened,blocked};
}
function buildLedger(snap){
let items=classify(snap),rk=items.filter(p=>!p.whyNotRanked);
let pool=items.filter(p=>!p.infra),nat=pool.filter(p=>p.hasTok&&p.mcap),cp=nat.filter(p=>p.mcap>=1e6&&p.mcap/p.tvl>=.02&&p.mcap/p.tvl<=20);
let status=statusScore(pool),fit=trainValue(cp,'shrink'),m3=evaluate(cp,'shrink',8,null,true);
m3.nested=nested(cp);
let audit=transfer(cp,nat),refits=[trainValue(nat,'shrink'),trainValue(cp,'noSector')];
let ablation=['noTVL','no7d','noAge','noCalm','noSector','noWeek'].map(k=>evaluate(cp,k));
let v2=evaluate(cp,'v2',10,null,true),v3=evaluate(cp,'v3',10,null,true);
let wins=m3.runs.filter((r,i)=>abs(r.e)<abs(v3.runs[i].e)).length,within2=m3.runs.filter(r=>abs(r.e)<=log(2)).length;
let ladder=['ratio','TVL','size'].map(k=>evaluate(cp,k)).concat(m3);
let huberCheck=evaluate(cp,'Huber'),prior=evaluate(cp,'M3'),wide=evaluate(nat,'shrink');
let placebos=['noise','slugLen'].map(k=>evaluate(cp,'shrink',8,k));
let allPlacebosRejected=placebos.every(m=>m.looGeom>m3.looGeom&&m.wfGeom>m3.wfGeom);
let byStem=Object.groupBy(rk.filter(p=>p.stem.length>=4&&!FSTOP.has(p.stem)),p=>p.stem),families=Object.values(byStem).filter(a=>a.length>1);
let stress=[...new Set(cp.map(group))].map(k=>trainValue(cp.filter(q=>group(q)!==k),'shrink'));
let low=min(...cp.map(p=>p.tvl)),high=max(...cp.map(p=>p.tvl)),res=loo(cp,'shrink');
let ranked=rk.map(p=>{
let others=byStem[p.stem]?.filter(q=>q!==p)||[],z=familyInput(p,others),share=p.tvl/z.tvl;
let x=fit.x(z),b=fit.beta,v=price(fit,p,others),implied=max(1,rnd(v));
let waterfall={base:exp(b[0]),TVL:exp(b[1]*x[1]),growth:exp(b[2]*x[2]),age:exp(b[3]*x[3]),calm:exp(b[4]*x[4]),sector:exp(predict(b.slice(5),x.slice(5))),family:share};
let nearestComps=cp.map((q,i)=>{
let a=fit.x(q);
return{...q,heldValue:q.mcap/exp(res[i]),distance:sum(a,(u,j)=>(x[j]-u)**2)};
}).sort((a,b)=>a.distance-b.distance).slice(0,3);
let r={...p,refits:refits.map(f=>rnd(price(f,p,others))),fullSize:v*waterfall.TVL,support:fit.counts[z.category]||0,others,share,waterfall,nearestComps,implied,extrapolated:z.tvl<low||z.tvl>high,p10:max(1,rnd(v/exp(m3.band))),p90:rnd(v*exp(m3.band)),playbook:playbookOf(p.category),chainInfo:chainInfoOf(p.chains),peer:status.bySlug[p.slug]};
let trials=stress.map(f=>price(f,p,others));
r.dropRange=[rnd(min(...trials)),rnd(max(...trials))];
r.farm=gradeFarm(r);r.plan=buildFarmSteps(r);
return r;
}).sort((a,b)=>b.implied-a.implied||b.tvl-a.tvl||(a.slug<b.slug?-1:1));
let rndm=rng(20261114),ranks=ranked.map(()=>[]),coeff=[];
for(let i=0;i<200;i++){
let f=trainValue(arr(cp.length,()=>cp[flr(rndm()*cp.length)]),'shrink');
coeff.push([f.beta[1]/f.scale,f.beta[2],f.beta[3],f.beta[4]]);
let pos=rankOf(ranked.map(r=>-price(f,r,r.others)));
pos.forEach((v,j)=>ranks[j].push(v));
}
ranked.forEach((r,i)=>{r.rank=i+1;r.rankInterval={p10:quantile(ranks[i],.1),p90:quantile(ranks[i],.9)};});
let coef=[fit.beta[1]/fit.scale,fit.beta[2],fit.beta[3],fit.beta[4]].map((v,j)=>[v,...[.05,.95].map(q=>quantile(coeff.map(c=>c[j]),q))]);
let rhoTvl=spearman(ranked.map(r=>r.implied),ranked.map(r=>r.tvl));
let count=(a,key)=>a.reduce((m,p)=>(m[key(p)]=(m[key(p)]||0)+1,m),{});
let notRanked=items.filter(p=>p.whyNotRanked).sort((a,b)=>b.tvl-a.tvl);
return{asOf:snap.as_of,totalProtocols:items.length,watchlistTotal:snap.watchlist.length,items,ranked,families,excludedNoToken:notRanked.filter(p=>!p.hasTok),notRanked,laneCounts:count(items,p=>p.lane),
naiveTop20Excluded:screenPool(items,snap.floor_usd).raw.slice(0,20).filter(p=>p.whyNotRanked).length,
gradeCounts:{ROBUST:0,LEAN:0,SPEC:0,SKIP:0,...count(ranked,r=>r.farm.label)},
model:{audit,stressN:stress.length,fit,ablation,v2,v3,wins,within2,coef,status,m3,ladder,huberCheck,prior,wide,placebos,allPlacebosRejected,rhoTvl,nComps:cp.length,nAll:nat.length,ootCalibrated:m3.oot80>=.7&&m3.oot80<=.9}};
}
let toBoard=L=>L.ranked.map(r=>({slug:r.slug,name:r.name,rank:r.rank,lane:r.lane,warning:r.warning||'',implied_value_usd:r.implied,p10_usd:r.p10,p90_usd:r.p90,drop_range_usd:r.dropRange,rank_p10:r.rankInterval.p10,rank_p90:r.rankInterval.p90,farm_grade:r.farm.label,farm_tier_usd:r.farm.bestC,plan_type:r.playbook.cls,net_low_usd:rnd(r.farm.tier.lowNet*100)/100,break_even_pool_pct:rnd(r.farm.tier.breakEvenPool*1e3)/10,farm_steps:r.plan.strings,wide_usd:r.refits[0],no_sector_usd:r.refits[1]}));
let boardFingerprint=b=>fnv1a(JSON.stringify(b));
let API={transfer,screenPool,buildLedger,classify,toBoard,boardFingerprint,whatIf,farmTier,gradeFarm,buildFarmSteps,fitRidge:fitRidgeW,fitHuberRidge,predict,looResiduals,trainValue,evaluate,statusScore,missFactor,medianMiss,quantile,spearman,rng,fmtUsd,fmtCompact,fmtNum,COMMON,PRESETS,TIERS,CHAIN_FEE};
root.AtlasEngine=API;if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
