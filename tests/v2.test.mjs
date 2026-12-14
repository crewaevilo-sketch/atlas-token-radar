import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import E from '../dashboard/engine.js';
const S=JSON.parse(readFileSync(process.env.ATLAS_SNAPSHOT || '/input/snapshot.json'));
const L=E.buildLedger(S),rows=L.ranked,B=E.toBoard(L);
test('watchlist exceptions are visible, scoped and withheld from farming',()=>{
 const flag=rows.filter(p=>p.infra);
 assert.ok(flag.length);
 for(const p of flag) {
  assert.ok(p.onWatchlist && p.warning.includes(p.category));
  assert.equal(p.farm.label,'SKIP');
  assert.match(p.plan.strings[0],/Stop/);
 }
 assert.equal(new Set([...rows,...L.notRanked].map(p=>p.slug)).size,S.protocols.length);
});
test('all families and singletons reprice exactly, including undated rows',()=>{
 const bad=rows.filter(p=>E.whatIf(L,p,1,p.change7d,p.yrs)!==p.implied);
 assert.deepEqual(bad.map(p=>p.slug),[]);
 for(const p of rows) {
  assert.ok(p.p10<=p.implied && p.p90>=p.implied);
  assert.ok(E.whatIf(L,p,1.25,p.change7d,p.yrs)>0);
  const rebuilt=Object.values(p.waterfall).reduce((a,b)=>a*b,1);
  assert.equal(Math.round(rebuilt),p.implied);
 }
});
test('fingerprint covers every serialized field including steps and bands',()=>{
 for (const key of ['farm_steps','p10_usd','rank_p90','lane','implied_value_usd']){
  const alt=structuredClone(B);
  if(key==='farm_steps') alt[0][key][0]+=' test';
  else alt[0][key]+='!';
  assert.notEqual(E.boardFingerprint(alt),E.boardFingerprint(B),key);
 }
});
test('only pro rata in base case, scenario multiples are transparent and monotone',()=>{
 assert.equal(rows.find(p=>p.category==='Indexes').playbook.cls,'INDEX');
 for (const p of rows){
  assert.equal(p.playbook.lever,1);
  const t=p.farm.tier;
  assert.equal(t.share,t.C/(p.tvl+t.C));
  assert.ok(t.base<t.x2 && t.x2<t.x3 && t.bear<t.base);
  assert.ok(Math.abs(t.cost-(t.fees+t.carry+t.timeCost))<1e-8);
  assert.ok(Math.abs((t.base+t.cost)*t.required-t.cost)<1e-8);
  assert.equal(p.plan.totalTx,t.tx);
  assert.ok(p.plan.strings.every(s=>s.includes('min') && s.includes('$')));
  assert.match(p.plan.strings.join(' '),/stop|exit/i);
 }
});
test('family-held-out status scores improve over training prevalence',()=>{
 const z=L.model.status;
 assert.ok(z.brier<z.base && z.auc>0.5 && z.auc<=1);
 assert.equal(z.n,L.items.filter(p=>!p.infra).length);
 assert.equal(z.oof.length,z.n);
 assert.equal(new Set(z.oof.map(r=>r.slug)).size,z.n);
 const a=z.oof.filter(r=>r.y), b=z.oof.filter(r=>!r.y);
 assert.ok(Math.abs(a.reduce((s,p)=>s+b.reduce((t,q)=>t+(p.p>q.p?1:p.p===q.p?.5:0),0),0)/(a.length*b.length)-z.auc)<1e-9);
 const folds=new Map();
 for(const r of z.oof){
  if(folds.has(r.group)) assert.equal(r.fold,folds.get(r.group));
  folds.set(r.group,r.fold);
 }
});
test('full source stays below 60,000 bytes',()=>{
 const dir=new URL('../dashboard/',import.meta.url);
 assert.ok(readdirSync(dir).reduce((n,f)=>n+statSync(new URL(f,dir)).size,0)<60000);
});
test('zero price leakage into individual predictions and uncertainty calibration',()=>{
  const comps=L.items.filter(r=>r.hasTok&&!r.infra&&r.mcap>=1e6&&r.mcap/r.tvl>=.02&&r.mcap/r.tvl<=20);
  const v=L.model.m3, pick=v.runs[9], changed=comps.map(p=>p.slug===pick.slug?{...p,mcap:p.mcap*2}:p);
  const result=E.evaluate(changed,'shrink',v.l,null,true);
  const other=result.runs[9];
  assert.equal(other.slug,pick.slug);
  assert.ok(Math.abs(other.e-pick.e-Math.log(2))<1e-9);
  assert.equal(other.w,pick.w);
  assert.deepEqual(result.runs.slice(0,9),v.runs.slice(0,9));
  assert.ok(v.wfGeom<L.model.prior.wfGeom && v.wfMed<L.model.prior.wfMed);
  assert.ok(v.runs.every(p=>Number.isFinite(p.w)&&p.w>0));
});
test('training cannot see status labels of its own validation family',()=>{
  const pool=L.items.filter(p=>!p.infra),z=L.model.status;
  const g=z.oof.find(r=>z.oof.some(q=>q.slug!==r.slug&&r.group===q.group)).group;
  const block=z.oof.filter(r=>r.group===g);
  const changed=E.statusScore(pool.map(p=>block.some(r=>r.slug===p.slug)?{...p,hasTok:!p.hasTok}:p));
  for(const r of block)assert.equal(changed.bySlug[r.slug],r.p);
  assert.ok(z.oof.every(r=>Number.isFinite(r.p)&&r.p>0&&r.p<1));
  assert.ok(Math.abs(z.brier-z.oof.reduce((a,r)=>a+(r.y-r.p)**2,0)/z.n)<1e-10);
});
test('published plans reconcile to the cent, and scenarios stress every tier',()=>{
  for(const r of rows){
    const published=r.plan.strings.map(s=>s.match(/\$([\d,.]+) \/ (\d+) min \/ (\d+) tx\.$/));
    assert.ok(published.every(Boolean));
    const cents=published.reduce((a,m)=>a+Math.round(Number(m[1].replaceAll(',',''))*100),0);
    assert.equal(cents+Math.round(r.farm.tier.timeCost*100),Math.round(100*r.farm.tier.cost));
    for(const C of E.TIERS){
      const t=E.farmTier(r,C);
      assert.equal(t.base,t.gross-t.cost);
      assert.equal(t.x2,2*t.gross-t.cost);
      assert.equal(t.x3,3*t.gross-t.cost);
      assert.equal(t.bear,.4*t.gross-t.cost);
      assert.ok(Math.abs(E.farmTier(r,C,{...E.PRESETS.base,poolPct:t.breakEvenPool}).base)<1e-7);
    }
  }
});
test('family update recomputes pooled features and share at a different TVL',()=>{
  for(const r of rows.filter(r=>r.others.length)){
    const all=[{...r,tvl:r.tvl*2},...r.others].sort((a,b)=>b.tvl-a.tvl);
    const tvl=all.reduce((n,p)=>n+p.tvl,0),ages=all.map(p=>p.yrs).filter(y=>y!=null);
    const change7d=all.reduce((n,p)=>n+p.tvl*Math.min(100,Math.max(-50,p.change7d??0)),0)/tvl;
    const prediction=L.model.fit.est({tvl,chains:[...new Set(all.flatMap(p=>p.chains))],category:all[0].category,yrs:ages.length?Math.max(...ages):null,change7d});
    assert.equal(Math.round(Math.exp(prediction)*2*r.tvl/tvl),E.whatIf(L,r,2));
  }
});
test('screenshot data and dashboard match the canonical dossier, with full PNG streams',async()=>{
  const {execFileSync}=await import('node:child_process');
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {fileURLToPath}=await import('node:url');
  const {crc32,inflateSync}=await import('node:zlib');
  const {buildDossier}=await import('../vendor/makefun-board.ts');
  const root=fileURLToPath(new URL('..',import.meta.url)),dir=mkdtempSync(join(tmpdir(),'atlas-png-'));
  try {
    execFileSync(process.execPath,[join(root,'main.ts'),'--input',process.env.ATLAS_SNAPSHOT||'/input/snapshot.json','--output',dir]);
    const actual=readFileSync(join(dir,'dossier.json')),doc=JSON.parse(actual);
    assert.equal(Buffer.compare(actual,buildDossier(dir,{text_max_bytes:65536})),0);
    assert.ok(actual.length<=559129);
    for(const file of readdirSync(join(root,'dashboard'))){
      assert.ok(doc.text.includes(readFileSync(join(root,'dashboard',file),'utf8').trimEnd()));
    }
    assert.deepEqual(doc.images.map(x=>x.name),['1-board.png','2-detail.png','3-filtered.png']);
    for (const img of doc.images){
      const buf=Buffer.from(img.base64,'base64');
      assert.ok(buf.equals(readFileSync(join(root,'screenshots',img.name))));
      assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20),depth=buf[24],channels=({0:1,2:3,3:1,4:2,6:4})[buf[25]];
      assert.ok(Math.min(w,h)>=800 && Math.max(w,h)<=1440 && buf.length<=524288);
      assert.equal(buf[28],0);
      const pieces=[]; let last;
      for(let i=8;i<buf.length;){
        const n=buf.readUInt32BE(i),end=i+n+8;
        last=buf.toString('ascii',i+4,i+8);
        assert.equal(crc32(buf.subarray(i+4,end)),buf.readUInt32BE(end));
        if(last==='IDAT')pieces.push(buf.subarray(i+8,end));
        i=end+4;
      }
      assert.equal(last,'IEND');
      assert.equal(inflateSync(Buffer.concat(pieces)).length,h*(1+Math.ceil(w*channels*depth/8)));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

const priced=L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap>=1e6&&p.mcap/p.tvl>=.02&&p.mcap/p.tvl<=20);
test('v3.4 keeps sector and chain terms independent of age, growth direction and move size',()=>{
 const f=L.model.fit;
 for(const p of priced){
  const input=(change7d,yrs=1)=>f.x({...p,change7d,yrs});
  const a=input(5),b=input(-5),c=input(null,null);
  assert.equal(a.length,7+f.cats.length);
  const n=priced.filter(q=>q.category===p.category).length;
  const service=/lend|staking|deriv|bridge|privacy|collateral/i.test(p.category);
  const freq=p.chains.map(c=>priced.filter(q=>q.chains.includes(c)).length);
  const share=freq.length?freq.reduce((u,v)=>u+v,0)/freq.length/priced.length:0;
  const rarity=1/(1+3*Math.sqrt(n));
  assert.equal(a.at(-2),service?share*(1+rarity/2)/Math.sqrt(freq.length||1):0);
  assert.equal(a.at(-1),rarity);
  assert.deepEqual(a.slice(5,-2),f.cats.map(k=>+(k===p.category)));
  assert.deepEqual(a.slice(5),b.slice(5));
  assert.deepEqual(a.slice(5),c.slice(5));
  assert.equal(a[2],-b[2]);
  assert.equal(a[3],.5);
  assert.equal(a[4],b[4]);
  assert.ok(Math.abs(a[4]+f.avgCalm-.5)<1e-12);
  assert.equal(input(200)[2],1);
  assert.equal(input(-90)[2],-.5);
  assert.equal(c[2],0);
  assert.equal(c[4],0);
  assert.equal(c[3],f.age/(1+f.age));
 }
 const observed=priced.filter(p=>p.change7d!=null);
 assert.ok(Math.abs(observed.reduce((s,p)=>s+f.x(p)[4],0))<1e-9);
});
test('all methods use the same valuation cohorts and independent term removals',()=>{
 const {ablation,m3,v2,v3,wins,within2,ladder}=L.model;
 assert.deepEqual(m3.runs.map(p=>[p.slug,p.n]),v2.runs.map(p=>[p.slug,p.n]));
 assert.equal(wins,m3.runs.filter((p,i)=>Math.abs(p.e)<Math.abs(v3.runs[i].e)).length);
 assert.equal(within2,m3.runs.filter(p=>Math.abs(p.e)<=Math.log(2)).length);
 for(const other of [v2,v3,ladder[1]]){
  assert.ok(m3.wfMed<other.wfMed && m3.wfGeom<other.wfGeom);
 }
 for(const m of [m3,v2]){
  const ordered=m.runs.map(r=>Math.abs(r.e)).sort((a,b)=>a-b);
  assert.equal(m.tail,Math.exp(ordered[Math.floor(.9*ordered.length)]));
 }
 assert.ok(Math.max(...m3.runs.map(r=>Math.abs(r.e)))<Math.max(...v2.runs.map(r=>Math.abs(r.e)))+Math.log(1.05));
 for(const [i,m] of ablation.slice(0,4).entries()){
  const f=E.trainValue(priced,m.kind);
  for(const p of priced){
   const a=L.model.fit.x(p);
   a[i+1]=0;
   assert.deepEqual(f.x(p),a);
  }
 }
});
test('age ordering is strict and changing the evaluation start preserves both error gains',()=>{
 const ignored=new Set(['project','protocol','finance','network','capital','digital','defi']);
 const family=p=>p.stem.length>=3&&!ignored.has(p.stem)?p.stem:p.slug;
 const dated=priced.filter(p=>p.yrs!=null).sort((a,b)=>b.yrs-a.yrs);
 const errors=kind=>dated.slice(15).map(p=>{
  const train=priced.filter(q=>q.yrs!=null&&q.yrs>p.yrs&&family(q)!==family(p));
  const model=E.trainValue(train,kind);
  return Math.log(p.mcap)-model.est(p);
 });
 const current=errors('shrink'),prev=errors('v2'),v3=errors('v3');
 assert.deepEqual(v3.slice(10),L.model.v3.runs.map(r=>r.e));
 assert.deepEqual(current.slice(10),L.model.m3.runs.map(r=>r.e));
 assert.deepEqual(prev.slice(10),L.model.v2.runs.map(r=>r.e));
 for(const start of [15,20,25,30,35,40]){
  const a=current.slice(start-15),b=prev.slice(start-15);
  assert.ok(E.medianMiss(a)<E.medianMiss(b));
  assert.ok(E.missFactor(a)<E.missFactor(b));
  assert.ok(E.medianMiss(a)<E.medianMiss(v3.slice(start-15)));
  assert.ok(E.missFactor(a)<E.missFactor(v3.slice(start-15)));
 }
});
test('1,710 tier scenarios reprice downside at fixed costs, including family splits',()=>{
 for(const p of rows){
  for(const C of E.TIERS)for(const preset of Object.values(E.PRESETS)){
   const a=E.farmTier(p,C,preset);
   const b=E.farmTier({...p,implied:p.p10},C,preset);
   assert.equal(a.lowNet,b.base);
   assert.equal(a.cost,b.cost);
   assert.ok(a.lowNet<a.base);
  }
  assert.equal(B[p.rank-1].net_low_usd,Math.round(p.farm.tier.lowNet*100)/100);
 }
});
test('every ranked category has a specific playbook and an explicit entry condition',()=>{
 for(const p of rows){
  assert.notEqual(p.playbook.cls,'VERIFY',p.category);
  assert.equal(B[p.rank-1].plan_type,p.playbook.cls);
  assert.ok(p.plan.strings[2].includes(p.playbook.act));
  assert.ok(p.plan.strings[3].includes(p.playbook.check));
  const t=p.farm.tier,first=p.plan.strings[0];
  if(p.warning||t.base<.5*t.cost)assert.match(first,/Stop here/);
  else{
   const threshold=Number(first.match(/below ([\d.]+)%/)[1]);
   assert.ok(threshold>=150*t.breakEvenPool-1e-9 && threshold-150*t.breakEvenPool<.010001);
  }
 }
});


test('counterfactual ranking derives directly from the missing-token universe',()=>{
 const raw=S.protocols.filter(p=>p.gecko_id==null&&p.symbol==null&&!(p.mcap_usd>0))
  .sort((a,b)=>b.tvl_usd-a.tvl_usd).slice(0,20);
 const ids=new Set(B.map(p=>p.slug));
 const rejected=raw.filter(p=>!ids.has(p.slug));
 assert.equal(rejected.length,L.naiveTop20Excluded);
 assert.equal(rejected.length,17);
 assert.ok(raw.every(p=>ids.has(p.slug)||L.excludedNoToken.some(q=>q.slug===p.slug&&q.whyNotRanked)));
 assert.ok(L.excludedNoToken.every(p=>!ids.has(p.slug)));
});
test('replay every peer-family omission for all reported valuation ranges',()=>{
 const reserved=new Set(['project','protocol','finance','network','capital','digital','defi']);
 const key=p=>p.stem.length>=3&&!reserved.has(p.stem)?p.stem:p.slug;
 const groups=[...new Set(priced.map(key))];
 assert.equal(groups.length,L.model.stressN);
 const models=groups.map(g=>E.trainValue(priced.filter(p=>key(p)!==g),'shrink'));
 for(const r of rows){
  const all=models.map(f=>E.whatIf({model:{fit:f}},r));
  const bounds=[Math.min(...all),Math.max(...all)];
  assert.deepEqual(r.dropRange,bounds,r.slug);
  assert.deepEqual(B[r.rank-1].drop_range_usd,bounds);
  assert.ok(bounds[0]>0&&bounds[1]>bounds[0]);
 }
 const changed=structuredClone(B);
 changed[0].drop_range_usd[1]++;
 assert.notEqual(E.boardFingerprint(B),E.boardFingerprint(changed));
});
test('chain-frequency features ignore the other records of a held-out fold',()=>{
 const actual=L.model.status;
 const block=actual.oof.filter(r=>r.fold===0);
 const names=new Set(block.slice(1).map(p=>p.slug));
 const pool=L.items.filter(p=>!p.infra);
 const edited=pool.map(p=>names.has(p.slug)?{...p,chains:['Unseen',...p.chains],yrs:20,tvl:1e13,hasTok:!p.hasTok}:p);
 const out=E.statusScore(edited);
 assert.ok(block.length>2);
 assert.equal(out.bySlug[block[0].slug],block[0].p);
 assert.ok(actual.brier<.180263985&&actual.auc>.80128205,'compare with the archived v2.1 on identical folds');
});
test('recorded status remains separate from valuation and allocation',()=>{
 for(const p of rows){
  for(const peer of [0,1,null]){
   const q={...p,peer};
   assert.equal(E.whatIf(L,q),p.implied);
   const result=E.gradeFarm(q);
   assert.equal(result.label,p.farm.label);
   assert.equal(result.bestC,p.farm.bestC);
   assert.equal(result.tier.gross,p.farm.tier.gross);
  }
 }
});

test('status features use raw family TVL without token labels or watchlist membership',()=>{
 const blind=E.classify({...S,watchlist:[],protocols:S.protocols.map(p=>({...p,mcap_usd:null,gecko_id:null,symbol:null}))});
 assert.deepEqual(blind.map(p=>p.related),L.items.map(p=>p.related));
 assert.ok(blind.some(p=>p.related>0));
 const z=L.model.status;
 assert.equal(z.n,439);
 assert.ok(z.brier<.171635288&&z.auc>.81866330);
 assert.ok(z.oof.filter(p=>(p.p>=.5)===Boolean(p.y)).length>325);
});
test('weighted ridge equals independent square-root rescaling of the training sample',()=>{
 const f=L.model.fit,weights=priced.map(p=>{
  const growth=Math.min(100,Math.max(-50,p.change7d))/100;
  const calm=p.change7d==null?f.avgCalm:1/(1+20*Math.abs(growth));
  const n=/lend|staking|deriv|bridge|privacy|collateral/i.test(p.category)
   ?priced.filter(q=>q.category===p.category).length:0;
  return (1+(p.yrs??f.age))**2*(1+calm)**1.5/Math.sqrt(1+n/4);
 });
 const avg=weights.reduce((a,b)=>a+b,0)/weights.length;
 const bounded=weights.map(w=>Math.min(w,2.5*avg));
 assert.ok(bounded.some((w,i)=>w<weights[i]));
 const total=bounded.reduce((a,b)=>a+b,0);
 const ess=total**2/bounded.reduce((a,b)=>a+b*b,0);
 assert.ok(ess>54 && Math.abs(f.ess-ess)<1e-8);
 const scaled=bounded.map(w=>Math.sqrt(w*weights.length/total));
 const X=priced.map((p,i)=>f.x(p).map(x=>x*scaled[i]));
 const y=priced.map((p,i)=>Math.log(p.mcap)*scaled[i]);
 const pen=[0,1,1,1,1,...f.cats.map(()=>12),.5,.375];
 assert.equal(L.model.m3.l,8);
 const ref=E.fitRidge(X,y,8,pen).beta;
 ref.forEach((b,i)=>assert.ok(Math.abs(b-f.beta[i])<1e-9));
});
test('v3.4 reduces both extreme errors vs v3 on identical core and untrimmed cohorts',()=>{
 const wide=L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap);
 for(const peers of [priced,wide]){
  const [a,b]=['v3','shrink'].map(k=>E.evaluate(peers,k,undefined,null,true));
  assert.deepEqual(a.runs.map(p=>[p.slug,p.n]),b.runs.map(p=>[p.slug,p.n]));
  const worst=m=>Math.max(...m.runs.map(p=>Math.abs(p.e)));
  assert.equal(a.runs.length,peers===priced?32:45);
  assert.ok(Math.abs(a.tail-(peers===priced?7.229331:27.439879))<1e-6);
  assert.ok(b.tail<a.tail&&worst(b)<worst(a));
  const worstDecile=m=>E.missFactor(m.runs.map(p=>Math.abs(p.e))
   .sort((x,y)=>y-x).slice(0,Math.ceil(m.runs.length/10)));
  assert.ok(worstDecile(b)<worstDecile(a));
  assert.ok(b.looGeom<a.looGeom);
  assert.ok(b.wfGeom<a.wfGeom&&b.wfMed<a.wfMed);
 }
});

test('chain exposure uses only training networks, with zero for new or empty sets',()=>{
 const f=E.trainValue(priced,'shrink');
 const p={...priced[0],category:'Lending'};
 const fraction=c=>priced.filter(q=>q.chains.includes(c)).length/priced.length;
 const x=chains=>f.x({...p,chains}).at(-2);
 assert.equal(x([]),0);
 assert.equal(x(['Unseen']),0);
 const count=priced.filter(q=>q.category===p.category).length;
 const lift=1+.5/(1+3*Math.sqrt(count));
 assert.equal(x(['Ethereum','Unseen']),fraction('Ethereum')/2*lift/Math.sqrt(2));
 assert.equal(x(['Ethereum','Base']),x(['Base','Ethereum']));
 assert.equal(f.est({...p,slug:'renamed',name:'Changed',mcap:0,symbol:'NEW'}),f.est(p));
 const other=E.trainValue(priced.filter(q=>!q.chains.includes('Base')),'shrink');
 assert.equal(other.x({...p,chains:['Base']}).at(-2),0);
});

test('all service and network features disappear together in the sector ablation',()=>{
 const f=E.trainValue(priced,'noSector');
 for(const p of priced) {
  assert.equal(f.x(p).length,5);
  assert.equal(f.est(p),f.est({...p,chains:['Unseen'],category:'Other'}));
 }
});

test('identical age and missing dates never enter an age-ordered test fit',()=>{
 const dated=priced.filter(p=>p.yrs!=null).sort((a,b)=>b.yrs-a.yrs);
 const first=dated[25];
 const full=[...priced,{...first,slug:'extra',stem:'extra',mcap:9e10,chains:['New']}];
 const predicted=E.evaluate(full,'shrink',undefined,null,true).runs;
 const a=L.model.m3.runs[0],b=predicted.find(p=>p.slug===first.slug);
 assert.deepEqual(a,b);
 const hidden=priced.map(p=>p.yrs==null?{...p,mcap:p.mcap*100,chains:['New']}:p);
 assert.deepEqual(E.evaluate(hidden,'shrink',undefined,null,true).runs,L.model.m3.runs);
});

test('pricing on core peers improves geometric and P90 errors on all dated holdouts',()=>{
 const all=L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap&&p.yrs!=null)
  .sort((a,b)=>b.yrs-a.yrs).slice(25);
 const ignored=new Set(['project','protocol','finance','network','capital','digital','defi']);
 const group=p=>p.stem.length>=3&&!ignored.has(p.stem)?p.stem:p.slug;
 const errors=kind=>all.map(p=>{
  const tr=priced.filter(q=>q.yrs!=null&&q.yrs>p.yrs&&group(q)!==group(p));
  return Math.abs(Math.log(p.mcap)-E.trainValue(tr,kind).est(p));
 });
 const a=errors('v3'),b=errors('shrink');
 assert.equal(b.length,45);
 assert.ok(E.missFactor(b)<E.missFactor(a));
 assert.ok(E.quantile(b,.9)<E.quantile(a,.9));
 assert.ok(E.medianMiss(b)<E.medianMiss(a));
});

