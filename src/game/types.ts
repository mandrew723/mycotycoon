// The shapes of the game's data. No game rules here.

export type Stage = 'colonizing' | 'pinning' | 'fruiting' | 'ready' | 'resting' | 'spent' | 'lost';

export interface SpeciesConfig {
  name: string;
  flavor: string;
  kitName: string;
  rooms?: string[]; // the only grow spaces it grows in (chestnut: the net loft)
  notRooms?: string[]; // grow spaces it will NOT grow in (golden oyster: everywhere but the log yard)
  tint?: string; // colours the placeholder picture until it has its own art
  colonizeDays: number;
  pinDays: number;
  fruitDays: number;
  restDays: number;
  flushes: number;
  baseYieldGrams: number;
  flushYield: number[];
  humidity: { afterOpening: number; nightlyDrop: number; hourlyDrop: number; mistAmount: number; goodMin: number; tooWet: number };
  freshAir: { afterOpening: number; nightlyDrop: number; hourlyDrop: number; goodMin: number; fanHumidityCost: number; fanAmount: number };
  penalties: { dry: number; wet: number; stuffy: number; qualityFloor: number; hoursBeforeDamage: number; hoursBeforeWetDamage: number };
  harvest: { earlyFactor: number; gettingOldFactor: number; overripeFactor: number; gradeA: number; gradeB: number };
  needs?: string; // one-line care tip for the kit card
  mistBruise?: number; // quality lost each time it's misted by hand
  coolBonus?: { maxTempF: number; priceFactor: number; text: string };
  warmBonus?: { minTempF: number; yieldFactor: number; text: string }; // golden oysters: picked on a hot day, the harvest is heavier
  // Cremini: picked on the ready day or the next they're cremini; left 'afterDays' days the caps open and the harvest is portobello
  likes?: { air?: 'low' | 'off'; damp?: 'high'; yieldFactor: number; text: string }; // does better on another gear setting (game/gear.ts)
  ripens?: { afterDays: number; speciesId: string; name: string; yieldFactor: number; flavor: string; text: string };
  stageText?: { babies?: string; ready?: string };
}

export interface Grow {
  speciesId: string;
  stage: Stage;
  daysInStage: number;
  flush: number; // 0 = first flush
  humidity: number;
  freshAir: number;
  quality: number; // 0-100, drops when care is missed
  // Hours today spent in bad conditions; judged when the day ends.
  dryHours: number;
  wetHours: number;
  stuffyHours: number;
  cleanliness: number; // 0-100, how clean the shelf around the kit is
  // A contamination spot that showed up overnight. Cut it out (Clean) that day, or it spreads.
  contamination: { type: string; spottedDay: number } | null;
  lostTo?: string; // which contaminant ruined it, when stage is 'lost'
  homemade?: boolean; // a bag you made yourself from straw and spawn (a bit more likely to get mold)
  openHours?: number; // hours out of the bag this flush, and how many of them it had the air it likes (game/gear.ts)
  suitHours?: number;
  rich?: boolean; // the tray was bedded with your own rich compost (bigger harvests)
}

export interface ContaminantConfig {
  name: string;
  cause: 'dirt' | 'wet';
  color: string;
  spotText: string;
  lostText: string;
  lesson: string;
}

export interface ContaminationConfig {
  cleanMinutes: number;
  dirtPerDay: number;
  overripeExtraDirt: number;
  chance: { base: number; fromDirt: number; perWetHour: number; sealedBagFactor: number; max: number };
  riskLevels: { medium: number; high: number };
  cutOutQualityCost: number;
  contaminants: Record<string, ContaminantConfig>;
}

export type Grade = 'A' | 'B' | 'C';

export interface Harvest {
  day: number;
  speciesId: string;
  grams: number;
  grade: Grade;
}

export interface LogEntry {
  day: number;
  text: string;
}

