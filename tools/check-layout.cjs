// Opens the game's screens in a headless browser, at computer and phone size, and flags words or buttons
// that overlap, run off the screen, or don't fit their box. No Chrome or person needed.
//
//   npm run dev                     (in one terminal)
//   node tools/check-layout.cjs     (in another; add a port number if the game isn't on 5173)
//
// Needs Playwright (already installed in Claude's cloud machines). Screenshots of every screen land in
// the folder it prints, so anything flagged (and anything it can't judge, like art) can be looked at.
// Add new menus to SCREENS below.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const URL = `http://localhost:${process.argv[2] || 5173}/`;
const ONLY_SIZE = process.argv[3]; // 'computer' or 'phone' to check just one size
const SHARE = process.argv[4]; // 0, 1, or 2 to check a third of the screens, so three can run at once
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-'));
const SIZES = { computer: { width: 960, height: 540 }, phone: { width: 844, height: 390 } };

const grow = (room, inside = 'cabin') => ({ scene: 'Grow', room, inside });
const menu = (call, save = 'rich') => ({ scene: 'Map', call, save });
const page = (mode) => ({ scene: 'Grow', room: 'shelf', inside: 'cabin', page: mode });
const isle = (island, set = 'island') => ({ scene: 'Island', island, set });
// Your land: 'yard' is run on the scene, then it's drawn again
const land = (yard, set) => ({ scene: 'Yard', yard, set });
const SCREENS = {
  title: { scene: 'Title' }, whatsNew: { scene: 'Title', call: 'showNews()' },
  activities: { ...grow('shelf'), call: 'showActivities()' }, morning: { ...grow('shelf'), call: 'showMorningNews(1, ["A bag is ready to harvest.", "It rained all night."])' },
  worker: { ...grow('shelf'), call: 'showWorker(m.s.staff.map((p) => p.id), 0)', set: 'staff' },
  // Your uncle's ledger: the opening, naming the business, the longest page, and reading back through it
  ledgerOpening: { ...grow('shelf'), ledger: ['opening', 0] }, ledgerName: { ...grow('shelf'), ledger: ['opening', 1] }, ledgerPage: { ...grow('shelf'), ledger: ['page', 0, 'first_order'] },
  ledgerBrowse: { ...grow('shelf'), ledger: ['browse', 0] }, ledgerLast: { ...grow('shelf'), ledger: ['browse', 8] }, streetLamp: menu('openLamp({ id: "pb-lamp1" })'), ledgerRename: { ...grow('shelf'), ledger: ['browse', -1] },
  chore: { scene: 'Map', over: 'MiniGame' }, gameMenu: { scene: 'Map', over: 'Menu' }, popup: { scene: 'Map', over: 'Popup' }, fastForward: { scene: 'Map', over: 'Speed' },
  shelf: grow('shelf'), tent: grow('tent'), shed: grow('shed', 'shed'), loft: grow('loft', 'loft'),
  logyard: grow('logyard', 'logyard'), barn: grow('barn', 'barn'),
  // Fan and humidifier settings, and one mushroom's grades in the basket
  setClimate: { ...grow('tent'), set: 'dials', dial: ['damp', 'air'] }, setFan: { ...grow('barn', 'barn'), set: 'dials', dial: ['air'] }, dialTags: { ...grow('barn', 'barn'), set: 'dials' }, tentTags: { ...grow('tent'), set: 'dials' },
  basketGrades: { ...page('basket'), set: 'piles', pile: 'pink_oyster' }, basketMany: { ...page('basket'), set: 'piles' },
  // New automation waiting in its box, the same rooms once it's installed, and the trading post's truffle rake
  installShed: { ...grow('shed', 'shed'), set: 'boxed' }, installTent: { ...grow('tent'), set: 'boxed' }, installCabin: { ...grow('shelf'), set: 'boxed' },
  gearShed: { ...grow('shed', 'shed'), set: 'gear' }, gearBarn: { ...grow('barn', 'barn'), set: 'gear' }, gearCabin: { ...grow('shelf'), set: 'gear' },
  installCannery: { ...menu('openCannery()'), set: 'boxed' }, installBarn: { ...grow('barn', 'barn'), set: 'boxed' },
  askOne: menu('askInstall(["humidifier", "timer_fan"])'), askAll: menu('askInstall(["humidifier", "shed_climate", "loft_climate", "yard_climate", "barn_climate", "mine_fan", "mine_mister", "cannery_dehumidifier"])'),
  tradingPost: menu('openTradingPost()'), tradingPostGear: menu('openTradingPost(3)'), shedStore: menu('openStore(3)'),
  market: menu('openMarket("port_bellows")'), marketShop: menu('openMarketBuy()'), coop: menu('openMarket("fernhollow")'),
  coopShop: menu('openCoopShop()'), grocer: menu('openMarket("hollisbend")'), apothecary: menu('openApothecary()'),
  cafe: menu('openCafe()'), marge: menu('openMarge()'), travel: menu('openTravel()'),
  shedRepairs: menu('openShed()', 'bare'), loftUpgrades: menu('openLoft()', 'bare'), jobs: menu('openJobs()'),
  alerts: menu('showAlerts()'), kits: page('kits'), basket: page('basket'), notebook: page('notebook'), catalog: page('catalog'),
  orders: page('orders'), goals: page('goals'), badges: page('badges'), fieldguide: page('fieldguide'),
  // The farm that runs itself: hiring, the grower's order, and the Goals checklist
  growersTab: { ...menu('openStaff("", "grower")'), set: 'land' }, teamTab: { ...menu('openStaff("", "team")'), set: 'land' }, teamPick: { ...menu('openStaff("", "team")'), set: 'landPick' },
  growersOne: { ...menu('openStaff("", "grower")'), set: 'offer' }, // one grower for now (after your first Gus contract)
  grocerOffer: { ...menu('openMarket("hollisbend")'), set: 'offer' }, contractPick: { ...menu('openContractPick()'), set: 'offer' }, contractPickBarn: { ...menu('openContractPick()'), set: 'offer', barn: true },
  grocerContract: { ...menu('openMarket("hollisbend")'), set: 'deal' }, ordersOffer: { ...page('orders'), set: 'offer' },
  orderPicker: { ...grow('shed', 'shed'), call: 'showOrders()', set: 'land' }, orderButton: { ...grow('shed', 'shed'), set: 'land' }, sail: { ...page('goals'), set: 'land', sail: true },
  oldBoat: menu('openBoat()'), boatNeeds: { ...menu('openBoat()'), set: 'landBoat' }, boatReady: { ...menu('openBoat()'), set: 'landSail' },
  // Bea's stages, truffles, and pigs ('set' adjusts the save first, 'ui' calls a screen in src/scenes/truffleUI.ts)
  beaStage1: { ...menu('openLodge()'), set: 'lodge1' }, beaStage1booked: { ...menu('openLodge()'), set: 'booked' },
  beaStage2: { ...menu('openLodge()'), set: 'lodge2' }, beaStage3: { ...menu('openMarket("cinderridge")'), set: 'lodge3' },
  countyOffice: { ...menu('openInspector()'), set: 'lodge1' }, mine: menu('openMine()'),
  mineLeaseShop: { ...menu('openMine()'), set: 'lodge3' }, mineOpenShop: { ...menu('openMine()'), set: 'mineOpen' }, mineTunnel: { ...grow('mine', 'mine'), set: 'mineOpen' },
  mineJobs: { ...menu('openJobs()'), set: 'mineOpen' }, mineKits: { ...page('kits'), set: 'mineOpen' }, mineStore: { ...menu('openStore(0)'), set: 'mineOpen' },
  // Your land from above: looking, a plot, a building, choosing a spot, no room left, and the later sheds
  yard: land(''), yardOffers: land('', 'yardFull'), yardPlot: land("picked = { kind: 'plot', id: 'riverside' }"), yardShed: land("picked = { kind: 'building', id: 'shed' }", 'yardFull'),
  yardPlace: land("begin('shed')"), yardPlaceB: land("begin('shedb')", 'yardFull'), yardPigBarn: land("begin('pigbarn')", 'yardFull'), yardBuilding: { ...land('', 'yardBusy') }, yardPoor: land("begin('shed')", 'yardPoor'),
  shedB: { ...menu('openShed("shedb")'), set: 'yardB' }, shedBInside: { ...grow('shedb', 'shedb'), set: 'yardB' }, hollisBarn: { ...menu('openBarn()'), set: 'yardFull' },
  pigBarn: { ...menu(), ui: 'openHomeBarn(m)', set: 'pigs' },
  penSpot: { ...menu(), ui: 'openPen(m, "firpasture")', set: 'seen' }, pen: { ...menu(), ui: 'openPen(m, "firpasture")', set: 'pigs' },
  farm: { ...menu(), ui: 'openFarm(m)', set: 'seen' }, farmBuy: { ...menu(), ui: 'openFarm(m)', set: 'barn' },
  // Bea's signature menu: the desk before and after, the order card, the auction, the break-through, and the cannery bench
  menuAsk: { ...menu('openLodge()'), set: 'lodge3', ui: 'openLodgeDesk(m)' }, menuReady: { ...menu(), set: 'menuReady', ui: 'openLodgeDesk(m)' },
  menuOn: { ...menu(), set: 'menuOn', ui: 'openLodgeDesk(m)' }, menuMarket: { ...menu('openMarket("cinderridge")'), set: 'menuOn' },
  menuOrders: { ...page('orders'), set: 'menuOn' }, badges2: { ...page('badges'), set: 'menuOn' },
  breakthrough: { ...menu(), set: 'menuOn', sig: 'openBreakthrough(m)', wait: 5000 }, auction: { ...menu(), set: 'menuOn', sig: 'openAuction(m, () => {})', wait: 5000 },
  cannery: { ...menu('openCannery()'), set: 'menuReady' }, dryingRoom: { ...menu('openDryingRoom()'), set: 'menuReady' },
  infuser: { ...menu('openRecipes("infuse1", "infuse")'), set: 'menuReady' }, apothecaryOil: { ...menu('openApothecary()'), set: 'menuReady' },
  dig: { ...menu(), ui: 'openDig(m, "Clementine", () => {})', set: 'pigs' }, feedShop: { ...menu('openStore(1)'), set: 'pigs' },
  // Hush Island: just landed, then raising a new mushroom, then the whole shore awake with every page found
  island: isle(), islandPlant: isle('choose("wine_cap"); m.lookAt(I.plantSpots(m.isle, "wine_cap")[0])'), islandAhead: isle('showAhead()'),
  islandLift: isle('note(I.W("liftTitle", { name: "Pink oyster" }), I.W("lift_pink_oyster"))', 'islandFirst'), islandGoHome: isle('showGoal()', 'islandFirst'),
  islandHintHome: isle('refresh()', 'islandFirst'), islandKnot: isle('use({ id: "east" })'), islandKnotFar: isle('use({ id: "top" })'),
  islandBetween: isle('showGoal()', 'islandEarly'), islandHintBetween: isle('refresh()', 'islandEarly'),
  islandBack: isle('note(I.W("backTitle"), I.W("back", { n: 3 }))', 'islandPink'),
  islandShoreDone: isle('note(I.W("doneTitle_shore"), I.W("done_shore", { nights: "29 nights", medal: "Bronze", better: I.W("better", { next: "Silver", n: 28 }) }))'),
  islandMeadowDone: isle('note(I.W("doneTitle_meadow"), I.W("done_meadow", { nights: "31 nights", medal: "Bronze", better: I.W("better", { next: "Silver", n: 30 }) }))'),
  islandKnotPage: isle('note(I.KNOTS[1].title, "Your uncle\'s journal:\\n\\n" + I.KNOTS[1].page + "\\n\\nThe knot gives you one starter of each mushroom. " + I.W("stronger"))'),
  islandGully: isle('note(I.ISLE.lessons[4].title, I.ISLE.lessons[4].text, 18)'), islandDry: isle('note(I.ISLE.lessons[5].title, I.ISLE.lessons[5].text, 18)'),
  meadow: isle('refresh()', 'islandMeadow'), meadowEffort: isle('note(I.W("effortTitle"), I.W("effortBody", { ...I.ISLE.effort, of: 8, spring: I.W("effortSpring", { n: 4 }) }), 17)', 'islandMeadow'),
  meadowSpring: isle('lookAtWork([...new Set(m.isle.live.flatMap(I.beside))].find((i) => I.jobsAt(m.isle, i).includes("spring")))', 'islandMeadow'),
  meadowDry: isle('choose("wine_cap"); m.lookAt(I.plantSpots(m.isle, "wine_cap").find((i) => I.inMeadow(i) && !I.dampNear(m.isle, i)))', 'islandMeadow'),
  meadowPage: isle('note(I.KNOTS[4].title, I.KNOTS[4].page + "\\n\\nThe knot gives you one starter of each mushroom.")'),
  islandWork: isle('startWork(true); m.lookAtWork(m.isle.live.find((i) => I.jobsAt(m.isle, i).length > 1))', 'islandFind'),
  islandTend: isle('tapAt(m.isle.finds[0].at)', 'islandFind'), islandFindNote: isle('note("A new mushroom: king oyster", I.W("found", { page: I.FINDS[1].page, ground: I.FINDS[1].ground, n: 3 }))', 'islandFind'),
  islandMorning: isle('say(["The Hush took 3. 11 squares came alive.", I.W("uprooted", { name: "king oyster" }), I.W("grew", { name: "pink oyster", stage: 2, need: 5 }), I.W("crate", { list: "2 pearl oyster, 1 wine cap, and 1 shaggy mane" })].join("\\n"))', 'islandFind'),
  islandEffort: isle('note(I.W("effortTitle"), I.W("effortBody", { of: 6, ...I.ISLE.effort, spring: "" }), 17)'),
  islandCamp: isle('openCamp()', 'islandDone'), islandBoat: isle('openBoat()', 'islandDone'), islandBoatSmall: isle('openBoat()', 'islandNoFarm'),
  islandLessons1: isle('note(I.ISLE.lessons[0].title, I.ISLE.lessons[0].text, 18)'), islandLessons2: isle('note(I.ISLE.lessons[1].title, I.ISLE.lessons[1].text, 18)'),
  islandLessons3: isle('note(I.ISLE.lessons[2].title, I.ISLE.lessons[2].text, 18)'), islandLessons4: isle('note(I.ISLE.lessons[3].title, I.ISLE.lessons[3].text, 18)'),
  islandFirstDay: isle('choose("wine_cap")', 'islandNew'), islandGoal: isle('showGoal()', 'islandFind'), islandPink: isle('choose("pink_oyster")', 'islandPink'),
  // The mushroom lab, at each step, and Tess's pink plate beside her chestnuts
  labStudy: { ...menu('openLab()'), set: 'lab0' }, labLearn: { ...menu('openLab()'), set: 'lab1' }, labBuyers: { ...menu('openLab()'), set: 'lab2' }, labDone: { ...menu('openLab()'), set: 'lab3' },
  // Saltmere's comeback: the plan at each stage, and Pink Night before, during, and after dinner ('hb' calls src/scenes/harbourUI.ts)
  harbourPlan: { ...menu(), set: 'salt0', hb: 'openHarbour(m)' }, harbourPaid: { ...menu(), set: 'saltPaid', hb: 'openHarbour(m)' }, harbourFestival: { ...menu(), set: 'saltAll', hb: 'openHarbour(m)' },
  terraceEarly: { ...menu(), set: 'saltAll', hb: 'openTerrace(m)' }, terraceNight: { ...menu(), set: 'saltNight', hb: 'openTerrace(m, ["pink_oyster", "lions_mane"])' },
  terracePick: { ...menu(), set: 'saltNight', hb: 'pickDish(m, ["pink_oyster"], 1)' }, terraceServed: { ...menu(), set: 'saltNight', hb: 'showServed(m, H.serve(m.s, ["pink_oyster", "lions_mane", "chestnut", "pioppino", undefined, "shiitake"]))', wait: 3500 },
  nightOrders: { ...page('orders'), set: 'saltAll' }, nightMarket: { ...menu('openMarket("saltmere")'), set: 'saltNight' },
  labCafe: { ...menu('openCafe()'), set: 'lab3' }, labCafeShort: { ...menu('openCafe()'), set: 'lab3Short' }, labCafeNext: { ...menu('openCafe()'), set: 'lab3Next' }, labOrders: { ...page('orders'), set: 'lab3Short' }, labMarket: { ...menu('openMarket("saltmere")'), set: 'lab3' },
  boatEarly: { ...menu('openBoat()'), set: 'islandEarly' },
  islandDock: { ...menu('openBoat()'), set: 'islandDone' }, islandDockNext: { ...menu('openBoat()'), set: 'islandEarly' }, islandDockReady: { ...menu('openBoat()'), set: 'islandMet' },
  // The deep chamber: its page, its puzzles, and the places that lead to it
  deepChamber: { scene: 'Cave', set: 'cave' }, cavePlant: { scene: 'Cave', set: 'cave', call: 'choose(4)' }, cavePuzzles: { scene: 'Cave', set: 'cave', call: 'choose()' },
  ...Object.fromEntries(['doorbell_doug', 'captain_pinchworth', 'grumpus', 'puffball_mcgee', 'old_mother_mossy'].flatMap((id) => [
    [`puzzle_${id}`, { scene: 'Cave', set: 'cave', puzzle: id }], [`puzzleHint_${id}`, { scene: 'Cave', set: 'caveHint', puzzle: id }]])),
  caveAir: { scene: 'Cave', set: 'cave', page: 'caveair' }, caveClues: { scene: 'Cave', set: 'cave', page: 'caveair', focus: 'old_mother_mossy' }, caveNoClues: { scene: 'Cave', set: 'mineOpen', page: 'caveair', focus: 'captain_pinchworth' },
  mineDoor: { ...menu('openMine()'), set: 'cave' }, wick: { ...menu('openWick()'), set: 'cave' }, travelIsland: { ...menu('openTravel()'), set: 'cave' },
};