test('v3.4 aggregate TVL for the top twenty reconciles to raw records',()=>{
 const raw=S.protocols.filter(p=>p.symbol==null&&p.gecko_id==null&&!(p.mcap_usd>0))
  .sort((a,b)=>b.tvl_usd-a.tvl_usd).slice(0,20);
 const retained=new Set(B.map(p=>p.slug));
 const total=a=>Math.round(a.reduce((s,p)=>s+p.tvl_usd,0));
 const dropped=raw.filter(p=>!retained.has(p.slug));
 assert.equal(total(raw),106270314898);
 assert.equal(total(dropped),99181062348);
 assert.ok(dropped.every(p=>L.items.find(q=>q.slug===p.slug).lane==='INFRA'));
 assert.ok(rows.filter(p=>!p.onWatchlist).every(p=>!p.infra&&!p.hasTok&&!p.warning));
});

test('v3.4 all 1,710 capital and preset combinations have an exact break-even boundary',()=>{
 let cases=0;
 for(const p of rows)for(const a of p.farm.ladder)for(const [key,t] of Object.entries(a.byPreset)){
  const preset=E.PRESETS[key],pot=p.implied*(1-preset.tgeHaircut)*preset.poolPct;
  assert.ok(Math.abs(t.pool-pot)<1e-6);
  assert.ok(Math.abs(pot*a.C/(p.tvl+a.C)-t.gross)<1e-6);
  assert.ok(Number.isInteger(t.limit)&&t.limit>0);
  assert.ok(pot/t.limit>=t.cost&&pot/(t.limit+1)<t.cost);
  const cutoff=t.cutoff;
  // Both preset fractions are exact percentages, cost is in cents.
  // Cross-multiply in 1/10000 dollars so a true tie cannot round below zero.
  const amount=BigInt(p.implied)*BigInt(Math.round(preset.poolPct*100))*BigInt(100-Math.round(preset.tgeHaircut*100));
  const cost=BigInt(Math.round(t.cost*100))*100n;
  assert.ok(Math.abs(t.cost*100-Math.round(t.cost*100))<1e-8);
  assert.ok(Number.isSafeInteger(cutoff)&&Number.isSafeInteger(Number(amount)*a.C));
  assert.equal(BigInt(cutoff)+BigInt(a.C),amount*BigInt(a.C)/cost);
  const surplus=tvl=>amount*BigInt(a.C)-cost*BigInt(tvl+a.C);
  assert.ok(surplus(cutoff)>=0n&&surplus(cutoff+1)<0n);
  assert.equal(BigInt(t.limit),amount/cost);
  if(key==='base'&&a.C===p.farm.bestC){
   const line=B[p.rank-1].farm_steps[4];
   assert.ok(line.includes(E.fmtUsd(cutoff)+' TVL'));
   assert.ok(line.includes(E.fmtNum(t.limit)+' equal shares'));
  }
  cases++;
 }
 assert.equal(cases,1710);
});