export interface BasketLot {
  day: number; // day it was picked
  speciesId: string;
  grams: number;
  grade: Grade;
  priceFactor?: number; // e.g. 1.25 for extra-blue oysters picked on a cool day; below 1 for a melting shaggy mane
  pickedAt?: number; // game minute it was picked, for mushrooms that melt (see src/game/melt.ts)
  team?: number; // the day your pickers picked it (the driver only takes these)
  wild?: boolean; // foraged, not grown: wild mushrooms sell, but never count toward orders (Andrew, 17 Dec)
}

export interface OrderConfig {
  id: string;
  from: string;
  speciesId: string;
  grams: number;
  minGrade: Grade;
  dueWeekday: string;
  minDays: number;
  payFactor: number;
  requires?: string;
  ask: string;
  thanks: string;
}

/** An order a townsperson has placed and is waiting for. */
export interface ActiveOrder {
  id: string;
  dueDay: number;
}

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  icon?: string; // a ui-icons picture (e.g. 'notebook') for items with no mushroom picture
  art?: string; // a picture of its own in public/assets/pixel (e.g. 'item-field-guide'); used before 'icon'
  hideWhenOwned?: boolean; // leaves the shop lists once owned (the second shelf spot, which new games start with)
  kind: 'kit' | 'gear' | 'slot' | 'guide' | 'spawn' | 'feed'; // feed: pig feed, bought by the scoop. spawn: grain spawn for home-made bags, sold like kits
  speciesId?: string;
  humidityDropFactor?: number;
  addsSpots?: number; // shelf spots a 'slot' item adds
  alsoRooms?: string[]; // a 'slot' item that opens more than one rack adds 'addsSpots' to each of these too (the mine gallery)
  requires?: string; // id of an item you must own before you can buy this one
  hideUntilRequired?: boolean; // stays off the shelf until then, instead of showing as locked (crops from the lab)
  alsoRequires?: string[]; // more items you must own first (climate systems need the shed fixed up, 20 Dec)
  afterGrowers?: boolean; // only shops it once your first made-up mushroom is picked
  perExtraRoom?: number; // automation covers only its own space; each other space in 'rooms' is an add-on at this price (20 Dec)
  addOnFor?: string; // set by the game on those add-ons: the space (room id) it fits the gear to
  // Gear that does a care job by itself: keeps the meter this far above the species' good line.
  autoHumidity?: { aboveGoodMin: number };
  autoFreshAir?: { turnOnBelow: number; fillTo: number; humidityCost: number };
  room?: string; // which grow space it belongs to (see src/data/rooms.json); shelf if not set
  rooms?: string[]; // every space its effect works in, when that's more than its own room
  soldAt?: string; // a building ('shed', 'loft', 'logyard', 'barn', 'cannery'): bought on the map. Items without it are sold at the store and the co-op
  buildDays?: number; // a crew has to build it: how many nights until it's yours (30 Dec)
  grows?: string; // the shed it puts up or makes bigger (its id in the yard, see game/yard.ts)
  townLevel?: number; // the town its building is in must have grown to at least this level before you can buy it (the town comes from its room)
  moldFactor?: number; // multiplies the chance of mold in its spaces
  requiresCertificate?: boolean; // only sold to growers with the Hollis Bend food-safety certificate
  description: string;
}

export interface RoomConfig {
  name: string;
  short: string;
  town?: string; // which town it's in ('home' = the cabin's land, 'saltmere', 'fernhollow', 'hollisbend')
  place?: string; // its name in a sentence, e.g. 'the net loft'
  baseSpots: number;
  cols: number;
  dryFactor: number;
  cleanMinutes: number;
  harvestFactor?: number; // every harvest here is this many times bigger (the cabin shelves and tents; 1 = normal)
  onlyGrows?: string[]; // the only mushrooms that will grow here (the mine: enoki and nameko)
  steadyF?: number; // weather never reaches this space: it stays this warm, and air and damp change at the everyday rate (the mine)
  warmthF?: number; // degrees F this space runs warmer than the weather outside (the barn), for heat bonuses
  spread?: { mode: 'neighbours' | 'room'; neighbourChance: number; fromRuinedChance: number; sealedFactor: number; warning: string };
}