// Runs inside the game: lists every word and button you can see, then compares them.
// 'calmBanner': on a plain screen the "New badge" banner may sit over the info box for a few seconds.
function inspect(calmBanner) {
  const items = [];
  const scenes = window.game.scene.getScenes(true);
  for (const scene of scenes) {
    const cam = scene.cameras.main;
    const walk = (list, ox, oy, scrolls, inMenu) => {
      for (const o of [...list].sort((a, b) => (a.depth || 0) - (b.depth || 0))) {
        if (!o.visible || o.alpha < 0.05 || (calmBanner && o.depth === 200)) continue;
        // A big dark sheet dims the screen behind a menu: forget everything under it
        const cover = (o.type === 'Rectangle' && o.width >= 960 && o.height >= 540 && o.fillAlpha > 0.4)
          || (o.type === 'Image' && o.displayWidth >= 900 && o.displayHeight >= 500) // the travel map's painting
          || (o.type === 'NineSlice' && o.width * o.scaleX >= 900 && o.height * o.scaleY >= 500);
        if (cover) items.length = 0;
        const sf = o.scrollFactorX === 0 ? 0 : scrolls;
        const x = ox + o.x - cam.scrollX * sf;
        const y = oy + o.y - cam.scrollY * sf;
        if (o.constructor.name && o.list && o.bg && o.label) { // a Button
          items.push({ kind: 'button', name: o.label.text, x, y, w: o.bw, h: o.bh });
          if (o.label.text && (o.label.width > o.bw - 4 || o.label.height > o.bh + 4)) items.push({ kind: 'spill', name: o.label.text });
        } else if (o.type === 'Container') {
          const from = items.length;
          walk(o.list, ox + o.x, oy + o.y, o.scrollFactorX === 0 ? 0 : scrolls, true);
          const clip = o.getData('clip'); // a scrolling list: only what's inside its window counts
          if (clip) {
            items.splice(from, Infinity, ...items.slice(from).flatMap((i) => {
              if (i.kind === 'spill') return [i];
              const t = Math.max(i.y, clip.top), h = Math.min(i.y + i.h, clip.bottom) - t;
              return h > 8 ? [{ ...i, y: t, h, pad: i.pad && { ...i.pad, top: 0, bottom: 0 } }] : [];
            }));
          }
        }
        else if (o.type === 'Text' && o.text.trim() && o.text !== '!') { // '!' is a badge that sits on a tab on purpose
          items.push({ kind: 'text', name: o.text.replace(/\n/g, ' ').slice(0, 40), x: x - o.displayOriginX, y: y - o.displayOriginY, w: o.width, h: o.height, pad: o.padding, boxed: !!o.style.backgroundColor, world: sf === 1 && cam.scrollX + cam.scrollY > 0, onMap: !inMenu && sf === 1 && cam.scrollX + cam.scrollY > 0 });
        }
      }
    };
    walk(scene.children.list, 0, 0, 1);
  }
  const issues = [];
  // The feedback beetle is part of the page, laid over the game and its menus: it must not sit on a button or words
  const bug = document.querySelector('.fb-beetle img').getBoundingClientRect(), cv = window.game.canvas.getBoundingClientRect();
  const k = 960 / cv.width, bx = (bug.x - cv.x) * k, by = (bug.y - cv.y) * k;
  for (const i of items) if (i.kind !== 'spill' && !i.onMap && Math.min(bx + 32, i.x + i.w) - Math.max(bx, i.x) > 3 && Math.min(by + 32, i.y + i.h) - Math.max(by, i.y) > 3) issues.push(`beetle covers ${i.kind} "${i.name}"`);
  const solid = (i) => (i.kind === 'text' && !i.boxed)
    ? { x: i.x + i.pad.left + 1, y: i.y + i.pad.top + 2, w: i.w - i.pad.left - i.pad.right - 2, h: i.h - i.pad.top - i.pad.bottom - 4 }
    : i;
  const boxes = items.filter((i) => i.kind !== 'spill');
  for (const i of items) if (i.kind === 'spill') issues.push(`words don't fit in button "${i.name}"`);
  for (let a = 0; a < boxes.length; a++) {
    const A = boxes[a];
    // Names over buildings scroll with the map, so being off the edge is normal for them
    if (!A.world && (A.x < -2 || A.y < -2 || A.x + A.w > 962 || A.y + A.h > 542)) issues.push(`off the screen: "${A.name}"`);
    for (let b = a + 1; b < boxes.length; b++) {
      const p = solid(A), q = solid(boxes[b]);
      const over = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
      const down = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      if (over > 3 && down > 3) issues.push(`overlap: ${A.kind} "${A.name}" and ${boxes[b].kind} "${boxes[b].name}" (${Math.round(over)}x${Math.round(down)})`);
    }
  }
  return issues;
}

