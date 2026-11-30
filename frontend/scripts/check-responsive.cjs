/* Run after a production build. Uses a fresh in-memory database, never Supabase. */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const root = path.resolve(__dirname, '../..');
const output = path.join(root, '.tmp');
const origin = 'http://127.0.0.1:5300';
const widths = (process.env.RESPONSIVE_WIDTHS || '320,390,768,1024,1440').split(',').map(Number);
const browserPath = process.env.BROWSER_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((candidate) => fs.existsSync(candidate));
const routes = {
  public: ['/', '/Login', '/registration', '/registration/user', '/registration/company'],
  user: ['home', 'search', 'media/1', 'mylist', 'discussion', 'company', 'company/1', 'music', 'browse/action', 'music/7qiZfU4dY1lWllzX7mPBI3', 'musicsearch', 'merch', 'product/101', 'merch/cart', 'merch/order', 'profile'],
  company: ['home', 'mymedia', 'discussion', 'discussion/9999', 'review', 'mediaform', 'profile', 'media/1', 'company/collaborate', 'company/collaborate/details/1235'],
  admin: ['home', 'report', 'userlist', 'companylist', 'merchandiserlist', 'addrole', 'viewrole', 'profile'],
};
if (process.env.RESPONSIVE_NAV_ONLY) {
  routes.public = [];
  routes.user = ['home']; routes.company = ['home']; routes.admin = ['home'];
}
let browser, fixtureServer, socket;
let fixtureOutput = '';
(async () => {
  if (!browserPath) throw Error('Chrome or Chromium is required. Set BROWSER_PATH to its executable.');
  if (!fs.existsSync(path.join(root, 'frontend/dist/index.html'))) throw Error('Run npm run build first.');
  fs.mkdirSync(output, { recursive: true });
  if (!process.env.RESPONSIVE_EXTERNAL_SERVER) {
    fixtureServer = spawn(process.execPath, [path.join(root, 'backend/test/fixtures/responsive-server.cjs')], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    fixtureServer.stdout.on('data', (chunk) => { fixtureOutput += chunk; });
    fixtureServer.stderr.on('data', (chunk) => { fixtureOutput += chunk; });
  }
  let ready = false;
  for (let i = 0; i < 300; i++) {
    if (fixtureServer?.exitCode != null) throw Error('Fixture failed: ' + fixtureOutput);
    try { ready = (await fetch(origin + '/api/health')).ok; if (ready) break; } catch {}
    await sleep(100);
  }
  if (!ready) throw Error('Fixture server did not start: ' + fixtureOutput);
  browser = spawn(browserPath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=9223', `--user-data-dir=${path.join(output, 'responsive-chrome-profile')}`, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60; i++) {
    try { targets = await (await fetch('http://127.0.0.1:9223/json')).json(); break; } catch { await sleep(250); }
  }
  if (!targets) throw Error('Chrome debugging endpoint did not start.');
  socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map(), exceptions = [], apiFailures = [], reports = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const values = message.params.args.map((argument) => argument.description || argument.value).join(' ');
      exceptions.push(values);
    }
    if (message.method === 'Network.responseReceived') {
      const response = message.params.response;
      if (response.url.includes('/api/') && response.status >= 500) apiFailures.push({ url: response.url, status: response.status });
    }
  };
  function call(method, params = {}) {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (pending.delete(id)) reject(new Error('CDP timed out: ' + method)); }, 15000).unref();
    });
  }
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  const clickText = (text) => evaluate(`(() => { const e = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!e) throw Error('Missing button: ' + ${JSON.stringify(text)}); e.click(); })()`);
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  for (const width of widths) {
    const height = Number(process.env.RESPONSIVE_HEIGHT) || (width === 320 ? 740 : width === 390 ? 844 : width === 768 ? 1024 : width === 1024 ? 768 : 900);
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await call('Emulation.setTouchEmulationEnabled', { enabled: width < 600 });
    await call('Page.navigate', { url: origin + '/Login' }); await sleep(500);
    for (const [role, pages] of Object.entries(routes)) {
      await evaluate(role === 'public' ? 'localStorage.clear()' : `(async () => {
        const r = await fetch('/api/login/${role}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'qa_${role}', password: 'Browser-test-123' }) });
        if (!r.ok) throw Error('Fixture login failed');
        const a = await r.json();
        localStorage.setItem('access_token', a.token); localStorage.setItem('userType', a.userType);
        localStorage.setItem('user_id', a.user_id); localStorage.setItem('username', a.username);
        if ('${role}' === 'user') localStorage.setItem('cartItems', JSON.stringify([{ PRO_ID: 101, NAME: 'A long product name for responsive cart testing', PRICE: 10, QUANTITY: 5, quantity: 1, IMAGE: '/image-placeholder.svg' }]));
      })()`);
      for (const part of pages) {
        const route = role === 'public' ? part : role === 'company' && part === 'media/1' ? '/company/qa_company/media/1' : `/qa_${role}/${part}`;
        const exceptionStart = exceptions.length;
        await call('Page.navigate', { url: origin + route });
        for (let i = 0; i < 50; i++) {
          await sleep(100);
          try { if (await evaluate('Boolean(document.querySelector("#root")?.innerText.trim() && !document.querySelector(".page-status"))')) break; } catch {}
        }
        await sleep(450);
        if (part === 'profile') { await clickText('Edit'); await sleep(100); }
        async function measure(state = 'default') {
          await sleep(100);
          const measurement = await evaluate(`(() => {
            const visible = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
            const bounds = e => { const r = e.getBoundingClientRect(); return { tag: e.tagName, cls: String(e.className), width: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) }; };
            return {
              pageWidth: document.documentElement.scrollWidth,
              pathname: location.pathname,
              navOverlap: innerWidth > 1100 && (() => { const nav = document.querySelector('.mv-primary-nav'); const actions = document.querySelector('.mv-nav-actions'); if (!nav || !actions) return false; return [...nav.querySelectorAll('a.mv-nav-link,button.mv-nav-link')].some(e => e.getBoundingClientRect().right > actions.getBoundingClientRect().left - 4); })(),
              panels: [...document.querySelectorAll('.add-review-floating.show,.reviews2-overlay,.addrole-modal-content,.mv-nav-panel.is-open,.mv-submenu,.notification-bar')].filter(visible).filter(e => !(innerWidth <= 1100 && e.matches('.mv-submenu'))).filter(e => { const r = e.getBoundingClientRect(); const covering = document.elementFromPoint(r.left + r.width / 2, Math.max(0, Math.min(${height} - 1, r.top + r.height / 2))); return r.top < -2 || r.bottom > ${height} + 2 || (covering && !e.contains(covering)); }).map(bounds),
              controls: [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select')].filter(visible).filter(e => { const r = e.getBoundingClientRect(); return r.width < 24 || r.right > ${width} + 2 || r.left < -2; }).map(bounds),
              text: document.querySelector('#root')?.innerText.slice(0, 90),
              outside: [...document.querySelectorAll('#root *')].filter(visible).filter(e => { const r = e.getBoundingClientRect(); return r.right > ${width} + 2 && !e.closest('.slick-slider,.react-multi-carousel-list,.swiper,table'); }).slice(0, 8).map(bounds),
            };
          })()`);
          const report = { route, state, width, height, ...measurement, exceptions: exceptions.slice(exceptionStart) };
          reports.push(report);
          if (failed(report)) console.log(JSON.stringify(report));
          if ((process.env.RESPONSIVE_SCREENSHOTS && (process.env.RESPONSIVE_NAV_ONLY || [320, 1024].includes(width))) || failed(report)) {
            const shot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
            const filename = `${width}-${role}-${part.replace(/\W/g, '-')}-${state.replace(/\W/g, '-')}.png`;
            fs.writeFileSync(path.join(output, filename), Buffer.from(shot.data, 'base64'));
          }
        }
        await measure();
        if (await evaluate('document.body.innerText.includes("This page could not be displayed")')) throw Error('Page crashed: ' + route + '\n' + exceptions.join('\n'));
        if (role === 'user' && part === 'mylist') {
          for (const tab of ['WATCHED', 'FAVORITE', 'FAVORITE ROLES']) { await clickText(tab); await sleep(150); await measure(tab); }
        }
        if (role === 'user' && part === 'discussion') {
          const selected = await evaluate('(() => { const e = document.querySelector(".discussion-card"); e?.click(); return Boolean(e); })()');
          if (!selected) throw Error('Discussion fixture did not render');
          await sleep(200); await measure('selected discussion');
        }
        if (role === 'user' && part === 'merch/order') { await clickText('Review'); await measure('review dialog'); }
        if (role === 'company' && part === 'review') { await clickText('Show Reviews'); await measure('reviews panel'); }
        if (role === 'admin' && part === 'viewrole') {
          await evaluate('document.querySelector(".view-role-add-role-button").click()'); await measure('add role dialog');
        }
        if (role === 'user' && part === 'home') {
          await evaluate('document.querySelector(".notification-button").click()'); await measure('notifications');
          await evaluate('document.querySelector(".notification-button").click(); if(innerWidth <= 1100)document.querySelector(".mv-menu-toggle").click()');
          await sleep(100);
          await evaluate('document.querySelector(".mv-dropdown-trigger").click()'); await measure('browse menu');
          await evaluate('document.querySelectorAll(".mv-dropdown-trigger")[1].click()'); await measure('music menu');
          await evaluate('document.querySelector(".notification-button").click()'); await sleep(100);
          if (await evaluate('Boolean(document.querySelector(".mv-submenu,.mv-nav-panel.is-open"))')) throw Error('Notifications did not dismiss navigation');
          await evaluate('document.querySelector(".notification-button").click(); if(innerWidth <= 1100)document.querySelector(".mv-menu-toggle").click()'); await sleep(100);
          await evaluate('document.querySelector(".mv-dropdown-trigger").click()'); await sleep(100);
          await evaluate('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
          if (await evaluate('Boolean(document.querySelector(".mv-submenu,.mv-nav-panel.is-open"))')) throw Error('Escape did not close navigation');
          if (width <= 1100) {
            await evaluate('document.querySelector(".mv-menu-toggle").click()'); await sleep(100);
            await evaluate('document.querySelector(".mv-primary-nav a[aria-current=page]").click()'); await sleep(100);
            if (await evaluate('Boolean(document.querySelector(".mv-nav-panel.is-open"))')) throw Error('Selecting the current page did not close navigation');
          }
        }
        if (role !== 'public' && role !== 'user' && part === 'home' && width <= 1100) {
          await evaluate('document.querySelector(".mv-menu-toggle").click()'); await measure('workspace navigation');
          if (!await evaluate('document.querySelector(".mv-primary-nav [aria-current=page]")?.textContent === "Overview"')) throw Error('Active navigation state is missing');
          await evaluate('document.body.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
          if (await evaluate('Boolean(document.querySelector(".mv-nav-panel.is-open"))')) throw Error('Outside click did not close navigation');
        }
      }
    }
    console.log('Completed viewport ' + width);
  }
  function failed(report) { return report.pageWidth > report.width + 2 || report.navOverlap || report.controls.length || report.panels.length || report.exceptions.length || report.pathname !== report.route; }
  const failures = reports.filter(failed);
  fs.writeFileSync(path.join(output, 'responsive-report.json'), JSON.stringify({ checks: reports.length, failures, apiFailures, reports }, null, 2));
  console.log(JSON.stringify({ checks: reports.length, failures: failures.length, apiFailures: apiFailures.length }));
  if (failures.length || apiFailures.length) process.exitCode = 1;
})().catch((error) => { console.error(error.stack); process.exitCode = 1; }).finally(() => { socket?.close(); browser?.kill(); fixtureServer?.kill(); });