export interface EconomyConfig {
  startingMoney: number;
  startingKits: number;
  storeKitsAfterHomemade?: number; // store kits open once you've started this many home-made bags (20 Dec)
  prices: Record<string, { perHundredGrams: number }>;
  gradeMultiplier: Record<Grade, number>;
  market: { name: string; openHour: number; closeHour: number; vendorLines: string[] };
  store: { name: string; openHour: number; closeHour: number };
  shop: ShopItem[];
  oddJobs: { hours: number; payMin: number; payMax: number; perDay: number; jobs: OddJob[] };
  fastTravelMinutes: number;
}

export interface DayWeather {
  day: number;
  type: string; // sunny, cloudy, foggy, rainy, windy (see src/data/weather.json)
  tempF: number;
  humidity: number; // outdoor humidity, %
  wind: string; // calm, breezy, windy
}

/** Where a shed stands: the square of its left post, and how many racks were added on each side. */
export interface ShedPlace { id: string; x: number; y: number; left: number; right: number; order?: ('left' | 'right')[] }
/** A job for the building crew: a new building, one more rack, or a move. 'done' is the morning it's ready. */
export interface YardWork { what: 'shed' | 'rack' | 'move'; id: string; item?: string; side?: 'left' | 'right'; x?: number; y?: number; done: number }