// Name some screens to check just those: ONLY=cave,puzzle node tools/check-layout.cjs
const ONLY = process.env.ONLY?.split(',');

(async () => {
  const browser = await chromium.launch();
  let total = 0;
  for (const [size, viewport] of Object.entries(SIZES)) {
    if (ONLY_SIZE && ONLY_SIZE !== size) continue;
    const p = await browser.newPage({ viewport });
    p.on('pageerror', (e) => console.log('game error:', e.message));
    await p.goto(URL);
    await p.waitForFunction(() => window.game?.scene.isActive('Title'), null, { timeout: 30000 });
    // ONLY picks screens by name; SHARE (0, 1, or 2) does a third of them
    for (const [i, [name, sc]] of Object.entries(SCREENS).entries()) {
      if (ONLY && !ONLY.some((w) => name.toLowerCase().includes(w.toLowerCase()))) continue;
      if (SHARE && i % 3 !== Number(SHARE)) continue;
      const ok = await p.evaluate(async (sc) => {
        const G = await import('/src/game/growLogic.ts');
        const s = G.newGame();
        s.company = 'Wammmushroom Merchants'; // wide letters, so the tightest fit is tested
        s.money = 5000; s.minutes = 600; s.guide = { done: [], log: [], off: true };
        if (sc.save !== 'bare') s.owned.push('shed_roof', 'shed_walls', 'shelf_rack', 'grow_tent', 'loft_buy', 'logyard_buy', 'barn_buy');
        for (const [room, n] of [['shelf', 2], ['tent', 8], ['shed', 8], ['loft', 8], ['logyard', 8], ['barn', 8]]) G.addSpots(s, room, n);
        const stages = ['fruiting', 'pinning', 'ready', 'colonizing'];
        s.grows = s.grows.map((_, i) => ({ speciesId: 'pearl_oyster', stage: stages[i % 4], daysInStage: 1, flush: 0, humidity: 50, freshAir: 50, quality: 100, dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 80, contamination: null }));
        for (const k of Object.keys(s.kitStock)) s.kitStock[k] = 3;
        s.basket = ['pearl_oyster', 'blue_oyster', 'lions_mane', 'chestnut', 'shiitake'].map((id) => ({ day: 1, speciesId: id, grams: 1200, grade: 'A' }));
        s.room = sc.room ?? 'shelf'; s.inside = sc.inside ?? 'cabin';
        const pig = (id, name, place, trained) => ({ id, name, place, arrivesDay: 1, trained, fedDay: 1 });
        const bea = (extra) => { s.towns = { hollisbend: { certified: true }, cinderridge: { asked: true, ...extra } }; };
        const gadgets = ['humidifier', 'timer_fan', 'shed_humidifier', 'shed_fan', 'climate_controller', 'barn_mister', 'barn_fans', 'humidity_tent', 'compost_big', 'shed_cleanroom', 'barn_scrubber', 'cannery_dehumidifier', 'cannery_buy'];
        if (sc.set === 'boxed' || sc.set === 'gear' || sc.set === 'dials') s.owned.push(...gadgets);
        if (sc.set === 'boxed') s.boxed = [...gadgets];
        if (sc.set === 'dials') {
          s.gearLevels = { tent: { air: 'low', damp: 'high' }, barn: { air: 'high', damp: 'off' } };
          ['lions_mane', 'golden_oyster', 'pink_oyster', 'blue_oyster'].forEach((id, k) => G.spotsIn(s, sc.room).forEach((i, n) => { if (n % 4 === k) s.grows[i].speciesId = id; }));
        }
        if (sc.set === 'piles') {
          s.lab = { pink_oyster: { readyDay: 1, buyers: true, plateDue: 6 } };
          s.basket = [0, 1].flatMap((d) => ['A', 'B', 'C'].map((grade) => ({ day: s.day - d, speciesId: 'pink_oyster', grams: 11250, grade }))).concat(['golden_oyster', 'blue_oyster', 'enoki'].flatMap((id) => ['A', 'B', 'C'].map((grade) => ({ day: s.day, speciesId: id, grams: 1285, grade, priceFactor: id === 'blue_oyster' ? 1.25 : 1, pickedAt: s.day * 1440 + 500 }))));
        }
        if (sc.set === 'lodge1') bea({});
        if (sc.set === 'booked') bea({ licence: { paid: true, visits: [4, 7, 10] } });
        if (sc.set === 'lodge2') bea({ supplier: true });
        if (sc.set === 'lodge3') bea({ supplier: true, mineLease: true });
        if (sc.set === 'mineOpen' || sc.set?.startsWith('cave')) {
          bea({ supplier: true, mineLease: true });
          s.owned.push('mine_lease', 'mine_gallery', 'guide_enoki', 'guide_nameko');
          for (const room of ['mine', 'mine2', 'mine3']) G.addSpots(s, room, 8);
          let n = 0;
          s.grows = s.grows.map((g, i) => (G.roomOf(s, i).startsWith('mine') ? { speciesId: n % 2 ? 'nameko' : 'enoki', stage: stages[n++ % 4], daysInStage: 1, flush: 0, humidity: 50, freshAir: 50, quality: 100, dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 80, contamination: null } : g));
          s.kitStock.enoki = 2; s.kitStock.nameko = 2;
        }
        if (sc.set === 'menuReady' || sc.set === 'menuOn') {
          bea({ supplier: true, mineLease: true, ...(sc.set === 'menuOn' ? { menu: { done: true, order: { menu: 0, dueDay: 6 }, streak: 2 } } : {}) });
          s.owned.push('mine_lease', 'cannery_buy', 'kitchen_licence', 'cannery_infuser', 'cannery_rack2', 'cannery_tea2');
          s.truffles = { seen: true, pigFinds: 5 };
          s.pantry = [{ recipeId: 'truffle_oil', grade: 'A', count: 30 }];
          s.minutes = 18 * 60;
          s.basket.push(...['enoki', 'nameko', 'oregon_white_truffle', 'oregon_black_truffle', 'white_truffle'].map((id) => ({ day: 1, speciesId: id, grams: 1100, grade: 'A', wild: id.includes('truffle') })));
        }
        if (sc.set?.startsWith('cave')) {
          const Fa = await import('/src/game/fantastic.ts');
          s.deepChamberOpen = true; s.islandSighted = 1; s.day = 40; s.visited = ['town', 'saltmere', 'fernhollow', 'hollisbend', 'cinderridge'];
          s.found = Object.fromEntries(Fa.CAVE_IDS.map((id) => [id, 1]));
          const c = Fa.cave(s);
          for (const id of Fa.CAVE_IDS) for (const k of Fa.mushroom(id).clues) c.clues[k.id] = 1;
          if (sc.set === 'caveHint') for (const id of Fa.CAVE_IDS) (c.hints ??= {})[id] = 3;
          else c.solved = sc.puzzle ? [] : ['doorbell_doug', 'captain_pinchworth', 'grumpus', 'puffball_mcgee'];
          const on = (id, ripeDay, more) => ({ id, planted: 30, ripeDay, quality: 100, peeks: 0, ...more });
          c.spots = [on('doorbell_doug', 45, { knock: { signal: 'fan', until: 41 } }), on('captain_pinchworth', 40), on('grumpus', 44), on('puffball_mcgee', 40, { wakeHour: 7 }), null, null];
        }
        if (sc.set?.startsWith('salt')) {
          // Every mushroom Pink Night takes, grown before; two long wishes booked first, so the tightest fit is tested
          const { HARBOUR } = await import('/src/game/harbour.ts');
          const kinds = Object.keys(HARBOUR.tastes), done = { paid: true, doneDay: 1 }, all = sc.set !== 'salt0' && sc.set !== 'saltPaid';
          for (const id of kinds) s.journal[id] = { timesHarvested: 2, bestGrade: 'A' };
          s.day = sc.set === 'saltNight' ? 48 : 45; s.minutes = sc.set === 'saltNight' ? 17 * 60 : 600; s.money = 30000;
          s.basket = kinds.map((id) => ({ day: s.day, speciesId: id, grams: 600, grade: 'A' }));
          s.towns = { saltmere: { trial: true, permit: true } };
          s.lab = { pink_oyster: { readyDay: 1, buyers: true, plates: 2, plateDue: 50 } };
          s.harbour = { jobs: all ? { lights: done, terrace: done, lighthouse: done } : { lights: sc.set === 'saltPaid' ? { paid: true, given: 100 } : {} }, nights: all ? 12 : 0, full: 1, festivals: all ? 3 : 0 };
          const long = HARBOUR.wishes.map((w, i) => [w.who.length + w.says.length, i]).sort((x, y) => y[0] - x[0]).slice(0, 6).map((x) => x[1]);
          if (all) s.harbour.book = { day: 48, guests: long };
        }
        if (sc.set === 'offer' || sc.set === 'deal') {
          // The longest names Gus can ask for, at the biggest size, with the best bonus
          const k = { crates: 8 };
          s.towns = { hollisbend: { certified: true, contractsDone: 6, contractStreak: 6, contractOffered: true, ...(sc.set === 'offer' ? { contractOffer: { speciesIds: ['golden_oyster', sc.barn ? 'cremini' : 'lions_mane'], ...k } } : { contract: { speciesId: 'golden_oyster', dueDay: 20, ...k } }) } };
          s.staff = [{ id: 'hazel', place: 'saltmere', daysWorked: 3 }];
        }
        if (sc.set === 'staff') s.staff = [{ id: 'pip', place: 'cabin', daysWorked: 20 }, { id: 'hal', place: 'cabin', daysWorked: 20 }];
        if (sc.set?.startsWith('land')) {
          s.stats = undefined; (await import('/src/game/stats.ts')).stats(s).firstFantasticalHarvest = 1;
          s.staff = [['hazel', 'home'], ['jonah', 'saltmere'], ['mabel', 'fernhollow'], ['silas', 'hollisbend'], ['pip', 'home'], ['rosa', 'hollisbend'], ['moss', 'fernhollow'], ['tess', 'saltmere']].map(([id, place]) => ({ id, place, daysWorked: 20 }));
          s.journal = Object.fromEntries(['pearl_oyster', 'blue_oyster', 'lions_mane', 'chestnut', 'shiitake', 'pioppino', 'cremini'].map((id) => [id, { timesHarvested: 3, bestGrade: 'A' }]));
          s.land = { orders: { shed: 'pearl_oyster' }, driverOpen: true, stocked: ['port_bellows', 'saltmere', 'fernhollow'], driver: 'teddy', delivered: true, keep: ['chestnut'], days: 1, profits: [200], missing: ['Shed: 2 racks, and it needs 3. Buy more at the building.', 'Your land: Cabin has no standing order. Set one inside.', 'Shop sales ($120) didn\'t cover wages and supplies ($366). Shed, Net loft have no climate gear, so little grows there.', 'x'], ...(sc.set === 'landPick' ? {} : { manager: 'pip', toured: false }) };
          if (sc.set === 'landBoat' || sc.set === 'landSail') { s.islandSighted = 1; if (sc.set === 'landSail') { s.land.days = 3; s.land.boat = true; } }
        }
        if (sc.set === 'seen') s.truffles = { seen: true };
        if (sc.set === 'barn') s.truffles = { seen: true, barn: 1 };
        if (sc.set === 'pigs') s.truffles = { seen: true, barn: 2, feed: 9, pens: ['firpasture', 'orchard'], trough: { firpasture: 4 }, pigs: [pig(1, 'Clementine', 'firpasture', 5), pig(2, 'Biscuit', 'barn', 5), pig(3, 'Truffles', 'barn', 2), pig(4, 'Waffles', 'orchard', 5)] };
        if (sc.set?.startsWith('lodge') || sc.set === 'booked') s.basket.push(...['oregon_white_truffle', 'oregon_black_truffle', 'white_truffle'].map((id) => ({ day: 1, speciesId: id, grams: 300, grade: 'A', wild: true })));
        const I = await import('/src/game/island.ts');
        if (sc.set?.startsWith('island')) { I.arrive(s); s.island.seen = ['arrive', ...(sc.set === 'islandNew' ? ['goal'] : I.ISLE.lessons.map((l) => l.id))]; }
        if (sc.set === 'islandPink') { s.island.home = ['pink_oyster']; s.island.starters.pink_oyster = 3; }
        if (sc.set?.startsWith('lab')) {
          const n = parseInt(sc.set.slice(3), 10);
          I.skipAhead(s, ['west', 'east', 'north'], ['pink_oyster', ...(n ? ['king_oyster'] : [])]);
          s.money = n ? 5000 : 200;
          if (n) s.lab = { pink_oyster: { readyDay: s.day, ...(n > 2 ? { buyers: true, plateDue: s.day + 5, plates: 2, fresh: 2300 } : {}) } };
          if (n > 1) { s.owned.push('guide_pink_oyster'); s.journal.pink_oyster = { timesHarvested: 2, bestGrade: 'A' }; }
          if (n > 2) s.basket.push({ day: s.day, speciesId: 'pink_oyster', grams: 700, grade: 'A' }, { day: s.day - 1, speciesId: 'pink_oyster', grams: 300, grade: 'A', priceFactor: 0.35 });
          if (n > 2) s.towns = { ...s.towns, saltmere: { trial: true, permit: true } };
          // Tess's longest answers: chestnuts wanted too, and pinks that are too few, too old, and not good enough
          if (sc.set === 'lab3Short') {
            s.journal.chestnut = { timesHarvested: 2, bestGrade: 'A' };
            s.towns = { ...s.towns, saltmere: { trial: true, permit: true, weeklyDue: s.day + 5 } };
            s.owned.push('guide_chestnut');
            s.basket = [{ day: s.day, speciesId: 'pink_oyster', grams: 325, grade: 'A' }, { day: s.day, speciesId: 'pink_oyster', grams: 1285, grade: 'C' }, { day: s.day - 1, speciesId: 'pink_oyster', grams: 1900, grade: 'A', priceFactor: 0.35 }];
          }
          if (sc.set === 'lab3Next') Object.assign(s.lab.pink_oyster, { plateFrom: s.day + 3, plateDue: s.day + 9 });
        }
        if (sc.set === 'islandFind') {
          const logs = [];
          for (let q = 0; q < I.COLS * I.ROWS; q++) if (I.xy(q)[0] > 15 && (I.ground(s.island, q) === 'l' || I.ground(s.island, q) === 'o')) { s.island.live.push(q); if (I.ground(s.island, q) === 'o') logs.push(q); }
          Object.assign(s.island, { day: 9, woken: ['west', 'east'], finds: [{ id: 'pink_oyster', stage: 1, need: 5, at: logs[4] }, { id: 'king_oyster', stage: 0, need: 5 }] });
          s.island.ground[logs[9]] = 'h';
        }
        // The shore is awake: the pink oyster is in your pack (islandFirst), home but the mainland isn't ready (islandEarly), or all set (islandMet)
        if (['islandFirst', 'islandEarly', 'islandMet'].includes(sc.set)) Object.assign(s.island, { day: 23, wokeDay: 20, woken: ['west', 'east', 'north'], finds: [{ id: 'pink_oyster', stage: 3, need: 3, picked: true, home: sc.set !== 'islandFirst' }] });
        if (sc.set === 'islandMet') { s.journal.pink_oyster = { timesHarvested: 2, bestGrade: 'A' }; s.harbour = { jobs: { lights: { doneDay: 1 } }, nights: 0, full: 0, festivals: 0, evening: true }; }
        if (sc.set === 'islandMeadow') {
          s.journal.pink_oyster = { timesHarvested: 2, bestGrade: 'A' };
          I.skipAhead(s, ['west', 'east', 'north', 'hill'], ['pink_oyster']); I.arrive(s);
          Object.assign(s.island, { springs: [], effort: 8, day: 33, wokeDay: 32, x: 18, y: 17 });
        }
        if (sc.set === 'islandDone') {
          s.island.woken = I.KNOTS.map((k) => k.id); s.island.away = 9; s.island.finds = I.FINDS.map((f) => ({ id: f.id, stage: 5, need: 5, picked: true }));
          s.grows = ['pearl_oyster', 'cremini', 'lions_mane'].flatMap((id) => Array.from({ length: 6 }, () => ({ ...s.grows[0], speciesId: id })));
        }
        if (sc.set === 'islandNoFarm') s.grows = [];
        // Your land: the shed isn't built yet on the plain screens, and five racks full (with a second shed) on the others
        const Yd = await import('/src/game/yard.ts');
        if (sc.scene === 'Yard' && (!sc.set || sc.set === 'yardPoor')) { s.owned = s.owned.filter((i) => !i.startsWith('shed_')); if (sc.set) s.money = 20; }
        if (sc.set === 'yardFull' || sc.set === 'yardB' || sc.set === 'yardBusy') {
          s.truffles = { seen: true };
          for (const n of [2, 3, 4, 5]) { G.addSpots(s, `shed${n}`, 8); if (n > 2) s.owned.push(`shed_rack${n}`); }
        }
        s.yard = undefined;
        Yd.seedYard(s);
        if (sc.set === 'yardBusy') { s.owned.push('shed_rack5'); (await import('/src/game/economy.ts')).buy(s, 'shedb', 'store'); Yd.buildPigBarn(s, Yd.suggest(s, 'pigbarn')); }
        if (sc.set === 'yardB') { s.yard.plots.push('hollow'); (await import('/src/game/economy.ts')).buy(s, 'shedb', 'store'); s.day++; Yd.finishWork(s); s.room = sc.room ?? 'shelf'; }
        const game = window.game;
        game.scene.getScenes(true).forEach((x) => game.scene.stop(x.scene.key));
        await new Promise((r) => setTimeout(r, 100));
        game.scene.start(sc.scene, { state: s, at: 'town' });
        await new Promise((r) => setTimeout(r, 900));
        const scene = game.scene.getScene(sc.scene);
        if (sc.page) (await import('/src/scenes/CardsScene.ts')).showCards(scene, sc.page, s, sc.focus);
        if (sc.ledger) {
          const L = await import('/src/game/ledger.ts'), [mode, at, id] = sc.ledger;
          s.ledger = { found: L.LEDGER.pages.map((x) => x.id), unread: [] };
          (await import('/src/scenes/LedgerScene.ts')).openLedger(scene, s, mode, id);
          await new Promise((r) => setTimeout(r, 400));
          if (at) { const book = game.scene.getScene('Ledger'); book.at = at; book.draw(); }
        }
        if (sc.yard) { new Function('m', `m.${sc.yard}`)(scene); scene.draw(); }
        if (sc.sail) { await new Promise((r) => setTimeout(r, 500)); const cards = game.scene.getScene('Cards'); cards.sailing = true; cards.draw(); }
        if (sc.puzzle) (await import('/src/scenes/cavePuzzles.ts')).openPuzzle(scene, sc.puzzle);
        if (sc.over) { scene.scene.launch(sc.over, { from: scene, s, done: () => {}, title: sc.over === 'Popup' ? '7-day forecast' : 'Prep a home-made straw bag', steps: (await import('/src/data/activities.json')).default.activities[0].variants[0].steps, body: Array(9).fill('A long line of words, to make a tall window.').join('\n') }); scene.scene.bringToTop(sc.over); }
        if (sc.call) {
          const fn = sc.call.slice(0, sc.call.indexOf('('));
          if (typeof scene[fn] !== 'function') return false;
          new Function('m', `m.${sc.call}`)(scene);
        }
        if (sc.island) new Function('I', 'm', `m.${sc.island}`)(I, scene);
        if (sc.sig) {
          const Sg = await import('/src/scenes/signatureUI.ts');
          new Function('Sg', 'm', `Sg.${sc.sig}`)(Sg, scene);
          await new Promise((r) => setTimeout(r, sc.wait));
        }
        if (sc.hb) {
          const Hu = await import('/src/scenes/harbourUI.ts'), H = await import('/src/game/harbour.ts');
          new Function('Hu', 'H', 'm', `Hu.${sc.hb}`)(Hu, H, scene);
          await new Promise((r) => setTimeout(r, sc.wait ?? 0));
        }
        if (sc.dial) scene.openGear(sc.dial);
        if (sc.pile) { await new Promise((r) => setTimeout(r, 600)); const k = game.scene.getScene('Cards'); k.pile = sc.pile; k.draw(); }
        if (sc.ui) {
          const Ui = await import('/src/scenes/truffleUI.ts');
          new Function('Ui', 'm', `Ui.${sc.ui}`)(Ui, scene);
        }
        return true;
      }, sc);
      if (!ok) { console.log(`${size} ${name}: screen not found, update SCREENS`); total++; continue; }
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(OUT, `${size}-${name}.png`) });
      const issues = await p.evaluate(inspect, sc.scene === 'Grow' && !sc.page);
      total += issues.length;
      for (const i of issues) console.log(`${size} ${name}: ${i}`);
    }
    await p.close();
  }
  await browser.close();
  console.log(`\n${total} thing(s) flagged. Screenshots: ${OUT}`);
})();
