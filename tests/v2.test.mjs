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
  const result=E.evaluate(changed,'shrink',10,null,true);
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
    const prediction=L.model.fit.est({tvl,category:all[0].category,yrs:ages.length?Math.max(...ages):null,change7d});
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
test('v2.3 keeps sector flags independent of age, growth direction and move size',()=>{
 const f=L.model.fit;
 for(const p of priced){
  const input=(change7d,yrs=1)=>f.x({...p,change7d,yrs});
  const a=input(5),b=input(-5),c=input(null,null);
  assert.equal(a.length,7+f.cats.length);
  const n=priced.filter(q=>q.category===p.category).length;
  assert.equal(a.at(-2),+/lend|staking|deriv|bridge|privacy|collateral/i.test(p.category));
  assert.equal(a.at(-1),.5/(1+n));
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
 const {ablation,m3,v2,wins,within2,ladder}=L.model;
 assert.deepEqual(m3.runs.map(p=>[p.slug,p.n]),v2.runs.map(p=>[p.slug,p.n]));
 assert.equal(wins,m3.runs.filter((p,i)=>Math.abs(p.e)<Math.abs(v2.runs[i].e)).length);
 assert.equal(within2,m3.runs.filter(p=>Math.abs(p.e)<=Math.log(2)).length);
 for(const other of [v2,ladder[1]]){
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
 const current=errors('shrink'),prev=errors('v2');
 assert.deepEqual(current.slice(10),L.model.m3.runs.map(r=>r.e));
 assert.deepEqual(prev.slice(10),L.model.v2.runs.map(r=>r.e));
 for(const start of [15,20,25,30,35,40]){
  const a=current.slice(start-15),b=prev.slice(start-15);
  assert.ok(E.medianMiss(a)<E.medianMiss(b));
  assert.ok(E.missFactor(a)<E.missFactor(b));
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
  return Math.sqrt(1+(p.yrs??f.age))*(1+calm);
 });
 const avg=weights.reduce((a,b)=>a+b,0)/weights.length;
 const scaled=weights.map(w=>Math.sqrt(w/avg));
 const X=priced.map((p,i)=>f.x(p).map(x=>x*scaled[i]));
 const y=priced.map((p,i)=>Math.log(p.mcap)*scaled[i]);
 const pen=[0,1,12,12,1,...f.cats.map(()=>12),1,1];
 const ref=E.fitRidge(X,y,10,pen).beta;
 ref.forEach((b,i)=>assert.ok(Math.abs(b-f.beta[i])<1e-9));
});
test('v2.3 reduces both extreme errors on identical core and untrimmed cohorts',()=>{
 const wide=L.items.filter(p=>p.hasTok&&!p.infra&&p.mcap);
 for(const peers of [priced,wide]){
  const [a,b]=['v22','shrink'].map(k=>E.evaluate(peers,k,10,null,true));
  assert.deepEqual(a.runs.map(p=>[p.slug,p.n]),b.runs.map(p=>[p.slug,p.n]));
  const worst=m=>Math.max(...m.runs.map(p=>Math.abs(p.e)));
  assert.ok(b.tail<a.tail&&worst(b)<worst(a));
  assert.ok(b.wfGeom<a.wfGeom&&b.wfMed<a.wfMed);
 }
});