export interface GameState {
  version: 1;
  day: number;
  clockSpeed?: number; // fast forward, percent of normal speed; unset = normal
  minutes: number; // time of day, minutes since midnight
  grows: (Grow | null)[]; // one entry per bag spot; null = empty spot
  spotRooms?: string[]; // which grow space each spot is in (same order as grows); all 'shelf' in older saves
  room?: string; // the grow space on screen
  gearLevels?: Record<string, { air?: 'off' | 'low' | 'high'; damp?: 'off' | 'low' | 'high' }>; // per grow space; left out = normal
  inside?: 'cabin' | 'shed' | 'shedb' | 'shedc' | 'shedd' | 'loft' | 'logyard' | 'barn' | 'mine'; // the building you walked into; Go outside always leaves through its door
  outside?: [number, number]; // the map square you're standing on while you're out; unset indoors
  selected: number; // which shelf spot the care buttons act on
  kitStock: Record<string, number>; // unopened grow kits waiting in the cupboard, per species
  money: number;
  basket: BasketLot[]; // harvested mushrooms waiting to be sold
  owned: string[]; // shop upgrades bought (gear and shelf spots)
  visited: string[]; // places reached on foot at least once (unlocks fast travel)
  totalEarned: number;
  yard?: { plots: string[]; sheds: ShedPlace[]; pigbarn?: { x: number; y: number }; work: YardWork[]; newsDay?: number; opened?: string[] }; // your land (game/yard.ts); unset in saves from before it
  lamps?: string[]; // Port Bellows street lamps you've paid to fix (game/lamps.ts)
  company?: string; // the name of your business, chosen in the ledger (30 Dec)
  /** Your uncle's ledger: pages found, pages waiting to be read, and whether the opening is still to come (game/ledger.ts). */
  ledger?: { found: string[]; unread: string[]; opening?: boolean; readAt?: number; threads?: boolean };
  oddJobDay?: number; // the day of the last odd job
  oddJobsToday?: number;
  forecast: DayWeather[]; // today first, then the next 6 days
  yesterdayWeather?: string; // what yesterday's weather was (morels come up the morning after rain)
  harvests: Harvest[];
  journal: Record<string, { timesHarvested: number; bestGrade: Grade }>;
  kitsLost?: number;
  // Foraging (see src/game/forage.ts). Optional so older saves still load.
  forage?: { day: number; spots: [number, number][]; headSpots?: [number, number][]; mossSpots?: [number, number][]; zoneSpots?: Record<string, [number, number][]>; sinceUncommon: number; sinceRare: number; fairLuck?: Record<string, number> }; // fairLuck: picks in each patch without its made-up mushroom
  finds?: { id: string; grams: number; day: number; misses?: number; grade?: Grade }[]; // grade: truffles keep theirs until Wren has looked // picked in the woods, waiting for the expert
  news?: string[]; // things that happened while the clock ran (e.g. shaggy manes melting), shown on the next screen update
  found?: Record<string, number>; // confirmed wild finds per species (the collection journal)
  wrenVisits?: Record<string, number>; // times you've brought each wild species to Wren (several in one visit count once)
  selfIds?: string[]; // wild species you identified yourself with the field guide (3 earn Wren's letter, Andrew 20 Dec)
  recognized?: Record<string, boolean>; // wild species you solved the ID puzzle for: later finds go straight to the basket
  stall?: { day: number; sign?: boolean; jar?: boolean; signSold?: Record<string, number> }; // today's buys at the visiting stall (see src/game/stall.ts)
  // Orders from townsfolk (see src/game/orders.ts). Optional so older saves still load.
  order?: ActiveOrder | null;
  ordersDone?: string[]; // ids of orders delivered or missed, in order
  nextOrderDay?: number; // no new order before this day
  // Coast towns (see src/game/towns.ts). Optional so older saves still load.
  demand?: Record<string, { day: number; left: Record<string, number> }>; // grams each market still buys at full price, as of 'day'
  surge?: { day: number; market: 'port_bellows' | 'saltmere' | 'fernhollow' | 'hollisbend' | 'cinderridge'; speciesId: string; factor: number }; // today's demand spike, if any
  catchUpSeen?: Record<string, number>; // each town's catch-up price at the last morning report, so a change is announced once
  towns?: { saltmere?: { trial?: boolean; permit?: boolean; weeklyDue?: number; weeklyDone?: number }; fernhollow?: { letter?: boolean; member?: boolean; standing?: number }; hollisbend?: { booked?: number; certified?: boolean; contract?: GrocerContract; contractOffer?: ContractOffer; contractOffered?: boolean; barnAsked?: boolean; contractStreak?: number; contractsDone?: number; audit?: Audit }; cinderridge?: { asked?: boolean; supplier?: boolean; audit?: Audit; licence?: Licence; mineLease?: boolean; menu?: MenuState } }; // fernhollow: Wren's letter, co-op membership, standing (co-op rank points, fading daily). weeklyDue: day Tess's chestnut order is due; weeklyDone: how many filled
  // The old cannery (see src/game/cannery.ts). Optional so older saves still load.
  cannery?: { batches: Record<string, { recipeId: string; grade: Grade; readyDay: number; damp?: boolean }> }; // per station id
  pantry?: { recipeId: string; grade: Grade; count: number }[]; // finished products waiting to be sold
  apothecary?: { week: number; sold: Record<string, number> }; // products sold at full price this week
  // Staff you've hired (see src/game/staff.ts). Optional so older saves still load.
  staff?: { id: string; place: string; daysWorked: number; off?: boolean }[];
  staffPortobello?: boolean; // barn pickers wait for cremini to open into portobellos (default: pick them as cremini)
  // Wandering townsfolk (see src/game/townsfolk.ts): who you've talked to today, so each person gives one hint a day. Optional so older saves still load.
  talked?: { day: number; ids: string[] };
  // The new-player guide (see src/game/guide.ts). Saves from before it existed get one when they load (see seed() in guide.ts).
  // tour: the first-bag tour (src/game/bagTour.ts). Only games started since it was built have it.
  guide?: { done: string[]; off?: boolean; tour?: 'waiting' | 'on' | 'done'; log?: { id: string; day: number }[] }; // log: every card shown, for the Mycopedia's Journey tab
  // Home-made bags (see src/game/homemade.ts). Optional so older saves still load.
  supplies?: { straw: number; strawBags: number; heap: number; heapTurned?: boolean; coffee?: number; compost: number; spawn: Record<string, number>; compostSold?: { day: number; dell: number; coop: number } };
  // Goals, badges, streaks and town levels (see src/game/stats.ts and src/game/goals.ts). Optional so older saves still load.
  stats?: Stats;
  homemadeStarted?: number; // home-made bags started so far; store kits open after a few (20 Dec). Missing in older saves = kits already open
  boxed?: string[]; // automation bought but not installed yet (26 Dec): it does nothing until you tap Install in its room. Missing = all installed
  gearPerRoom?: boolean; // automation is bought per space (20 Dec); older saves get add-ons for the spaces they already had
  // Hen of the woods at the Hollis Bend oak (see src/game/oak.ts): the first 28-day cycle it can show up in, and the last cycle you picked it.
  oak?: { firstCycle?: number; pickedCycle?: number };
  roadsOpened?: string[]; // locked roads whose key you've got (see src/game/roads.ts), so each opening is announced once
  land?: LandState; // growers, driver, and manager: the farm that runs itself (src/game/land.ts)
  deepCleanDay?: number; // the audit day a paid deep clean is booked for (see src/game/deepClean.ts)
  auditNoteDay?: number; // the last morning an audit notice was given (a long sleep stops there so you see it)
  cave?: CaveState; // clues, puzzles, and what grows in the deep chamber (src/game/fantastic.ts)
  islandSighted?: number; // the day all five made-up mushrooms had been grown, and the island appeared
  truffles?: TruffleState; // the groves, the home barn and your truffle pigs (src/game/truffles.ts)
  harbour?: HarbourState; // Saltmere coming back to life (src/game/harbour.ts)
  lab?: Record<string, LabProject>; // the mushroom lab's projects, by species (src/game/lab.ts)
  island?: IslandState; // Hush Island, once you've rowed out there (src/game/island.ts)
  mapRows?: number; // how tall the map was when forage spots were placed (the map grew north on 17 Dec)
  deepChamberOpen?: boolean; // Bea's signature menu broke through to the deep chamber (src/game/signature.ts)
  log: LogEntry[]; // newest first
}