test('equal allocation can change net signs without changing rank, grade or the saved plan',()=>{
 const net=p=>p.farm.tier.pool/10000-p.farm.tier.cost;
 const covered=rows.filter(p=>net(p)>=0);
 assert.equal(covered.length,27);
 assert.equal(rows.filter(p=>p.farm.tier.base>=0).length,96);
 assert.ok(covered.every(p=>p.farm.tier.base<0&&p.farm.label==='SKIP'));
 assert.ok(rows.every(p=>p.farm.tier.bear<0&&p.farm.tier.lowNet<0));
 assert.deepEqual(B,E.toBoard(L));
});

test('age-ordered P90 and maximum remain below archived v3.1 on both cohorts',()=>{
 for(const [peers,tail,worst] of [[priced,6.471106,16.58437],[L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap),23.101297,638.87841]]){
  const result=E.evaluate(peers,'shrink',8,null,true);
  assert.ok(result.tail<tail);
  assert.ok(Math.max(...result.runs.map(r=>Math.exp(Math.abs(r.e))))<worst);
 }
});

test('equal rewards use the least costly eligible tier instead of the pro rata choice',()=>{
 const ample=p=>p.farm.flat.limit>=1e4;
 for(const p of rows){
  const {flat,ladder}=p.farm;
  assert.equal(flat.cost,Math.min(...ladder.map(a=>a.base.cost)));
  for(const a of ladder){
   assert.ok(flat.pool/1e4-flat.cost>=a.base.pool/1e4-a.base.cost);
   assert.ok(flat.limit>=a.base.limit);
  }
  const breakEvenFraction=1e3*flat.cost/flat.pool;
  assert.ok(Math.abs(p.implied*(1-E.PRESETS.base.tgeHaircut)*breakEvenFraction/1e4-flat.cost)<1e-8);
  if(p.warning)assert.equal(p.farm.label,'SKIP');
 }
 assert.equal(rows.filter(r=>r.farm.bestC!==r.farm.flat.C).length,140);
 assert.equal(rows.filter(ample).length,30);
 assert.equal(rows.filter(p=>!p.warning&&ample(p)).length,29);
});

