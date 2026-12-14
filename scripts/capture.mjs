// Headless Chromium CDP audit and screenshot capture.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJ = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(PROJ, 'out');
const RAW = join(PROJ, 'notes', 'raw-shots');
const browserPath = process.env.ATLAS_BROWSER || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';

mkdirSync(RAW, { recursive: true });

// Record sha256 of dashboard/* at capture time
const dashDir = join(PROJ, 'dashboard');
const hashes = readdirSync(dashDir).filter((f) => !f.startsWith('.')).sort().map((f) => {
  const h = createHash('sha256').update(readFileSync(join(dashDir, f))).digest('hex');
  return `${h}  dashboard/${f}`;
});

const baseUrl = new URL('../out/dashboard/index.html', import.meta.url).href;
for(const f of readdirSync(dashDir).filter(f=>!f.startsWith('.'))){
 if(!readFileSync(join(OUT,'dashboard',f)).equals(readFileSync(join(dashDir,f))))throw Error('Rebuild before capture: '+f);
}
// Launch headless Brave with remote debugging
const dbgPort = 9222 + Math.floor(Math.random() * 500);
const userDir = mkdtempSync(join(tmpdir(),'atlas-'));
const chrome = spawn(browserPath, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${dbgPort}`, `--user-data-dir=${userDir}`, 'about:blank',
], { stdio: 'ignore' });

async function waitForCdp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${dbgPort}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('CDP failed to start');
}

const wsUrl = await waitForCdp();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let mid = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else if (msg.method === 'Network.requestWillBeSent' && /^https?:/i.test(msg.params.request.url)){
    errors.push('Network access from page');
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('EXC: ' + (msg.params.exceptionDetails?.exception?.description || JSON.stringify(msg.params)));
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
    errors.push('LOG: ' + msg.params.entry.text);
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++mid;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('Eval error: ' + JSON.stringify(r.exceptionDetails));
  return r.result?.value;
};

async function setView(w, h) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 150));
}
async function goto(url) {
  await send('Page.navigate', { url });
  for(let i=0;i<60;i++){
    await new Promise(r=>setTimeout(r,150));
    if(await ev("document.readyState==='complete' && !!document.querySelector('.board')")) return;
    if(errors.length)throw Error(errors.join(' '));
  }
  throw Error('Board did not load');
}
async function snapPng(filename, clipH) {
  const res = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: 1440, height: clipH, scale: 1 },
  });
  const buf = Buffer.from(res.data, 'base64');
  writeFileSync(join(RAW, filename), buf);
  return buf.length;
}


const act=async (expr)=>ev(`(()=>{const q=s=>document.querySelector(s),a=s=>[...document.querySelectorAll(s)],hit=s=>q(s).click(),input=(s,v)=>{q(s).value=v;q(s).dispatchEvent(new Event('input',{bubbles:true}))};${expr}})()`);
const inspect=()=>act(`const sheet=q('dialog[open]');
 return {page:document.documentElement.scrollWidth-innerWidth,
 table:q('#results').scrollWidth-q('#results').clientWidth,
 overflow:a((sheet?'dialog ': 'main ')+'.scroll').map(el=>el.scrollWidth-el.clientWidth),
 height:Math.ceil(q('footer').getBoundingClientRect().bottom+5),
 modal:sheet?sheet.scrollHeight-sheet.clientHeight:0,
 rows:a('.board tbody tr').length,checks:q('#checks button').textContent,
 cut:a('td .pn').filter(e=>e.scrollWidth>e.clientWidth+1).length};`);
const jump=async hash=>{
 await ev(`window.scrollTo(0,0);location.hash=${JSON.stringify(hash)}`);
 await new Promise(r=>setTimeout(r,180));
};
const reports=[];
async function capture(name,detail=false){
 await setView(1440,1440);
 const high=detail?await ev("Math.ceil(document.querySelector('dialog').getBoundingClientRect().height+60)"):(await inspect()).height;
 const h=Math.min(1440,Math.max(810,high));
 await setView(1440,h);
 const r=await inspect();
 console.log(name,h,JSON.stringify(r));reports.push([name,r,high]);
 await snapPng(name+'.png',h);
}
try{
 for(const domain of ['Page','Runtime','Log','Network'])await send(domain+'.enable');
 await setView(1440,1200);
 await goto(baseUrl);
 await capture('1-board');
 for(const w of [1280,1081,1024,976,768,701,620,360,390]){
  await setView(w,900);const r=await inspect();console.log('width',w,r);
  assert.equal(r.page,0);if(w===1280)assert.equal(r.table,0);
  assert.equal(r.table,0,'Compact ranking should fit the viewport');
  const mini=await act(`
    if(innerWidth<=700)hit('#more');
    const box=q('#overview .scroll'), rows=a('#overview tbody tr');
    const ok=box.scrollWidth<=box.clientWidth+1&&rows.length===6&&rows.every(el=>el.scrollWidth<=el.clientWidth+1);
    if(innerWidth<=700)hit('#more');
    return ok;
  `);
  assert.ok(mini,'Screening evidence must fit at '+w);
  if(w<700){
   const evidence=await act(`const visible=()=>!!q('.measures').offsetWidth;
    const closed=!visible();hit('#more');const opened=visible();hit('#more');
    return closed&&opened&&!visible()&&q('#more').ariaExpanded==='false';`);
   assert.ok(evidence);
  }
  if(w===390){
   for(const name of ['mobile','evidence']){
    if(name==='evidence')await act("hit('#more')");
    const {data}=await send('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(RAW,name+'.png'),Buffer.from(data,'base64'));
   }
   await act("hit('#more')");
  }
 }
 await setView(1440,1200);
 const split=await act(`const net=()=>q('.board tr[data-act] td:last-child').textContent;
 const initial=net();hit('[data-act=split]');
 const change=net()!==initial&&q('th [data-v=net]').textContent==='Equal / 10k';
 hit('th [data-v=net]');
 const sorted=q('th[aria-sort=descending] [data-v=net]')!=null;
 hit('[data-act=reset]');
 return change&&sorted&&net()===initial;`);
 assert.ok(split);
 const stressLink=await act(`
  const shot=q('[data-act=case]'),name=shot.textContent;
  shot.click();
  const match=q('#compare tbody .pn').textContent===name&&q('#compare .on').dataset.v==='10000'&&q('#compare tbody tr').cells[4].textContent==='+$13';
  hit('[data-act=clear]');
  return match&&!q('#overview').hidden;
 `);
 assert.ok(stressLink);
 const proof=await act(`
  const summary=a('#overview tbody tr'), read=e=>[...e.cells].map(c=>c.textContent);
  const small=summary.map(read), retained=summary.find(e=>e.classList.contains('marked'));
  retained.querySelector('button').click();
  const opens=q('dialog[open] #title').textContent.includes(retained.cells[1].textContent);
  q('dialog').close();
  hit('[data-act=audit]');
  const full=a('dialog[open] tbody tr').map(read);
  const raw=SNAPSHOT.protocols.filter(p=>!p.gecko_id&&!p.symbol&&!p.mcap_usd&&p.tvl_usd>=SNAPSHOT.floor_usd&&p.category!=='CEX'&&p.category!=='Cross Chain Bridge').sort((x,y)=>y.tvl_usd-x.tvl_usd);
  const live=AtlasEngine.buildLedger(SNAPSHOT);
  const exact=full.length===raw.length&&full.every(([index,name,tvl,cat,decision,rank],i)=>{
   const p=raw[i],r=live.ranked.find(x=>x.slug===p.slug);
   return +index===i+1&&name===p.name&&cat===p.category&&tvl===AtlasEngine.fmtCompact(p.tvl_usd)&&decision.length>0&&rank===(r?'#'+r.rank:'Excluded');
  });
  const mirrors=small.every(([index,name,tvl,category,rank])=>{
   const ref=full[index-1];
   return ref[1]===name&&ref[2]===tvl&&ref[3]===category&&ref[5]===rank;
  });
  q('dialog').close();
  return {opens,mirrors,exact,excluded:full.filter(r=>r[5]==='Excluded').length,indices:small.map(r=>+r[0]),outcome:small.map(r=>r[4])};
 `);
 console.log('cover trace',proof);
 assert.deepEqual(proof,{opens:true,mirrors:true,exact:true,excluded:47,indices:[1,2,3,4,5,6],outcome:[...Array(5).fill('Excluded'),'#1']});
 const audit=await act(`
  hit('[data-act=screen]');
  const top=a('dialog[open] tbody tr'),kept=top.filter(e=>e.classList.contains('marked'));
  const names=top.map(e=>e.cells[1].textContent);
  const naive=SNAPSHOT.protocols.filter(p=>!p.gecko_id&&!p.symbol&&!p.mcap_usd)
   .sort((a,b)=>b.tvl_usd-a.tvl_usd).slice(0,20).map(p=>p.name);
  const same=JSON.stringify(names)===JSON.stringify(naive);
  const excluded=top.filter(e=>e.cells[5].textContent==='Excluded').length;
  kept[0].querySelector('button').click();
  const detail=q('dialog[open] #title').textContent.includes(kept[0].cells[1].textContent);
  q('dialog').close();
  const wide=()=>q('.board tbody td:last-child').textContent.includes('/h net');
  const compact=!wide()&&q('th [data-v=peer]').getBoundingClientRect().width>0;
  hit('[data-act=wide]');
  const expanded=wide()&&q('#results').scrollWidth<=q('#results').clientWidth;
  hit('th [data-v=peer]');hit('[data-act=wide]');
  const restored=!wide()&&!!q('th[aria-sort=ascending] [data-v=rank]');
  return {same,excluded,detail,compact,expanded,restored};
 `);
 console.log('screen',audit);
 assert.deepEqual(audit,{same:true,excluded:17,detail:true,compact:true,expanded:true,restored:true});
 await jump('grade=LEAN&s=be');
 const best=await act("return q('.board tbody .pn').dataset.v");
 await jump('p='+best);
 console.log('Lowest LEAN break-even',best);
 await capture('2-detail',true);
 await setView(1280,1050);
 const detail1280=await inspect(); console.log('detail 1280',detail1280);
 await act("q('dialog').close()");
 await new Promise(r=>setTimeout(r,100));
 await jump('grade=LEAN&s=be');
 // Select three results from the current ranking, in displayed order.
 for(let i=0;i<3;i++)await act("hit('.board tbody tr:nth-child("+(i+1)+") [data-act=pick]')");
 const selection=await act("return a('.board input:checked').map(i=>i.dataset.v)");
 assert.equal(new Set(selection).size,3);
 assert.equal(selection[0],best);
 console.log('Comparison slugs',selection);
 await capture('3-filtered');
 const checks=await act(`
 const rows=a('#compare tbody tr');
 const market=AtlasEngine.buildLedger(SNAPSHOT);
 const tiers=rows.slice(3);
 const stress=tiers.length===3&&tiers.every((tr,i)=>{
  const id=a('.board input:checked')[i].dataset.v;
  const r=market.ranked.find(p=>p.slug===id);
  const t=r.farm.tier;
  const repriced=r.refits.every((v,j)=>{
    const cost=t.tradeCost+t.gasCost+t.carry+t.timeCost;
    const net=v*.07*t.C/(r.tvl+t.C)-cost;
    return tr.cells[8+j].textContent.replace('+','')===AtlasEngine.fmtUsd(net);
  });
  return repriced&&tr.cells[0].textContent===r.name&&r.farm.ladder.every((t,j)=>tr.cells[j+2].textContent.replace('+','')===AtlasEngine.fmtUsd(t.base.bear));
 });
 const chosen=rows.length===6&&stress&&a('.board input:checked').length===3&&a('.board .grade').every(e=>e.textContent==='LEAN');
 const first=q('#compare tbody').innerText,stable=a('#compare table')[1].innerText;
 hit('[data-act="amount"][data-v="2000"]');
 const changed=q('#compare tbody').innerText!==first&&a('#compare table')[1].innerText===stable;
 hit('[data-act="reset"]');
 hit('th [data-v="be"]');
 const sorted=!!q('th[aria-sort=ascending] [data-v=be]');
 hit('[data-act=excluded]');
 const omitted=a('dialog[open] tbody tr'),n=omitted.length;
 const refs=SNAPSHOT.protocols.filter(p=>p.gecko_id||p.symbol||p.mcap_usd);
 const ids=refs.every(p=>omitted.some(tr=>tr.cells[0].textContent===p.name&&tr.cells[3].textContent==='TOKEN'&&
  [p.symbol,p.gecko_id,p.mcap_usd>0?AtlasEngine.fmtCompact(p.mcap_usd):'cap n/a'].filter(Boolean).join(' · ')===tr.cells[4].textContent));
 const find=value=>{input('#find',value);return omitted.filter(row=>!row.hidden)};
 const id=refs.find(p=>p.gecko_id).gecko_id;
 const matches=find(id.toUpperCase());
 const searchEx=ids&&matches.length>0&&matches.every(row=>row.textContent.toLowerCase().includes(id.toLowerCase()))&&
  find(' ATLAS_MISSING_999 ').length===0&&find('').length===n;
 q('dialog').close();
 hit('[data-act=method]');const method=a('dialog[open] .audit span').length;q('dialog').close();
 hit('[data-act=plot]');const plot=a('dialog[open] circle').length;q('dialog').close();
 hit('[data-act=reset]');
 input('[data-set=cat]','Lending');const filter=a('.board tbody tr').every(r=>r.innerText.includes('Lending'));
 hit('[data-act=reset]');hit('.board input');const pick=a('#compare tbody tr').length===2;
 hit('[data-act=reset]');q('[data-set=q]').focus();
 return {chosen,changed,sorted,n,method,plot,filter,pick,searchEx};`);
 console.log('interaction',checks);
 const noResults=await act(`
   input('[data-set=q]','No record with this name 113589');
   const shown=q('#results tbody').innerText.includes('No matches');
   const clear=!q('#results tbody .pn')&&a('#overview tbody tr').length===6;
   hit('[data-act=reset]');q('[data-set=q]').focus();
   return shown&&clear&&a('.board tbody .pn').length===7;
 `);
 assert.ok(noResults,'An empty search must clear the ranking and preserve the snapshot evidence');
 await send('Input.insertText',{text:'Theo Network '});
 await send('Input.insertText',{text:'thUSD'});
 const search=await act(`const ok=document.activeElement===q('[data-set=q]')&&a('table.board .pn').length===1;q('table.board .pn').focus();return ok;`);
 assert.ok(search,'Keyboard search should isolate one full name and retain focus');
 console.log('Keyboard target',await ev('document.activeElement.outerHTML'));
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 assert.ok(await ev('document.querySelector("dialog").open'),'Enter opens the focused protocol');
 const sim=await act(`const open=!!q('dialog[open]'),v=()=>q('#wi-res').dataset.exact;
 const price=v(),net=q('#sim').innerText;
 input('#wi-fee',-1);const limit=q('#sim').innerText.includes('Enter a fee');
 input('#wi-fee',25);const gas=v()===price&&q('#sim').innerText!==net;
 hit('[data-act=restore]');
 input('#wi-n',30000);
 const allocation=q('#sim').innerText!==net&&v()===price;
 input('#wi-n',0);
 const invalid=q('#sim').innerText.includes('whole count');
 hit('[data-act=restore]');
 input('#wi-c',32000);const constant=v()===price&&q('#sim').innerText!==net;
 input('#wi-tvl',1.8);const changed=v()!==price;hit('[data-act=restore]');
 const reset=price===v()&&net===q('#sim').innerText;
 const apply=n=>{input('#floor',n);hit('[data-act=minimum]')};
 apply(2000.01);
 const min=q('.right table').innerText.includes('Below min')&&v()===price;
 input('#wi-c',2000);
 const below=q('#sim').innerText==='Below applied minimum';
 apply(40000);
 const edge=q('#wi-c').value==='40000'&&v()===price;
 apply(40000.01);
 const hold=!q('#sim')&&!q('.plan')&&q('.right').textContent.includes('No eligible tier');
 apply('');
 const restore=v()===price&&net===q('#sim').innerText;
 return {open,constant,changed,reset,allocation,invalid,limit,gas,min,below,edge,hold,restore};`);
 console.log('keyboard',search,'simulation',sim,'errors',errors);
 assert.deepEqual(errors,[]);
 assert.deepEqual(checks,{chosen:true,changed:true,sorted:true,n:568,method:11,plot:190,filter:true,pick:true,searchEx:true});
 assert.ok(search&&Object.values(sim).every(Boolean));
 for(const [name,r,h] of reports){
  assert.ok(h<=1440&&r.page===0&&r.table===0&&r.overflow.every(n=>!n)&&!r.modal&&!r.cut&&r.checks.startsWith('11/11'),name);
 }
 assert.ok(detail1280.overflow.every(n=>!n));
 writeFileSync(join(PROJ,'notes','capture-sha256.txt'),hashes.join('\n')+'\n');
} finally{
 ws.close();chrome.kill('SIGKILL');
 await new Promise(r=>setTimeout(r,100));
 rmSync(userDir,{recursive:true,force:true,maxRetries:3});
}
