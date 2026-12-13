/* engine.js — shared ATLAS token radar engine (Node 22 main.ts + browser). Deterministic, zero network, zero hardcoded protocol names. */
(function(root){
'use strict';
const M=Math,log=M.log,exp=M.exp,abs=M.abs,rnd=M.round,max=M.max,min=M.min,flr=M.floor,arr=(n,f)=>Array.from({length:n},f),A=Object.assign;
const DAY=864e5,SEED=20261114,LGRID=[.1,.3,1,3,10,30],CM=/\B(?=(\d{3})+(?!\d))/g,S=(x)=>new Set(x.split(','));
const PROD=S('Bridge,Canonical Bridge,Liquid Staking,Liquid Restaking,Restaked BTC,CEX'),FSTOP=S('project,protocol,finance,network,capital,digital,defi');
const L1=S('Ethereum,Bitcoin'),L2=S('Arbitrum,Optimism,Base,Polygon,Linea,Scroll,Mantle,zkSync Era,BOB,Ink,Unichain,Katana,Berachain,Plume Mainnet,Robinhood Chain,Starknet');
const ALT=S('Solana,Sui,Sei,Sonic,Binance,Avalanche,Stellar,Tron,Hyperliquid L1,Monad,Plasma,Flare,Bittensor,Arc,CORE,BSquared,Proton,Stacks,Kava,Babylon Genesis');
const VER=/\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/,PW=/\b(wrapped|staked|staking)\b/i,EX=/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const CHAIN_FEE={L1:4,L2:.15,'alt-L1':.05,other:1},COMMON={rf:.05,weeks:12,slipK:5,feeBps:5,txUsd:.5,minutes:150,weeklyCheckMin:10};
const PRESETS={conservative:{poolPct:.06,tgeHaircut:.35,hurdle:30,beliefK:.8},base:{poolPct:.10,tgeHaircut:.30,hurdle:25,beliefK:1},optimistic:{poolPct:.15,tgeHaircut:.20,hurdle:20,beliefK:1.2}};
const TIERS=[2000,10000,40000],TN={2000:'Scout',10000:'Core',40000:'Max'};
const rng=(s)=>()=>{s=(s+0x6d2b79f5)|0;let t=M.imul(s^(s>>>15),1|s);t=(t+M.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const fnv1a=(s)=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=M.imul(h,0x01000193)>>>0;}return('0000000'+h.toString(16)).slice(-8);};
const sum=(a,f)=>a.reduce((s,v,i)=>s+(f?f(v,i):v),0),mean=(a)=>a.length?sum(a)/a.length:0,sd=(a)=>{const m=mean(a);return M.sqrt(mean(a.map((v)=>(v-m)**2)))||1;};
const quantile=(a,p)=>{const s=[...a].sort((u,v)=>u-v);return s[min(s.length-1,flr(p*s.length))];};
const missFactor=(r)=>exp(sum(r,(e)=>abs(e))/r.length),medianMiss=(r)=>exp(quantile(r.map(abs),.5)),predict=(b,x)=>sum(x,(v,j)=>v*b[j]);
function invert(B){
  const n=B.length,T=B.map((r,i)=>[...r,...arr(n,(_,j)=>+(i===j))]);
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(abs(T[r][c])>abs(T[p][c]))p=r;[T[c],T[p]]=[T[p],T[c]];
    const d=T[c][c];if(abs(d)<1e-12)continue;for(let j=0;j<2*n;j++)T[c][j]/=d;
    for(let r=0;r<n;r++)if(r!==c&&T[r][c]){const f=T[r][c];for(let j=0;j<2*n;j++)T[r][j]-=f*T[c][j];}
  }
  return T.map((r)=>r.slice(n));
}
function fitRidgeW(X,y,l,pen,wts){
  const p=X[0].length,B=arr(p,()=>new Array(p).fill(0)),b=new Array(p).fill(0);
  for(let i=0;i<X.length;i++){const w=wts?wts[i]:1;for(let j=0;j<p;j++){b[j]+=w*X[i][j]*y[i];for(let k=0;k<p;k++)B[j][k]+=w*X[i][j]*X[i][k];}}
  for(let j=0;j<p;j++)B[j][j]+=l*pen[j];const inv=invert(B);return{beta:inv.map((r)=>predict(b,r)),inv};
}
const fitRidge=(X,y,l,pen)=>fitRidgeW(X,y,l,pen,null);
function fitHuberRidge(X,y,l,pen){
  let{beta}=fitRidge(X,y,l,pen);
  for(let it=0;it<20;it++){
    const res=X.map((x,i)=>y[i]-predict(beta,x)),sc=max(.1,1.4826*quantile(res.map(abs),.5));
    const nw=fitRidgeW(X,y,l,pen,res.map((r)=>{const u=abs(r)/sc;return u<=1.345?1:1.345/u;})).beta;
    if(max(...nw.map((v,j)=>abs(v-beta[j])))<1e-7)return nw;beta=nw;
  }
  return beta;
}
const looResiduals=(X,y,l,pen)=>{const{beta,inv}=fitRidge(X,y,l,pen);return X.map((x,i)=>(y[i]-predict(beta,x))/(1-sum(x,(v,j)=>v*predict(x,inv[j]))));};
function walkForward(X,y,ord,st,l,pen,h){
  const res=[];for(let t=st;t<ord.length;t++){const tr=ord.slice(0,t),Xt=tr.map((i)=>X[i]),yt=tr.map((i)=>y[i]);res.push(y[ord[t]]-predict(h?fitHuberRidge(Xt,yt,l,pen):fitRidge(Xt,yt,l,pen).beta,X[ord[t]]));}return res;
}
function binnedQuantiles(v,r,bins=3,ps=[.1,.9]){
  const ord=v.map((_,i)=>i).sort((a,b)=>v[a]-v[b]||a-b),edges=arr(bins-1,(_,k)=>v[ord[flr(((k+1)*ord.length)/bins)]]);
  const binOf=(x)=>{const k=edges.findIndex((e)=>x<e);return k<0?bins-1:k;},g=arr(bins,()=>[]);
  v.forEach((x,i)=>g[binOf(x)].push(r[i]));return{binOf,edges,q:g.map((a)=>ps.map((p)=>quantile(a,p)))};
}
const coverage=(v,r,bq)=>sum(r,(e,i)=>{const[lo,hi]=bq.q[bq.binOf(v[i])];return+(e>=lo&&e<=hi);})/r.length;
const rankOf=(a)=>{const r=new Array(a.length);a.map((_,i)=>i).sort((i,j)=>a[i]-a[j]||i-j).forEach((i,k)=>{r[i]=k+1;});return r;};
const spearman=(a,b)=>{const ra=rankOf(a),rb=rankOf(b),n=a.length;return 1-(6*sum(ra,(v,i)=>(v-rb[i])**2))/(n*(n*n-1));};
function selectLambda(X,y,pen,grid){let best=null;for(const l of grid){const miss=missFactor(looResiduals(X,y,l,pen));if(!best||miss<best.miss)best={lambda:l,miss};}return best;}
function nestedMiss(X,y,pen,grid,K,seed){
  const rand=rng(seed),n=X.length,idx=arr(n,(_,i)=>i),res=[];
  for(let i=n-1;i>0;i--){const j=flr(rand()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]];}
  for(let k=0;k<K;k++){const tr=idx.filter((_,p)=>p%K!==k),te=idx.filter((_,p)=>p%K===k),Xt=tr.map((i)=>X[i]),yt=tr.map((i)=>y[i]),{beta}=fitRidge(Xt,yt,selectLambda(Xt,yt,pen,grid).lambda,pen);te.forEach((i)=>res.push(y[i]-predict(beta,X[i])));}
  return missFactor(res);
}
const fmtNum=(n,d)=>{const g=n<0?'-':'',a=abs(n);if(d>0){const s=a.toFixed(d).split('.');return g+s[0].replace(CM,',')+'.'+s[1];}return g+String(rnd(a)).replace(CM,',');};
const fmtUsd=(n,d)=>(n<0?'-':'')+'$'+fmtNum(abs(n),d||0);
const fmtCompact=(n)=>{const a=abs(n),g=n<0?'-':'';return a>=1e9?g+'$'+(a/1e9).toFixed(2)+'B':a>=1e6?g+'$'+(a/1e6).toFixed(1)+'M':a>=1e3?g+'$'+(a/1e3).toFixed(a<1e4?2:a<1e5?1:0)+'K':g+'$'+a.toFixed(2);};
const stemOf=(n)=>n.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0]||'',isInfra=(p)=>PROD.has(p.category)||VER.test(p.name)||PW.test(p.name)||EX.test(p.name);
const hasTok=(p)=>p.gecko_id!==null||p.symbol!==null||(typeof p.mcap_usd==='number'&&p.mcap_usd>0);
const whyInfra=(p)=>PROD.has(p.category)?p.category.toLowerCase():EX.test(p.name)?'exchange product':PW.test(p.name)?'wrapped/staked product':'versioned release';
function classify(snap){
  const w=new Set(snap.watchlist),ms=Date.parse(snap.as_of+'T00:00:00Z');
  const items=snap.protocols.map((p)=>{const yrs=p.listed_at?max(0,(ms-Date.parse(p.listed_at+'T00:00:00Z'))/(365.25*DAY)):null,h=fnv1a(p.slug);return{slug:p.slug,name:p.name,category:p.category||'Uncategorised',chains:p.chains||[],tvl:p.tvl_usd,change7d:typeof p.change_7d==='number'?p.change_7d:null,mcap:typeof p.mcap_usd==='number'&&p.mcap_usd>0?p.mcap_usd:null,yrs,ageUnknown:yrs===null,onWatchlist:w.has(p.slug),stem:stemOf(p.name),hasTok:hasTok(p),infra:isInfra(p),noise:((parseInt(h.slice(0,6),16)%2000)/1000)-1,slugLen:(p.slug.length-12)/10};});
  const ts=new Set(items.filter((p)=>p.hasTok&&(!p.infra||p.mcap!==null)&&p.stem.length>=3&&!FSTOP.has(p.stem)).map((p)=>p.stem));
  for(const p of items){
    if(p.hasTok){p.lane='TOKEN';p.whyNotRanked=p.mcap?'traded token':'token recorded';}
    else if(p.onWatchlist){p.lane='WATCH';p.whyNotRanked='';}
    else if(p.infra){p.lane='INFRA';p.whyNotRanked=whyInfra(p);}
    else if(ts.has(p.stem)){p.lane='SIBLING';p.whyNotRanked='tokenized brand sibling';}
    else{p.lane=p.tvl>=snap.floor_usd?'OFFLIST':'EARLY';p.whyNotRanked='';}
  }
  return items;
}
const playbookOf=(cat)=>{const c=(cat||'').toLowerCase();return/perp|deriv|dex|option|predict|trading|otc/.test(c)?{cls:'TRADE',lever:3,act:'execute hedged spot/perp swaps'}:/lend|borrow|cdp|stable|credit|collateral/.test(c)?{cls:'LEND',lever:1.5,act:'supply stablecoin collateral and cycle borrow/repay'}:/yield|vault|curator|basis|rwa|fund|allocator|farm/.test(c)?{cls:'YIELD',lever:1,act:'deposit into primary vault/strategy and hold receipt'}:{cls:'OTHER',lever:1,act:'deposit active liquidity and log weekly on-chain usage'};};
const chainInfoOf=(ch)=>{const l=ch&&ch.length?ch:['Ethereum'],inf=(c)=>ALT.has(c)?{chain:c,tier:'alt-L1',txUsd:.05}:L2.has(c)?{chain:c,tier:'L2',txUsd:.15}:L1.has(c)?{chain:c,tier:'L1',txUsd:4}:{chain:c,tier:'other',txUsd:1};return A({},l.map(inf).sort((a,b)=>a.txUsd-b.txUsd||(a.chain<b.chain?-1:1))[0],{chainCount:l.length});};
function farmTier(p,C,pr,txOv){
  const K=A({},COMMON,pr,txOv!=null?{txUsd:txOv}:{}),bel=min(.9,p.belief*K.beliefK),sh=min(1,(p.lever*C)/(p.tvl+C)),sl=min(.03,(K.slipK*C)/p.tvl);
  const tc=8*C*(K.feeBps/1e4+sl),gc=12*K.txUsd,fees=tc+gc,carry=(C*K.rf*K.weeks)/52,hrs=(K.minutes+K.weeklyCheckMin*K.weeks)/60,tmc=hrs*K.hurdle,cost=fees+carry+tmc;
  const u=p.worth*sh*bel*(1-K.tgeHaircut),net=(pl,k=1)=>pl*u*k-cost;
  return{C,cost,fees,tradeCost:tc,gasCost:gc,carry,timeCost:tmc,hours:hrs,share:sh,txUsd:K.txUsd,hurdle:K.hurdle,weeks:K.weeks,rf:K.rf,breakEvenPool:u>0?cost/u:Infinity,base:net(K.poolPct),bear:net(K.poolPct,.4),bull:net(K.poolPct,2)};
}
function gradeFarm(p,txUsd,tiers=TIERS,margin=.5){
  const ladder=tiers.map((C)=>{const bp={},ps=[];for(const k of Object.keys(PRESETS)){const t=farmTier(p,C,PRESETS[k],txUsd);bp[k]=t;if(t.base>=margin*t.cost)ps.push(k);}return{C,name:TN[C]||fmtUsd(C,0),passes:ps,base:bp.base,byPreset:bp};});
  let best=ladder[0];for(const it of ladder)if(it.passes.length>best.passes.length||(it.passes.length===best.passes.length&&it.base.base>best.base.base))best=it;
  let minLeanC=null;for(const c of[500,1e3,2e3,5e3,1e4,2e4,4e4,1e5]){const tb=farmTier(p,c,PRESETS.base,txUsd);if(tb.base>=margin*tb.cost){minLeanC=c;break;}}
  return{label:['SKIP','SPEC','LEAN','ROBUST'][best.passes.length],bestC:best.C,bestName:best.name,passes:best.passes,tier:best.base,ladder,minLeanC};
}
function buildFarmSteps(p,f){
  const t=f.tier,C=t.C,ch=p.chainInfo,pl=p.playbook,rt=t.tradeCost/4,tx2=2*t.txUsd,s=(day,min,cashUsd,tx,action)=>({day,min,cashUsd,tx,action});
  const steps=[
    s('day 0',15,0,0,`Check official ${p.name} docs for points rules and geo limits; create one dedicated wallet.`),
    s('day 0',20,tx2,2,`Fund ${fmtUsd(C,0)} on ${ch.chain} (${ch.tier} at ${fmtUsd(ch.txUsd,2)}/tx, cheapest of ${ch.chainCount} chain${ch.chainCount>1?'s':''}).`),
    s('day 1',30,rt+tx2,2,`Open ${pl.cls} position on ${p.name} (${ch.chain}): ${pl.act} (round trip 1 of 4).`),
    s('day 7',25,rt+tx2,2,`Run second ${pl.cls} cycle on ${p.name} to log multi-week depth and turnover (round trip 2 of 4).`),
    s('day 28',25,rt+tx2,2,`Rebalance position on ${ch.chain} and verify fee/slippage stays in budget (round trip 3 of 4).`),
    s('weeks 1-12',120,t.carry,0,`Hold ${fmtUsd(C,0)} for ${t.weeks}w with 10 min/wk checks (${rnd(t.rf*100)}%/yr T-bill carry included).`),
    s('day 84',20,rt+tx2,2,`Unwind ${p.name} position on ${ch.chain} (round trip 4 of 4) and archive transaction hashes.`),
    s('if token launches',15,tx2,2,'If a token launches, verify eligibility via official channels only (never DM links); claim and decide sell vs hold.'),
  ];
  return{steps,strings:steps.map((x)=>`${x.day}: ${x.action} Cost: ${fmtUsd(x.cashUsd,2)}. Time: ${x.min} min.`),totalCashUsd:sum(steps,(x)=>x.cashUsd),totalMin:sum(steps,(x)=>x.min),totalTx:sum(steps,(x)=>x.tx)};
}