test('v3.4 reduces age-ordered P90 and worst errors against v3.2 on both samples',()=>{
 for(const [peers,p90,max] of [[priced,6.464263,15.655728],[L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap),22.814094,617.317065]]){
  const result=E.evaluate(peers,'shrink',8,null,true);
  assert.ok(result.tail<p90);
  assert.ok(Math.max(...result.runs.map(r=>Math.exp(Math.abs(r.e))))<max);
 }
});

test('sector support is training-only and unseen sectors are marked as extrapolations',()=>{
 const fit=E.trainValue(priced,'shrink');
 for(const sector of new Set(priced.map(p=>p.category))){
  const p=priced.find(p=>p.category===sector);
  const held=E.trainValue(priced.filter(r=>r.category!==sector),'shrink');
  assert.equal(held.x(p).at(-1),1);
  assert.ok(fit.x(p).at(-1)<=.25);
  assert.equal(held.est(p),held.est({...p,mcap:1e10}));
 }
 assert.equal(rows.filter(p=>p.support===0).length,47);
 for(const p of rows.filter(p=>!p.others.length))
  assert.equal(p.support,priced.filter(q=>q.category===p.category).length);
});

test('nested family folds independently select between weighted and uniform ridge',()=>{
 const ignored=new Set(['project','protocol','finance','network','capital','digital','defi']);
 const family=p=>p.stem.length>=3&&!ignored.has(p.stem)?p.stem:p.slug;
 const fold=p=>{
  let hash=2166136261;
  for(const c of family(p))hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  return hash%10;
 };
 const errors=[];
 for(let i=0;i<10;i++){
  const train=priced.filter(p=>fold(p)!==i);
  let best=Infinity,fit;
  for(const kind of ['shrink','uniform'])for(const l of [1,3,10,30]){
   const losses=train.map(p=>{
    const inner=train.filter(q=>family(q)!==family(p));
    return Math.abs(Math.log(p.mcap)-E.trainValue(inner,kind,l).est(p));
   });
   const score=losses.reduce((a,b)=>a+b,0);
   if(score<best){best=score;fit=E.trainValue(train,kind,l);}
  }
  assert.equal(E.trainValue(train,'uniform').ess,train.length);
  for(const p of priced.filter(p=>fold(p)===i))errors.push(Math.log(p.mcap)-fit.est(p));
 }
 assert.equal(errors.length,priced.length);
 assert.ok(Math.abs(E.missFactor(errors)-L.model.m3.nested)<1e-10);
});

