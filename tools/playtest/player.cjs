// One simulated player: a browser with its own save, driven one command at a time (see README.md).
// The game clock only runs while a command runs, so a slow player isn't punished for thinking.
//   node tools/playtest/player.cjs <mission id> <port> [computer|phone]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [name, port, size = 'computer'] = process.argv.slice(2);
const MISSIONS = require('./missions.json').missions;
const mission = MISSIONS.find((m) => m.id === name);
if (!mission || !port) { console.log('usage: node tools/playtest/player.cjs <' + MISSIONS.map((m) => m.id).join('|') + '> <port> [computer|phone]'); process.exit(1); }
const DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'player-' + name + '-'));
const URL = 'http://localhost:5173/' + (mission.start ? '?test' : '');
const VP = size === 'phone' ? { width: 844, height: 390 } : { width: 960, height: 540 };
let page, ctx, n = 0, errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open() {
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('GAME ERROR: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('CONSOLE ERROR: ' + m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => window.game?.scene.isActive('Title'), null, { timeout: 30000 });
  await sleep(500);
}

// Puts the player at the mission's starting point. Run once: 'reload' after that is a normal close and reopen.
async function setUp() {
  await page.evaluate(async (m) => {
    const g = window.game, Save = await import('/src/game/save.ts');
    let s, scene = 'Map', at;
    if (m.start) {
      const T = await import('/src/game/testStarts.ts');
      s = T.buildStart(m.start); at = T.STARTS.find((t) => t.id === m.start).at;
      if (s.island?.here) scene = 'Island';
    } else {
      // A first game where the starter kit has been looked after until it's ready to pick
      const G = await import('/src/game/growLogic.ts');
      s = G.newGame(); s.selected = 0; G.startKit(s, 'pearl_oyster');
      while (s.grows[0] && s.grows[0].stage !== 'ready' && s.day < 15) {
        for (let h = 7; h <= 18 && s.grows[0].stage !== 'ready'; h++) {
          G.advanceClock(s, h * 60 - s.minutes);
          for (let n = 0; n < 8 && s.grows[0].humidity < 80; n++) G.mist(s);
          for (let n = 0; n < 8 && s.grows[0].freshAir < 75; n++) G.fan(s);
        }
        if (s.grows[0].stage !== 'ready') { G.sleep(s); if (s.grows[0]) { s.grows[0].contamination = null; if (s.grows[0].stage === 'lost') s.grows[0].stage = 'fruiting'; } }
      }
      if (s.grows[0]) s.grows[0].contamination = null;
      scene = 'Grow';
    }
    Save.setActiveSlot(1); Save.saveGame(s);
    g.scene.getScenes(true).forEach((x) => g.scene.stop(x.scene.key));
    await new Promise((r) => setTimeout(r, 100));
    g.scene.start(scene, { state: s, at });
  }, mission);
  await sleep(1000);
}

function describe() {
  const g = window.game, items = [];
  for (const scene of g.scene.getScenes(true)) {
    const cam = scene.cameras.main;
    const walk = (list, ox, oy, scr) => {
      for (const o of [...list].sort((a, b) => (a.depth || 0) - (b.depth || 0))) {
        if (!o.visible || o.alpha < 0.05) continue;
        const cover = (o.type === 'Rectangle' && o.width >= 960 && o.height >= 540 && o.fillAlpha > 0.4)
          || (o.type === 'Image' && o.displayWidth >= 900 && o.displayHeight >= 500)
          || (o.type === 'NineSlice' && o.width * o.scaleX >= 900 && o.height * o.scaleY >= 500);
        if (cover) items.length = 0;
        const sf = o.scrollFactorX === 0 ? 0 : scr;
        const x = ox + o.x - cam.scrollX * sf, y = oy + o.y - cam.scrollY * sf;
        const on = (cx, cy) => cx > -5 && cy > -5 && cx < 965 && cy < 545;
        if (o.list && o.bg && o.label) {
          if (on(x + o.bw / 2, y + o.bh / 2)) items.push(`[button${o.enabledState ? '' : ' GREYED'}] "${o.label.text || '(picture)'}" (${Math.round(x + o.bw / 2)},${Math.round(y + o.bh / 2)})`);
        } else if (o.type === 'Container') walk(o.list, ox + o.x, oy + o.y, o.scrollFactorX === 0 ? 0 : scr);
        else if (o.type === 'Text' && o.text.trim()) {
          const cx = x - o.displayOriginX + o.width / 2, cy = y - o.displayOriginY + o.height / 2;
          if (on(cx, cy)) items.push(`"${o.text.replace(/\n/g, ' / ')}" (${Math.round(cx)},${Math.round(cy)})`);
        }
      }
    };
    walk(scene.children.list, 0, 0, 1);
  }
  return { scenes: g.scene.getScenes(true).map((s) => s.scene.key).join('+'), items };
}

const box = () => page.evaluate(() => { const r = window.game.canvas.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const at = (b, x, y) => [b.x + (x * b.w) / 960, b.y + (y * b.h) / 540];
const wake = () => page.evaluate(() => window.game.loop.wake());
const nap = () => page.evaluate(() => window.game.loop.sleep());

async function run(cmd, a) {
  if (cmd === 'reload') { await page.close(); await open(); await nap(); }
  await wake(); await sleep(150);
  const b = await box();
  if (cmd === 'tap' || cmd === 'doubletap') {
    const [px, py] = at(b, +a[0], +a[1]);
    for (let i = 0; i < (cmd === 'doubletap' ? 2 : 1); i++) {
      if (size === 'phone') await page.touchscreen.tap(px, py);
      else { await page.mouse.move(px, py); await sleep(60); await page.mouse.down(); await sleep(60); await page.mouse.up(); }
      await sleep(90);
    }
    await sleep(900);
  } else if (cmd === 'drag') {
    await page.mouse.move(...at(b, +a[0], +a[1])); await page.mouse.down(); await sleep(80);
    await page.mouse.move(...at(b, +a[2], +a[3]), { steps: 12 }); await sleep(80); await page.mouse.up(); await sleep(600);
  } else if (cmd === 'hold') {
    await page.mouse.move(...at(b, +a[0], +a[1])); await page.mouse.down(); await sleep(Math.min(+a[2] || 1, 20) * 1000); await page.mouse.up(); await sleep(400);
  } else if (cmd === 'wait') await sleep(Math.min(+a[0] || 3, 60) * 1000);
  else if (cmd === 'key') { await page.keyboard.press(a[0]); await sleep(700); }
  else if (cmd === 'wheel') { await page.mouse.move(...at(b, 480, 300)); await page.mouse.wheel(0, +a[0] || 300); await sleep(600); }
  else await sleep(400);
  const d = await page.evaluate(describe);
  const shot = path.join(DIR, `${String(++n).padStart(4, '0')}.png`);
  const b2 = await box();
  await page.screenshot({ path: shot, clip: { x: b2.x, y: b2.y, width: b2.w, height: b2.h } });
  await nap();
  const out = [`#${n} screen: ${d.scenes}   picture: ${shot}`, ...d.items, ...errors.splice(0)].join('\n');
  fs.appendFileSync(path.join(DIR, 'log.txt'), `\n>>> ${cmd} ${a.join(' ')}\n${out}\n`);
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const k = size === 'phone' ? Math.min(844 / 960, 390 / 540) : 1;
  ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: 1 / k, hasTouch: size === 'phone', isMobile: size === 'phone' });
  // Nothing leaves this machine: the feedback beetle must not reach the real inbox.
  await ctx.route((u) => !/^(http:\/\/localhost|blob:|data:)/.test(u.toString()), (r) => r.abort());
  await open(); await setUp(); await nap();
  let busy = Promise.resolve();
  http.createServer((req, res) => {
    let body = ''; req.on('data', (c) => (body += c));
    req.on('end', () => {
      busy = busy.then(async () => {
        const [cmd, ...a] = JSON.parse(body);
        try { res.end((await run(cmd, a)) + '\n'); } catch (e) { res.end('HARNESS ERROR: ' + e.message + '\n'); }
      });
    });
  }).listen(+port, () => console.log(`ready ${name} on port ${port}. Pictures and log: ${DIR}\n\nMISSION: ${mission.goal}`));
})();