function buildLedger(snap){
  const items=classify(snap),rk=items.filter((p)=>p.lane==='WATCH'||p.lane==='OFFLIST'||p.lane==='EARLY');
  const nat=items.filter((p)=>p.lane==='TOKEN'&&!p.infra&&p.mcap!==null),cp=nat.filter((p)=>p.mcap>=1e6&&p.mcap/p.tvl>=.02&&p.mcap/p.tvl<=20);
  const cS=nat.filter((p)=>p.mcap>=1e6&&p.mcap/p.tvl>=.05&&p.mcap/p.tvl<=10),aP=items.filter((p)=>p.lane==='TOKEN'&&p.infra&&p.mcap!==null);
  const cc={};cp.forEach((c)=>{cc[c.category]=(cc[c.category]||0)+1;});
  const bc=Object.keys(cc).filter((k)=>cc[k]>=8).sort((a,b)=>cc[b]-cc[a]||(a<b?-1:1)),rare=cp.filter((c)=>!bc.includes(c.category)).length;
  const medY=quantile(cp.filter((c)=>c.yrs!==null).map((c)=>c.yrs),.5),gC=(v)=>(v===null?0:max(-50,min(100,v)))/100;
  const lt=cp.map((c)=>log(c.tvl)),muL=mean(lt),sdL=sd(lt),muG=mean(cp.map((c)=>gC(c.change7d))),muA=mean(cp.map((c)=>log(1+(c.yrs===null?medY:c.yrs))));
  const minT=min(...cp.map((c)=>c.tvl)),maxT=max(...cp.map((c)=>c.tvl)),y=cp.map((c)=>log(c.mcap)),m3s={tvl:1,g:1,a:1,c:1};
  const ft=(p,sp)=>[1,...(sp.tvl?[(log(p.tvl)-muL)/sdL]:[]),...(sp.g?[gC(p.change7d)-muG]:[]),...(sp.a?[log(1+(p.yrs===null?medY:p.yrs))-muA]:[]),...(sp.c?bc.map((k)=>+(p.category===k)):[]),...(sp.n?[p.noise]:[]),...(sp.s?[p.slugLen]:[])];
  const pn=(sp)=>[0,...(sp.tvl?[1]:[]),...(sp.g?[1]:[]),...(sp.a?[1]:[]),...(sp.c?bc.map(()=>4):[]),...(sp.n?[1]:[]),...(sp.s?[1]:[])];
  const dI=cp.map((c,i)=>({i,yrs:c.yrs})).filter((x)=>x.yrs!==null).sort((a,b)=>b.yrs-a.yrs||a.i-b.i).map((x)=>x.i),wS=25,wL=dI.slice(wS).map((i)=>lt[i]);
  const m0E=(tr,c)=>{const sm=tr.filter((x)=>x.category===c.category),src=sm.length>=3?sm:tr;return log(c.mcap)-(log(c.tvl)+quantile(src.map((x)=>log(x.mcap/x.tvl)),.5));};
  const m0L=cp.map((c,i)=>m0E(cp.filter((_,j)=>j!==i),c)),m0W=[];for(let t=wS;t<dI.length;t++)m0W.push(m0E(dI.slice(0,t).map((i)=>cp[i]),cp[dI[t]]));
  const ladder=[{id:'M0',label:'Median ratio / cat',lambda:null,looGeom:missFactor(m0L),looMed:medianMiss(m0L),nested:null,wfGeom:missFactor(m0W),wfMed:medianMiss(m0W),oot80:coverage(wL,m0W,binnedQuantiles(lt,m0L,3,[.1,.9]))}];

  let m3=null;
  for(const[id,lb,sp]of[['M1','+ ln(TVL)',{tvl:1}],['M2','+ category (4x ridge)',{tvl:1,c:1}],['M3','+ 7d growth + age (ATLAS)',m3s]]){
    const X=cp.map((c)=>ft(c,sp)),pen=pn(sp),sel=selectLambda(X,y,pen,LGRID),loo=looResiduals(X,y,sel.lambda,pen),wf=walkForward(X,y,dI,wS,sel.lambda,pen,false),nested=nestedMiss(X,y,pen,LGRID,10,SEED),bq=binnedQuantiles(lt,loo,3,[.1,.9]);
    const rec={id,label:lb,lambda:sel.lambda,looGeom:sel.miss,looMed:medianMiss(loo),nested,wfGeom:missFactor(wf),wfMed:medianMiss(wf),oot80:coverage(wL,wf,bq)};
    ladder.push(rec);if(id==='M3')m3={X,pen,sel,loo,wf,bq,rec,fit:fitRidge(X,y,sel.lambda,pen)};
  }
  const hB=fitHuberRidge(m3.X,y,m3.sel.lambda,m3.pen),hL=cp.map((_,i)=>y[i]-predict(fitHuberRidge(m3.X.filter((__,j)=>j!==i),y.filter((__,j)=>j!==i),m3.sel.lambda,m3.pen),m3.X[i])),hW=walkForward(m3.X,y,dI,wS,m3.sel.lambda,m3.pen,true);
  const huberCheck={looGeom:missFactor(hL),looMed:medianMiss(hL),wfGeom:missFactor(hW),wfMed:medianMiss(hW),slopeTvl:hB[1]/sdL};
  const placebos=[['n','Placebo: slug hash'],['s','Placebo: slug length']].map(([k,lb])=>{const sp=A({},m3s,{[k]:1}),Xp=cp.map((c)=>ft(c,sp)),pp=pn(sp),lG=missFactor(looResiduals(Xp,y,m3.sel.lambda,pp)),wG=missFactor(walkForward(Xp,y,dI,wS,m3.sel.lambda,pp,false));return{label:lb,looGeom:lG,wfGeom:wG,rejected:lG>=m3.rec.looGeom*.99||wG>=m3.rec.wfGeom*.99};});
  const evSet=(nm,ls)=>({name:nm,n:ls.length,geomMiss:missFactor(ls.map((c)=>log(c.mcap)-predict(m3.fit.beta,ft(c,m3s))))});
  const compsSensitivity=[evSet('Strict (0.05x-10x)',cS),{name:'Clean (0.02x-20x)',n:cp.length,geomMiss:m3.rec.looGeom},evSet('All native',nat),evSet('Infra set-aside',aP)];
  const tN=['Intercept','TVL (ln, scaled)','7d growth','Age ln(1+yr)',...bc.map((c)=>'Cat: '+c)],bR=rng(SEED+17),bC=tN.map(()=>[]),bB=[];
  for(let b=0;b<200;b++){const ix=arr(cp.length,()=>flr(bR()*cp.length)),bb=fitRidge(ix.map((i)=>m3.X[i]),ix.map((i)=>y[i]),m3.sel.lambda,m3.pen).beta;bB.push(bb);bb.forEach((v,j)=>bC[j].push(v));}
  const coefTable=tN.map((nm,j)=>{const v=m3.fit.beta[j],lo=quantile(bC[j],.05),hi=quantile(bC[j],.95),cz=lo<=0&&hi>=0;return{name:nm,beta:v,ciLo:lo,ciHi:hi,crossesZero:cz,note:j===0?'base log-mcap':cz?'indistinguishable from 0; kept because the bounty names it':j===1?'primary scale signal (slope '+(v/sdL).toFixed(3)+')':'90% CI excludes 0'};});
  const pR=rng(SEED+99),permImportance=[1,2,3].map((j)=>{const ds=[];for(let b=0;b<50;b++){const col=m3.X.map((r)=>r[j]);for(let i=col.length-1;i>0;i--){const k=flr(pR()*(i+1));[col[i],col[k]]=[col[k],col[i]];}ds.push(missFactor(looResiduals(m3.X.map((r,i)=>r.map((v,c)=>(c===j?col[i]:v))),y,m3.sel.lambda,m3.pen))-m3.rec.looGeom);}return{name:tN[j],deltaLoo:mean(ds)};});

  const sg={},fm={};rk.forEach((p)=>{if(p.stem.length>=4&&!FSTOP.has(p.stem))(sg[p.stem]=sg[p.stem]||[]).push(p);});
  for(const[st,ms]of Object.entries(sg)){if(ms.length<2)continue;const tv=sum(ms,(m)=>m.tvl),ld=ms.slice().sort((a,b)=>b.tvl-a.tvl||(a.slug<b.slug?-1:1))[0],dt=ms.filter((m)=>m.yrs!==null);fm[st]={stem:st,count:ms.length,totalTvl:tv,synth:{tvl:tv,change7d:sum(ms,(m)=>gC(m.change7d)*m.tvl)/tv*100,yrs:dt.length?max(...dt.map((m)=>m.yrs)):null,category:ld.category}};}
  const prR=(p,beta)=>{const f=fm[p.stem];if(f){const fw=exp(predict(beta,ft(f.synth,m3s)));return{worth:fw*(p.tvl/f.totalTvl),famShare:p.tvl/f.totalTvl};}return{worth:exp(predict(beta,ft(p,m3s))),famShare:1};};

  const natP=items.filter((p)=>!p.infra),gR=natP.filter((p)=>p.hasTok).length/natP.length,ab=(yr)=>yr===null?'unk':yr<1?'0-1y':yr<2?'1-2y':'2y+';
  const belOf=(p)=>{const sub=natP.filter((q)=>q.category===p.category&&ab(q.yrs)===ab(p.yrs)),nt=sub.filter((q)=>q.hasTok).length,val=max(.15,min(.85,sub.length<8?gR:(nt+2*gR)/(sub.length+2)));return{value:val,note:sub.length<8?`descriptive: global native base rate (${rnd(gR*100)}%, n=${natP.length})`:`descriptive: ${nt} of ${sub.length} comparable protocols record a token`};};
  const cF=cp.map((c)=>({c,x:ft(c,m3s)}));
  const ranked=rk.map((p)=>{
    const pr=prR(p,m3.fit.beta),imp=max(1,rnd(pr.worth)),ex=p.tvl<minT||p.tvl>maxT,wm=(ex?1.25:1)*(p.ageUnknown?1.1:1),[qL,qH]=m3.bq.q[m3.bq.binOf(log(p.tvl))];
    const p10=max(1,rnd(pr.worth*exp(qL*wm))),p90=max(imp,rnd(pr.worth*exp(qH*wm))),b=m3.fit.beta,xS=ft(p,m3s),ct=sum(bc,(_,i)=>b[4+i]*xS[4+i]);
    const waterfall={baseUsd:exp(b[0]),catMult:exp(ct),tvlMult:exp(b[1]*xS[1]),growthMult:exp(b[2]*xS[2]),ageMult:exp(b[3]*xS[3]),famMult:fm[p.stem]?pr.worth/exp(predict(b,xS)):1};
    const nearestComps=cF.map(({c,x})=>({slug:c.slug,name:c.name,category:c.category,tvl:c.tvl,mcap:c.mcap,ratio:c.mcap/c.tvl,d:(x[1]-xS[1])**2+(x[2]-xS[2])**2+(x[3]-xS[3])**2+(c.category===p.category?0:.6)})).sort((a,b2)=>a.d-b2.d||(a.slug<b2.slug?-1:1)).slice(0,3);
    const playbook=playbookOf(p.category),chainInfo=chainInfoOf(p.chains),belief=belOf(p),farm=gradeFarm({tvl:p.tvl,worth:imp,belief:belief.value,lever:playbook.lever},chainInfo.txUsd);
    const rec=A({},p,{implied:imp,p10,p90,extrapolated:ex,family:fm[p.stem]?{stem:p.stem,count:fm[p.stem].count,share:pr.famShare}:null,waterfall,nearestComps,playbook,chainInfo,belief,farm});
    rec.plan=buildFarmSteps(rec,farm);return rec;
  });
  ranked.sort((a,b)=>b.implied-a.implied||b.tvl-a.tvl||(a.slug<b.slug?-1:1));ranked.forEach((r,i)=>{r.rank=i+1;});
  const rS=ranked.map(()=>[]);for(let b=0;b<bB.length;b++){const vs=ranked.map((r)=>prR(r,bB[b]).worth);vs.map((_,i)=>i).sort((a,c)=>vs[c]-vs[a]||ranked[c].tvl-ranked[a].tvl||(ranked[a].slug<ranked[c].slug?-1:1)).forEach((ix,pos)=>rS[ix].push(pos+1));}
  ranked.forEach((r,i)=>{r.rankInterval={p10:quantile(rS[i],.1),p50:quantile(rS[i],.5),p90:quantile(rS[i],.9)};});

  const rhoTvl=spearman(ranked.map((r)=>r.implied),ranked.map((r)=>r.tvl)),t10=new Set(ranked.slice().sort((a,b)=>b.tvl-a.tvl).slice(0,10).map((r)=>r.slug)),t10d=ranked.slice(0,10).filter((r)=>!t10.has(r.slug)).length;
  const laneCounts={WATCH:0,OFFLIST:0,EARLY:0,TOKEN:0,INFRA:0,SIBLING:0},gradeCounts={ROBUST:0,LEAN:0,SPEC:0,SKIP:0},presetPass={conservative:0,base:0,optimistic:0};
  items.forEach((p)=>{laneCounts[p.lane]++;});ranked.forEach((r)=>{gradeCounts[r.farm.label]++;for(const k of Object.keys(presetPass))if(r.farm.ladder.some((ld)=>ld.passes.includes(k)))presetPass[k]++;});
  return{
    asOf:snap.as_of,floorUsd:snap.floor_usd,watchlistTotal:snap.watchlist.length,totalProtocols:items.length,items,ranked,
    notRanked:items.filter((p)=>p.lane==='TOKEN'||p.lane==='INFRA'||p.lane==='SIBLING').sort((a,b)=>b.tvl-a.tvl),
    excludedNoToken:items.filter((p)=>p.lane==='INFRA'||p.lane==='SIBLING').sort((a,b)=>b.tvl-a.tvl),
    naiveTop20Excluded:items.filter((p)=>!p.hasTok).sort((a,b)=>b.tvl-a.tvl).slice(0,20).filter((p)=>p.lane==='INFRA'||p.lane==='SIBLING').length,
    laneCounts,gradeCounts,presetPass,closestFarms:ranked.slice().sort((a,b)=>(b.farm.tier.base/b.farm.tier.cost)-(a.farm.tier.base/a.farm.tier.cost)).slice(0,3),families:Object.values(fm),
    model:{nComps:cp.length,nDatedWf:dI.length-wS,bigCats:bc,rareCatComps:rare,medYrs:medY,muLt:muL,sdLt:sdL,muG,muA,lambda:m3.sel.lambda,beta:m3.fit.beta,ladder,m3:m3.rec,huberCheck,placebos,allPlacebosRejected:placebos.every((p)=>p.rejected),ootCalibrated:m3.rec.oot80>=.7&&m3.rec.oot80<=.9,compsSensitivity,coefTable,permImportance,rhoTvl,top10DiffCount:t10d,tvlDominanceNote:rhoTvl>.98?`Order tracks TVL (rho=${rhoTvl.toFixed(2)}); value-add is level & intervals`:`Spearman rho=${rhoTvl.toFixed(2)} vs TVL (${t10d}/10 top rows differ from TVL order)`},
    assumptions:{COMMON,PRESETS,TIERS,CHAIN_FEE,globalTokRate:gR},
  };
}
const toBoard=(L)=>L.ranked.map((r)=>({rank:r.rank,slug:r.slug,name:r.name,implied_value_usd:r.implied,p10_usd:r.p10,p90_usd:r.p90,rank_p10:r.rankInterval.p10,rank_p90:r.rankInterval.p90,lane:r.lane,farm_grade:r.farm.label,farm_tier_usd:r.farm.bestC,break_even_pool_pct:rnd(r.farm.tier.breakEvenPool*1e3)/10,farm_steps:r.plan.strings}));
const boardFingerprint=(b)=>fnv1a(b.map((r)=>r.rank+'|'+r.slug+'|'+r.implied_value_usd+'|'+r.farm_grade+'\n').join(''));
const whatIf=(L,p,tm,gp,yo)=>{const m=L.model,x=[1,(log(p.tvl*tm)-m.muLt)/m.sdLt,max(-50,min(100,gp))/100-m.muG,log(1+max(0,yo))-m.muA,...m.bigCats.map((k)=>+(p.category===k))];return max(1,rnd(exp(predict(m.beta,x))*(p.family?p.family.share:1)));};

const API={buildLedger,toBoard,boardFingerprint,whatIf,farmTier,gradeFarm,fitRidge,fitHuberRidge,predict,looResiduals,walkForward,missFactor,medianMiss,quantile,binnedQuantiles,coverage,spearman,selectLambda,nestedMiss,rng,fmtUsd,fmtCompact,fmtNum,COMMON,PRESETS,TIERS,CHAIN_FEE};
root.AtlasEngine=API;if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