test('each minimum excludes lower tiers from both allocations and recomputes plan costs',()=>{
 for(const [floor,first,covered] of [[0,2000,29],[2000,2000,29],[2000.01,10000,5],[10000,10000,5],[10000.01,40000,0],[40000,40000,0],[40000.01,null,0]]){
  let n=0;
  for(const p of rows){
   const farm=E.gradeFarm(p,floor);
   for(const tier of farm.ladder)if(tier.C<floor)assert.deepEqual(tier.passes,[]);
   if(!first){
    assert.equal(farm.label,'HOLD');
    assert.equal(farm.tier,undefined);
    assert.equal(farm.flat,undefined);
    continue;
   }
   const eligible=p.farm.ladder.filter(t=>t.C>=floor);
   assert.equal(farm.flat.C,first);
   assert.equal(farm.flat.cost,Math.min(...eligible.map(a=>a.base.cost)));
   assert.equal(farm.passes.length,Math.max(...eligible.map(t=>t.passes.length)));
   assert.ok(farm.tier.C>=floor);
   if(p.warning)assert.equal(farm.label,'SKIP');
   else if(farm.flat.limit>=10000)n++;
   const plan=E.buildFarmSteps({...p,farm});
   assert.ok(plan.strings[1].includes('minimum ≤ '+E.fmtUsd(farm.tier.C)));
   assert.ok(Math.abs(plan.totalCashUsd+farm.tier.timeCost-farm.tier.cost)<1e-8);
  }
  assert.equal(n,covered);
 }
 assert.deepEqual(B,E.toBoard(L));
});