/** The farm that runs itself (Q-81): see src/game/land.ts. */
export interface LandState {
  orders: Record<string, string>; // standing order per rack (room id -> mushroom); no entry = you run that rack
  driverOpen?: boolean; // every place has had a grower, so the shops are watching
  stocked: string[]; // towns whose shop you've filled yourself since then
  driver?: string; // the hired driver
  delivered?: boolean; // the driver has made a first delivery
  keep: string[]; // mushrooms the driver leaves for you
  manager?: string; // the worker you made manager
  toured?: boolean; // ...and have walked round every place
  tour?: { day: number; places: string[] };
  days: number; // days the farm has run itself
  profits: number[]; // shop sales minus wages and supplies on the last few of those days
  missing: string[]; // why the last day didn't count
  boat?: boolean; // the old boat is repaired
}

/** Tess's harbour plan: the jobs you pay for, Pink Night, and the harbour festivals. */
export interface HarbourState {
  jobs: Partial<Record<string, { paid?: boolean; given?: number; doneDay?: number }>>; // given = grams of pinks so far; doneDay = the morning it's finished
  nights: number; // Pink Nights hosted
  full: number; // nights when every table loved it
  lastNight?: number; // the day of the last one you hosted
  evening?: boolean; // you've sold fresh pinks at the evening market
  book?: { day: number; guests: number[] }; // who has booked (places in the 'wishes' list in harbour.json)
  festivals: number; // festivals paid for
  festival?: { from: number; until: number }; // the latest one
  festivalNights?: number; // Pink Nights hosted when it was paid for
}

/** One of Wren's projects: a new mushroom from the island on its way to being a crop. */
export interface LabProject {
  readyDay?: number; // the morning the study is (or was) finished
  buyers?: boolean; // you've paid to launch it: Saltmere and the co-op buy it
  plateDue?: number; // the day Tess's next plate is due
  plateFrom?: number; // the first day she takes it (one plate a week, however much you grow)
  plates?: number; // plates delivered
  fresh?: number; // grams sold on the day they were picked
}

