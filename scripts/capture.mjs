// Headless Chromium CDP audit and screenshot capture.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJ = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(PROJ, 'out');
const RAW = join(PROJ, 'notes', 'raw-shots');
const browserPath = process.env.ATLAS_BROWSER || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json' };

mkdirSync(RAW, { recursive: true });

// Record sha256 of dashboard/* at capture time
const dashDir = join(PROJ, 'dashboard');
const hashes = readdirSync(dashDir).filter((f) => !f.startsWith('.')).sort().map((f) => {
  const h = createHash('sha256').update(readFileSync(join(dashDir, f))).digest('hex');
  return `${h}  dashboard/${f}`;
});

// Start local static server on ephemeral port
const srv = http.createServer((req, res) => {
  const clean = (req.url || '/').split('?')[0].split('#')[0];
  if (clean === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = join(OUT, clean === '/' ? 'dashboard/index.html' : clean.replace(/^\/+/, ''));
  try {
    const data = readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const baseUrl = `http://127.0.0.1:${port}/dashboard/index.html`;

// Launch headless Brave with remote debugging
const dbgPort = 9222 + Math.floor(Math.random() * 500);
const userDir = `/tmp/atlas-brave-${process.pid}`;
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
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('EXC: ' + (msg.params.exceptionDetails?.text || JSON.stringify(msg.params)));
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
  await new Promise((r) => setTimeout(r, 600));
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

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  // 1) Load default Cover & inspect layout + fonts + overflow
  await setView(1440, 1440);
  await goto(baseUrl);
  const coverAudit = await ev(`(() => {
    const doc = document.documentElement;
    const foot = document.getElementById('foot').getBoundingClientRect();
    const kpiSub = parseFloat(getComputedStyle(document.querySelector('.kpi .sub')).fontSize);
    const gbFont = parseFloat(getComputedStyle(document.querySelector('.gb')).fontSize);
    const tblFont = parseFloat(getComputedStyle(document.querySelector('table.g')).fontSize);
    const chksText = document.querySelector('.chks').innerText;
    const labels = [...document.querySelectorAll('#atlas text.lb')].map((t) => {
      const b = t.getBoundingClientRect();
      return { text: t.textContent, x1: b.left, y1: b.top, x2: b.right, y2: b.bottom };
    });
    let domCollisions = 0;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i], b = labels[j];
      if (!(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2)) domCollisions++;
    }
    const truncated = [...document.querySelectorAll('table.g tbody .pn')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent);
    const anchors = ['NEVER RANKED','152','BREAK-EVEN FARMING','T-bill carry','P10','Huber','LOO','WF k=1','OOT 80%','placebos','record no token','10/10 self-checks'];
    const txt = document.body.innerText;
    const missingAnchors = anchors.filter((a) => !txt.includes(a));
    return {
      overflowX1440: doc.scrollWidth - doc.clientWidth,
      contentHeight: Math.ceil(foot.bottom + 12),
      kpiSub, gbFont, tblFont,
      labelCount: labels.length, domCollisions, truncated,
      chksText, missingAnchors,
      rowCount: document.querySelectorAll('table.g tbody tr').length,
    };
  })()`);
  console.log('COVER AUDIT:', JSON.stringify(coverAudit, null, 2));

  // Capture 1-board.png at exact flush height (capped <= 1440)
  const h1 = Math.min(1440, Math.max(800, coverAudit.contentHeight));
  await setView(1440, h1);
  const b1 = await snapPng('1-board.png', h1);
  console.log(`Captured 1-board.png: 1440x${h1} (${b1} B raw)`);

  // Check 1280px responsiveness (0px horizontal overflow)
  await setView(1280, 900);
  const ov1280 = await ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
  console.log('1280px overflowX:', ov1280);

  // 2) Test interactive flows (sort, not-ranked dialog, assumptions dialog, detail + what-if sliders)
  await setView(1440, 1080);
  await goto(baseUrl);
  const intAudit = await ev(`(() => {
    // Test sort header click
    document.querySelector('th button[data-key="be"]').click();
    const sortAttr = document.querySelector('th[aria-sort]')?.getAttribute('aria-sort');
    const firstSorted = document.querySelector('table.g tbody tr .pn')?.textContent;
    // Test Not Ranked dialog
    document.querySelector('[data-act="open-nr"]').click();
    const nrOpen = document.getElementById('notranked-dlg').open;
    const nrRows = document.querySelectorAll('#notranked-dlg tbody tr').length;
    document.getElementById('notranked-dlg').close();
    // Test Assumptions dialog
    document.querySelector('[data-act="open-as"]').click();
    const asOpen = document.getElementById('assump-dlg').open;
    document.getElementById('assump-dlg').close();
    // Reset
    document.querySelector('[data-act="reset"]').click();
    // Open Drakewell detail dialog via table/atlas click dispatch
    const el = document.querySelector('[data-act="open-detail"][data-slug="drakewell"]');
    if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return { sortAttr, firstSorted, nrOpen, nrRows, asOpen, drakeOpen: document.getElementById('detail-dlg').open };
  })()`);
  console.log('INTERACTION AUDIT:', JSON.stringify(intAudit));

  // Exercise native keyboard activation and consecutive input events.
  await ev(`document.getElementById('detail-dlg').close(); document.querySelector('[data-set="q"]').focus()`);
  await send('Input.insertText', { text: 'Dra' });
  await send('Input.insertText', { text: 'kewell' });
  const keyboardSearch = await ev(`(() => {
    const input = document.querySelector('[data-set="q"]');
    const names = [...document.querySelectorAll('table.g .pn')];
    const pass = document.activeElement === input && input.value === 'Drakewell' &&
      names.length === 1 && names[0].textContent === 'Drakewell';
    names[0]?.focus();
    return pass;
  })()`);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', text: ' ', windowsVirtualKeyCode: 32 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  const keyboardDetail = await ev(`document.getElementById('detail-dlg').open`);
  console.log('KEYBOARD AUDIT:', { keyboardSearch, keyboardDetail });


  // 3) Capture 2-detail.png on Drakewell (#60, LEAN, Arbitrum cheapest of 3 chains, +$309 Base)
  await setView(1440, 1080);
  await goto(baseUrl + '#p=drakewell');
  const detailAudit = await ev(`(() => {
    const dlg = document.getElementById('detail-dlg');
    const db = dlg.querySelector('.db');
    const before = document.getElementById('wi-res').textContent;
    const tvlSl = document.getElementById('wi-tvl');
    tvlSl.value = '1.8'; tvlSl.dispatchEvent(new Event('input', { bubbles: true }));
    const after = document.getElementById('wi-res').textContent;
    const rect = dlg.getBoundingClientRect();
    return {
      open: dlg.open,
      dialogW: Math.round(rect.width), dialogH: Math.round(rect.height),
      scrollOverflowY: db.scrollHeight - db.clientHeight,
      whatIfChanged: before !== after, before, after,
    };
  })()`);
  console.log('DETAIL AUDIT:', JSON.stringify(detailAudit));
  const h2 = Math.min(1100, Math.max(840, detailAudit.dialogH + 64));
  await setView(1440, h2);
  // Reload cleanly on #p=drakewell so What-If shows untouched exact ledger state ($17.5M / $309 / 5.7%)
  await goto('about:blank');
  await goto(baseUrl + '#p=drakewell');
  const detailScroll2 = await ev(`(() => { const db = document.querySelector('#detail-dlg .db'); return db.scrollHeight - db.clientHeight; })()`);
  console.log('DETAIL scrollOverflowY at capture height:', detailScroll2);
  const b2 = await snapPng('2-detail.png', h2);
  console.log(`Captured 2-detail.png: 1440x${h2} (${b2} B raw)`);

  // 4) Capture 3-filtered.png (LEAN+ sorted by Best BE% + 3-protocol Compare tray)
  await setView(1440, 1400);
  await goto(baseUrl + '#f=grade:PASS&s=be&d=ascending&c=manifest-trade,drakewell,syncswap');
  const filtAudit = await ev(`(() => {
    const foot = document.getElementById('foot').getBoundingClientRect();
    const cmpCards = document.querySelectorAll('#compare-tray .cc').length;
    const dimCircles = document.querySelectorAll('#atlas circle.bb.dm').length;
    const litCircles = document.querySelectorAll('#atlas circle.bb:not(.dm)').length;
    const rows = document.querySelectorAll('table.g tbody tr').length;
    return { contentHeight: Math.ceil(foot.bottom + 12), cmpCards, dimCircles, litCircles, rows };
  })()`);
  console.log('FILTERED AUDIT:', JSON.stringify(filtAudit));
  // Hide top ledger card? No! Keep real page; check if filtered height <= 1440!
  const h3 = Math.min(1440, Math.max(820, filtAudit.contentHeight));
  await setView(1440, h3);
  const b3 = await snapPng('3-filtered.png', h3);
  console.log(`Captured 3-filtered.png: 1440x${h3} (${b3} B raw)`);

  console.log('CONSOLE/PAGE ERRORS:', errors.length, errors);
  const auditPassed = errors.length === 0 &&
    coverAudit.overflowX1440 === 0 && ov1280 === 0 &&
    coverAudit.domCollisions === 0 && coverAudit.truncated.length === 0 &&
    coverAudit.missingAnchors.length === 0 && coverAudit.contentHeight <= h1 &&
    intAudit.sortAttr === 'ascending' && intAudit.nrOpen && intAudit.asOpen && intAudit.drakeOpen &&
    keyboardSearch && keyboardDetail &&
    detailAudit.open && detailAudit.whatIfChanged && detailScroll2 === 0 &&
    filtAudit.cmpCards === 3 && filtAudit.litCircles > 0 && filtAudit.contentHeight <= h3;
  if (!auditPassed) throw new Error('Dashboard capture checks failed. See audit output above.');
  writeFileSync(join(PROJ, 'notes', 'capture-sha256.txt'), hashes.join('\n') + '\n');
} finally {
  ws.close();
  chrome.kill('SIGKILL');
  srv.close();
}