test('v3.4 improves median, geometric error, P90, worst decile and max on both v3.3 cohorts',()=>{
 for(const [peers,reference,hits] of [
  [priced,[1.537283,2.203330,6.197955,9.056751,14.762754],26],
  [L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap),[1.891597,3.927447,22.765380,80.793501,526.520614],33]
 ]){
  const m=E.evaluate(peers,'shrink',8,null,true);
  const a=m.runs.map(r=>Math.abs(r.e)).sort((u,v)=>u-v),n=a.length;
  const mid=Math.exp((a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2);
  const geo=xs=>Math.exp(xs.reduce((s,x)=>s+x,0)/xs.length);
  const measured=[mid,geo(a),Math.exp(a[Math.floor(n*.9)]),geo(a.slice(-Math.ceil(n/10))),Math.exp(a[n-1])];
  for(const [j,x] of measured.entries())assert.ok(x<reference[j],n+' rows, metric '+j);
  assert.equal(m.worst,measured[4]);
  assert.equal(m.runs.filter(r=>Math.abs(r.e)<=r.w).length,hits);
 }
});

test('only unsupported above-mean log TVL receives half the usual size effect',()=>{
 const f=L.model.fit,anchor=Math.exp(f.mu);
 for(const x of [-4,-1,-.1,0,.1,1,4]){
  const a={...priced[0],tvl:anchor*Math.exp(x*f.scale)};
  const b={...a,category:'Unseen sector'};
  assert.ok(Math.abs(f.x(a)[1]-x)<1e-12);
  assert.ok(Math.abs(f.x(b)[1]-(x>0?x/2:x))<1e-12);
  assert.equal(f.x(b).at(-1),1);
  assert.equal(f.x(b).at(-2),0);
  assert.equal(f.est(b),f.est({...b,mcap:1e11,name:'Other name',slug:'other-slug'}));
 }
});

test('the full-slope scenario reconstructs the unadjusted pooled value from every affected row',()=>{
 const f=L.model.fit;
 let adjusted=0;
 for(const p of rows){
  const tvl=p.tvl+p.others.reduce((s,x)=>s+x.tvl,0);
  const effect=f.beta[1]*(Math.log(tvl)-f.mu)/f.scale;
  const limited=!p.support&&effect>0;
  assert.ok(Math.abs(Math.log(p.waterfall.TVL)-(limited?effect/2:effect))<1e-10);
  if(!limited)continue;
  const base=Object.entries(p.waterfall).filter(([k])=>k!=='TVL').reduce((v,[,factor])=>v*factor,1);
  assert.ok(Math.abs(base*Math.exp(effect)/p.fullSize-1)<1e-10);
  assert.ok(p.fullSize>p.implied);
  adjusted++;
 }
 assert.equal(adjusted,27);
});