/** A mushroom growing in the island's ground. Squares are numbered along the rows of the map in island.json. */
export interface IslandPatch {
  id: string; // which starter
  squares: number[]; // ground its threads hold, the planted square first
  far: number[]; // how far each of those is from the planted square
  eaten?: number; // squares it ate that the Hush has since taken
}

/** A new mushroom being raised on the island, to carry home to the lab. */
export interface IslandFind {
  id: string;
  stage: number; // stages of care done
  need: number; // stages it takes where it was settled
  at?: number; // the square it's settled on (none: you're carrying it)
  fed?: boolean; // it got what it asked for today
  picked?: boolean; // fully grown and in your pack
  home?: boolean; // carried back to the mainland
}

export interface IslandState {
  here: boolean; // you're on the island now (the game opens there)
  day: number;
  x: number;
  y: number;
  starters: Record<string, number>;
  live: number[]; // squares of living ground
  safe: number[]; // living ground the Hush can't touch: what you had when a knot last woke
  stones: number[]; // squares ringed with stones
  ground: Record<number, string>; // squares whose ground has changed from the map's
  effort: number; // work left in you today
  watered: number[]; // squares of patches given water today
  wokeDay: number; // the day a knot last woke (the Hush gathers from then)
  patches: IslandPatch[];
  fruit: { id: string; at: number; n: number }[]; // mushrooms waiting to be picked, and the starters each gives
  woken: string[]; // knots awake
  finds?: IslandFind[]; // new mushrooms, in the order the knots gave them to you
  seen: string[]; // notes already shown ('arrive', 'camp')
  perNight?: number; // what the farm pays for each night of this trip, fixed when you land
  away: number; // nights since you last left the mainland
  crateDay: number; // the last day the supply boat came
  home?: string[]; // starters you've learned to grow in the lab at home, so you can plant them here too
  broughtDay?: number; // the mainland day you last rowed those over
  load?: Record<string, number>; // the mix of starters you asked the supply boat for
  nightsTaken?: number; // how many nights it took to wake the whole shore
  trip?: number; // which part of the island you're waking: 1 the shore (none = 1), 2 the high meadow
  tripDay?: number; // the day this trip started
  springs?: number[]; // springs you've opened, in the dry meadow
  rows?: number; // how many rows the map had when this was saved (older saves are moved down to fit)
}

/** Bea's signature menu (stage 3): see src/game/signature.ts. */
export interface MenuState {
  done?: boolean; // the signature delivery is made: you're on the menu
  order?: { menu: number; dueDay: number }; // this week's tasting menu (an index into signature.json 'menus')
  count?: number; // weekly orders offered so far (the menus take turns)
  streak?: number;
  oil?: { week: number; sold: number }; // truffle oil Bea bought this week
  auctionDay?: number;
  best?: number; // your record auction price
}

/** The county restaurant licence Bea asks for: three announced inspections (src/game/towns.ts). */
export interface Licence {
  paid?: boolean; // the fee is paid once; a failed series is booked again for free
  visits?: number[]; // the days of the inspections still to come
  warned?: number; // the visit day whose heads-up has been given
  retryDay?: number; // after a failed visit: the first day you can book again
  passed?: boolean; // licensed for good
}

/** One made-up mushroom growing in the deep chamber. */
export interface CaveGrow {
  id: string;
  planted: number;
  ripeDay: number;
  quality: number; // 0-100, drops when Doug's knocks go unanswered
  peeks?: number; // times you've peeked at Grumpus
  knock?: { signal: string; until: number }; // Doug is asking for something, until the end of this day
  wakeHour?: number; // the hour Puffball McGee starts doubling on his day
}

/** The deep chamber: what you know and what's growing (src/game/fantastic.ts). */
export interface CaveState {
  clues: Record<string, number>; // clue id: the day you got it
  misses: Record<string, number>; // wrong answers per puzzle
  seeds?: Record<string, number>; // which version of each puzzle this game has (made the first time it's opened)
  stage?: Record<string, number>; // how far you are in a puzzle with several parts
  hints?: Record<string, number>; // how many of Wren's hints you've had, per puzzle
  weights?: number[]; // the weights you've written down for the Captain's crates (0 is nothing yet)
  solved: string[];
  spots: (CaveGrow | null)[]; // the stone shelves, then Mother Mossy's nook
  harvested: Record<string, number>; // times each kind has been picked
  guestUntil?: number; // a famous guest at the lodge: Bea pays more through this day
  newsDay?: number; // the last morning with chamber news
}

export interface TruffleSpot { x: number; y: number; species?: string; day?: number; dugUntil?: number } // species: a ripe truffle, and the day it ripened

export interface Pig {
  id: number;
  name: string;
  place: string; // 'barn' or a grove id
  arrivesDay: number;
  trained: number; // training days done
  lastTrained?: number;
  fedDay?: number;
  move?: { to: string; day: number }; // waiting for Dell's trailer
  hunts?: { day: number; finds: number };
  rested?: boolean; // has slept at home, waiting to reach a pen
  restedUntil?: number; // last day of the rested bonus
}

export interface TruffleState {
  seen?: boolean; // you've walked into a grove
  spots?: Partial<Record<'firpasture' | 'orchard', TruffleSpot[]>>;
  barn?: number; // level of the home barn (0 = not built)
  feed?: number; // scoops of pig feed in the bin at home
  pigs?: Pig[];
  pens?: ('firpasture' | 'orchard')[];
  trough?: Partial<Record<'firpasture' | 'orchard', number>>;
  raked?: number;
  pigFinds?: number;
  white?: boolean; // you've dug a white truffle
  named?: boolean; // you've picked a pig's name
}

/** Gus's weekly contract at the Hollis Bend grocer: so many crates of one mushroom by Saturday. */
/** What Gus offers before you've picked: any one of these mushrooms, by the crate. */
export interface ContractOffer {
  speciesIds: string[];
  crates: number;
}

export interface GrocerContract {
  speciesId: string;
  crates: number;
  dueDay: number;
}

/** Counters for goals and badges. Old saves start at zero, except what the save already knew (harvests, money earned, finds). */
/** A buyer's food-safety audit clock (Gus at Hollis Bend, Bea at the lodge): see src/game/towns.ts and towns.json 'audits'. */
export interface Audit {
  next: number; // the day the auditor visits
  banUntil?: number; // after a failed audit: the buyer won't buy until this day
  warned?: boolean; // this audit's heads-up has been given
  passed?: number; // audits passed so far
}

export interface Stats {
  grownGrams: number; // grams harvested from your own kits
  gradeA: number; // grade A harvests
  wildPicked: number; // wild mushrooms picked
  ordersFilled: number; // orders delivered (Marge, Tess, grocer contracts)
  market: { cur: number; best: number; last: number }; // days in a row with a sale; 'last' = day of the latest sale
  clean: { cur: number; best: number }; // days in a row with no mold anywhere
  soldToday: { day: number; amount: number }; // money from markets and the grocer today
  bestDay: number; // most money from markets and the grocer in one day
  claimed: Record<string, number>; // goal tiers collected, per track
  seen: Record<string, number>; // goal tiers already announced, per track
  badges: string[]; // badge ids earned
  townXp: Record<string, number>; // money earned selling in each market town, plus orders delivered there
  firstFantasticalHarvest?: number; // the day you first picked a made-up mushroom in the deep chamber
  pending: string[]; // banners waiting to be shown (goal reached, new badge, town level up)
}

// ---------- Chore mini-games (Andrew, 17 Dec: easy, low-focus, but more than one button press) ----------

/** One small game inside a chore. See the note at the top of src/data/activities.json. */
export interface ChoreStep {
  type: 'wipe' | 'carry' | 'tap';
  say: string; // the instruction shown to the player
  item: string; // picture name (src/ui/choreArt.ts)
  target?: string; // what things are carried to, or what is wiped
  count: number;
  hits?: number; // taps needed per thing ('tap' only)
}

export interface OddJob {
  title: string;
  result: string;
  steps: ChoreStep[];
}