test('sector support and network breadth use only the held-in peers',()=>{
 const p={...priced[0],category:'Lending',chains:['Ethereum']};
 const used=priced.filter(x=>x.category!==p.category);
 const f=E.trainValue(used,'shrink');
 assert.equal(f.x(p).at(-1),1);
 const freq=used.filter(x=>x.chains.includes('Ethereum')).length/used.length;
 assert.ok(Math.abs(f.x(p).at(-2)-1.5*freq)<1e-12);
 assert.equal(f.x({...p,chains:[]}).at(-2),0);
 assert.equal(f.x({...p,chains:['New network']}).at(-2),0);
 assert.ok(f.x({...p,chains:['Ethereum','New network']}).at(-2)<f.x(p).at(-2));
 const withOne=E.trainValue([...used,p],'shrink');
 assert.equal(withOne.x(p).at(-1),.25);
 assert.equal(E.trainValue(used,'noSector').x(p).length,5);
});


test('an exact TVL tie is retained in a regenerated plan at an alternate deposit',()=>{
 const p=rows.find(x=>x.slug==='decibel');
 assert.ok(p);
 const tier=E.farmTier(p,2000);
 assert.equal(tier.cutoff,12354225);
 const plan=E.buildFarmSteps({...p,farm:{...p.farm,tier}});
 assert.ok(plan.strings[4].includes('$12,354,225 TVL'));
});

test('Screened TVL table traces every row to a physical input and the official floor',()=>{
 const pool=E.screenPool(L.items,S.floor_usd);
 const order=x=>[...x].sort((a,b)=>b.tvl_usd-a.tvl_usd).map(p=>p.slug);
 const raw=S.protocols.filter(p=>p.symbol===null&&p.gecko_id===null&&!(p.mcap_usd>0));
 const large=raw.filter(p=>p.tvl_usd>=S.floor_usd);
 const screened=large.filter(p=>!['CEX','Cross Chain Bridge'].includes(p.category));
 const ranked=new Set(rows.map(p=>p.slug));
 for(const [key,reference] of Object.entries({raw,large,screened,blocked:screened.filter(p=>!ranked.has(p.slug))})){
  assert.deepEqual(pool[key].map(p=>p.slug),order(reference),key);
 }
 assert.deepEqual([raw.length,large.length,screened.length,pool.blocked.length],[342,132,104,47]);
 assert.equal(pool.blocked.reduce((v,r)=>v+r.tvl,0),44439293566);
 assert.deepEqual(screened.filter(p=>ranked.has(p.slug)).map(p=>p.slug).sort(),
  rows.filter(p=>p.tvl>=S.floor_usd).map(p=>p.slug).sort());
 assert.deepEqual(pool.screened.slice(0,5).map(p=>p.category),['Bridge','Liquid Staking','Bridge','Bridge','Bridge']);
 assert.ok(pool.screened.slice(0,5).every(p=>p.whyNotRanked&&!ranked.has(p.slug)));
 assert.equal(pool.screened[5].slug,rows[0].slug);
 assert.ok(S.watchlist.every(id=>pool.screened.some(p=>p.slug===id&&ranked.has(id))));
});
test('Screening recomputes after the TVL floor moves and leaves the input in order',()=>{
 const before=L.items.map(p=>p.slug);
 const x=E.screenPool(L.items,0),y=E.screenPool(L.items,Infinity);
 assert.equal(x.screened.length-x.blocked.length,rows.length);
 assert.equal(y.raw.length,x.raw.length);
 assert.equal(y.screened.length,0);
 assert.deepEqual(before,L.items.map(p=>p.slug));
});
test('Payout comparison tests all tiers separately from the plan assigned by grade',()=>{
 const trials=rows.flatMap(r=>r.farm.ladder.map(a=>({r,t:a.base})));
 assert.equal(trials.length,570);
 for(const {r,t} of trials){
   const reward=r.implied*.1*.7*t.C/(r.tvl+t.C);
   assert.ok(Math.abs(t.bear-(reward*.4-t.cost))<1e-8);
   assert.ok(Math.abs(t.lowNet-(reward*r.p10/r.implied-t.cost))<1e-8);
 }
 const survivors=trials.filter(x=>x.t.bear>=0);
 assert.equal(survivors.length,1);
 const [{r,t}]=survivors;
 assert.deepEqual([t.C,Math.round(t.bear),r.farm.bestC,Math.round(r.farm.tier.bear),r.support],[10000,13,40000,-371,0]);
 assert.ok(!r.warning&&rows.every(r=>r.farm.tier.bear<0));
 assert.equal(trials.filter(x=>x.t.lowNet>=0).length,0);
});

test('screening uses typed evidence, independent of display wording and original order',()=>{
 const canonical=E.screenPool(L.items,S.floor_usd);
 const canonicalIds=list=>list.map(r=>r.slug).sort();
 const reword=L.items.map(r=>({...r,whyNotRanked:r.whyNotRanked?'localized reason':''})).reverse();
 const translated=E.screenPool(reword,S.floor_usd);
 for(const key of Object.keys(canonical))
  assert.deepEqual(canonicalIds(canonical[key]),canonicalIds(translated[key]));
 assert.equal(canonical.large.filter(p=>p.custody).length,28);
 const blocked=new Set(canonical.blocked.map(p=>p.slug));
 assert.ok(B.every(p=>!blocked.has(p.slug)));
 const retained=canonical.screened.filter(p=>!blocked.has(p.slug));
 assert.equal(retained.filter(p=>p.onWatchlist).length,40);
 assert.equal(retained.filter(p=>!p.onWatchlist).length,17);
});

test('each raw evidence field overrides watchlist membership, names and categories',()=>{
 const ranked=new Set(B.map(p=>p.slug)),raw=new Map(S.protocols.map(p=>[p.slug,p]));
 const recorded=L.items.filter(p=>p.lane==='TOKEN');
 assert.equal(recorded.length,416);
 for(const p of recorded){
  const q=raw.get(p.slug);
  assert.equal(p.symbol,q.symbol);
  assert.equal(p.id,q.gecko_id);
  assert.equal(p.whyNotRanked,[q.symbol,q.gecko_id,q.mcap_usd>0?E.fmtCompact(q.mcap_usd):'cap n/a'].filter(Boolean).join(' · '));
  assert.ok(!ranked.has(p.slug));
 }
 const w=raw.get(S.watchlist[0]);
 for(const extra of [{symbol:'EX'},{gecko_id:'sample-id'},{mcap_usd:1}]){
  const [p]=E.classify({...S,protocols:[{...w,...extra}]});
  assert.equal(p.lane,'TOKEN');
  assert.ok(p.whyNotRanked);
 }
});

const untrimmed=L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap);
test('both alternate valuations conserve the pooled family split at all three deposits',()=>{
 const all=E.trainValue(untrimmed,'shrink'),plain=E.trainValue(priced,'noSector');
 let profitable=0,stable=0,wideLoss=0,sectorLoss=0;
 for(const r of rows){
  const raw=B[r.rank-1];
  const scenarios=[raw.wide_usd,raw.no_sector_usd];
  assert.deepEqual(r.refits,scenarios);
  const tvl=[r,...r.others].reduce((s,p)=>s+p.tvl,0);
  for(const [j,f] of [all,plain].entries()){
   const ref=E.whatIf({model:{fit:f}},r);
   assert.equal(ref,scenarios[j]);
   assert.ok(ref>0);
   const parts=[r,...r.others];
   const total=parts.reduce((v,p)=>v+rows.find(x=>x.slug===p.slug).refits[j],0);
   assert.ok(Math.abs(total-ref*tvl/r.tvl)<=parts.length/2+tvl/r.tvl/2);
   for(const {base:t} of r.farm.ladder){
    const repriced=E.farmTier({...r,implied:ref},t.C);
    assert.equal(repriced.cost,t.cost);
    const manual=ref*.10*.70*t.C/(r.tvl+t.C)-(t.tradeCost+t.gasCost+t.carry+t.timeCost);
    assert.ok(Math.abs(manual-repriced.base)<1e-8);
    assert.ok(Math.abs(manual-(t.gross*ref/r.implied-t.cost))<1e-8);
   }
  }
  const t=r.farm.tier;
  if(t.base<=0)continue;
  profitable++;
  const [wide,plainNet]=scenarios.map(v=>v*.07*t.C/(r.tvl+t.C)-t.cost);
  if(wide<0)wideLoss++;
  if(plainNet<0)sectorLoss++;
  if(wide>0&&plainNet>0)stable++;
 }
 assert.deepEqual({profitable,stable,wideLoss,sectorLoss},{profitable:96,stable:32,wideLoss:63,sectorLoss:6});
});

test('broad calibration includes omitted tails, strictly excludes the target and its family',()=>{
 const {runs,band,hits}=L.model.audit;
 const reserved=new Set(['project','protocol','finance','network','capital','digital','defi']);
 const family=p=>p.stem.length>=3&&!reserved.has(p.stem)?p.stem:p.slug;
 const without=(tr,p)=>tr.filter(q=>family(q)!==family(p));
 const residual=(tr,p)=>Math.log(p.mcap)-E.trainValue(without(tr,p),'shrink',8).est(p);
 const width=(train,sample)=>sample.map(p=>Math.abs(residual(train,p))).sort((a,b)=>a-b)[Math.floor(sample.length*.8)];
 const targets=untrimmed.filter(p=>p.yrs!=null).sort((a,b)=>b.yrs-a.yrs).slice(25);
 assert.deepEqual(runs.map(x=>x.slug),targets.map(x=>x.slug));
 for(const [i,p] of targets.entries()){
  const before=without(untrimmed,p).filter(q=>q.yrs!=null&&q.yrs>p.yrs);
  const tr=before.filter(q=>q.mcap>=1e6&&q.mcap/q.tvl>=.02&&q.mcap/q.tvl<=20);
  assert.equal(runs[i].e,residual(tr,p));
  assert.equal(runs[i].w,width(tr,before));
  assert.equal(runs[i].old,width(tr,tr));
 }
 assert.equal(band,width(priced,untrimmed));
 assert.deepEqual([runs.length,hits('old'),hits('w')],[45,31,34]);
 // Interval score on log cap penalizes both excessive width and uncovered errors.
 const score=k=>runs.reduce((sum,r)=>sum+2*r[k]+10*Math.max(0,Math.abs(r.e)-r[k]),0)/runs.length;
 assert.ok(score('w')<score('old'));
 assert.ok(Math.abs(score('w')-7.2895)<.0001);
 const outside=k=>Math.max(...runs.map(r=>Math.abs(r.e)-r[k]));
 assert.ok(outside('w')<outside('old'));
});

test('multiplying the final case cap cannot change its own point estimate or either band',()=>{
 const a=L.model.audit.runs.at(-1);
 const edit=ps=>ps.map(p=>p.slug===a.slug?{...p,mcap:10*p.mcap}:p);
 const b=E.transfer(edit(priced),edit(untrimmed)).runs.at(-1);
 assert.equal(a.slug,b.slug);
 assert.equal(a.old,b.old);
 assert.equal(a.w,b.w);
 assert.ok(Math.abs(b.e-a.e-Math.log(10))<1e-10);
});

test('zero and negative market caps never count as prices or erase token evidence',()=>{
 const bad=S.protocols.filter(p=>p.mcap_usd!=null&&p.mcap_usd<=0);
 assert.equal(bad.length,16);
 for(const q of bad){
  const p=L.items.find(r=>r.slug===q.slug);
  assert.ok(q.symbol||q.gecko_id);
  assert.equal(p.lane,'TOKEN');
  assert.equal(p.mcap,null);
  assert.match(p.whyNotRanked,/cap n\/a$/);
  assert.ok(!untrimmed.includes(p));
 }
});
