// The mushroom lab in Port Bellows: new mushrooms raised on Hush Island are carried home here, studied, and turned
// into crops of your own. All words and numbers are in src/data/lab.json. Nothing about drawing here.
import labData from '../data/lab.json';
import { shopItem } from './economy';
import { log, onMorning } from './growLogic';
import { speciesName } from './forage';
import { fresh } from './melt';
import { countsForOrder, dueDayFor, orderPay, orderText } from './orders';
import { recordOrder } from './stats';
import { addTownXp } from './townLevels';
import type { BasketLot, GameState, LabProject, OrderConfig } from './types';

interface ProjectConfig {
  id: string;
  soon?: boolean; // not built yet
  study: { cost: number; grams: number; kinds: string[]; kindsText: string };
  learn: { item: string; kits: number };
  buyers: { cost: number };
  freshGoal: number;
  plate: Omit<OrderConfig, 'id' | 'from'> & { missed: string };
}
export const LAB = labData as unknown as { title: string; hello: string; projects: ProjectConfig[]; words: Record<string, string> };

/** Fills the {gaps} in a line from lab.json. */
export function W(key: string, fill: Record<string, string | number> = {}): string {
  return LAB.words[key].replace(/\{(\w+)\}/g, (_, k: string) => String(fill[k] ?? ''));
}
const kilos = (g: number) => (g >= 1000 ? `${(g / 1000).toFixed(g % 1000 ? 1 : 0)} kg` : `${g} g`);

/** Where a project has got to. 'away' = its mushroom isn't home from the island yet. */
export type LabStage = 'away' | 'study' | 'studying' | 'learn' | 'grow' | 'buyers' | 'deliver' | 'done';

const state = (s: GameState, id: string): LabProject => ((s.lab ??= {})[id] ??= {});
const home = (s: GameState, id: string) => !!s.island?.finds?.some((f) => f.id === id && f.home);

/** Wren opens the lab the day you first bring something home from the island. */
export const labOpen = (s: GameState) => LAB.projects.some((p) => home(s, p.id));

export function stage(s: GameState, p: ProjectConfig): LabStage {
  const l = s.lab?.[p.id];
  if (!home(s, p.id)) return 'away';
  if (l?.readyDay === undefined) return 'study';
  if (s.day < l.readyDay) return 'studying';
  if (!s.owned.includes(p.learn.item)) return 'learn';
  if (s.journal[p.id]?.bestGrade !== 'A') return 'grow';
  if (!l.buyers) return 'buyers';
  return l.plates ? 'done' : 'deliver';
}

/** The project on Wren's bench: the first one that isn't finished, or the last one that is. */
export function onBench(s: GameState): ProjectConfig {
  const ready = LAB.projects.filter((p) => !p.soon && home(s, p.id));
  return ready.find((p) => stage(s, p) !== 'done') ?? ready[ready.length - 1] ?? LAB.projects[0];
}

/** What comes after it, in words. */
export function nextUp(s: GameState): string {
  const next = LAB.projects.find((p) => p.soon);
  return next && home(s, next.id) ? W('next', { name: speciesName(next.id).toLowerCase() }) : W('nextAway');
}

const studyLots = (s: GameState, p: ProjectConfig) => s.basket.filter((l) => !l.wild && p.study.kinds.includes(l.speciesId));
export const studyGrams = (s: GameState, p: ProjectConfig) => studyLots(s, p).reduce((n, l) => n + l.grams, 0);

/** The three steps as a checklist, and what Wren says about the one you're on. */
export function benchText(s: GameState, p: ProjectConfig): { steps: { text: string; done: boolean }[]; says: string } {
  const at = stage(s, p), l = s.lab?.[p.id];
  const order: LabStage[] = ['study', 'studying', 'learn', 'grow', 'buyers', 'deliver', 'done'];
  const past = (x: LabStage) => order.indexOf(at) > order.indexOf(x);
  const study = { cost: p.study.cost.toLocaleString('en-US'), kg: kilos(p.study.grams), kinds: p.study.kindsText };
  const says = at === 'study' ? W('study', { ...study, have: kilos(studyGrams(s, p)) })
    : at === 'learn' ? W('learn', { kits: p.learn.kits })
    : at === 'done' ? W('done', { day: p.plate.dueWeekday })
    : W(at === 'away' ? 'nextAway' : at);
  const sold = l?.fresh ?? 0;
  const goal = !l?.buyers ? '' : `\n\n${sold >= p.freshGoal ? W('goalDone', { n: kilos(sold) }) : W('goal', { n: kilos(sold), of: kilos(p.freshGoal) })}`;
  return {
    steps: [
      { text: W('studyStep', study), done: past('studying') },
      { text: W('learnStep', { cost: (shopItem(p.learn.item)?.price ?? 0).toLocaleString('en-US') }), done: past('grow') },
      { text: W('buyersStep', { cost: p.buyers.cost.toLocaleString('en-US') }), done: past('deliver') },
    ],
    says: says + goal,
  };
}

/** The button for the step you're on: its label, what's still missing (if anything), and what it does. */
export function nextAction(s: GameState, p: ProjectConfig): { label: string; missing?: string; go: () => string } | undefined {
  const at = stage(s, p);
  const cash = (cost: number) => (s.money < cost ? `$${(cost - s.money).toLocaleString('en-US')} more` : '');
  const short = (...list: string[]) => { const need = list.filter(Boolean).join(' and '); return need ? W('short', { need }) : undefined; };
  if (at === 'study') {
    const lack = p.study.grams - studyGrams(s, p);
    return { label: W('studyGo'), missing: short(cash(p.study.cost), lack > 0 ? `${kilos(lack)} more of ${p.study.kindsText}` : ''), go: () => study(s, p) };
  }
  if (at === 'learn') {
    const cost = shopItem(p.learn.item)!.price;
    return { label: W('learnGo', { cost: cost.toLocaleString('en-US') }), missing: short(cash(cost)), go: () => learn(s, p) };
  }
  if (at === 'buyers') return { label: W('buyersGo', { cost: p.buyers.cost.toLocaleString('en-US') }), missing: short(cash(p.buyers.cost)), go: () => launch(s, p) };
  return undefined;
}

const spend = (s: GameState, cost: number) => { s.money -= cost; };
const say = (s: GameState, line: string) => { log(s, line); return line; };

/** Takes mushrooms out of the basket, worst grades first when nobody minds. */
function takeOut(s: GameState, lots: BasketLot[], grams: number) {
  let need = grams;
  for (const lot of lots) {
    const take = Math.min(need, lot.grams);
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
}

function study(s: GameState, p: ProjectConfig): string {
  if (stage(s, p) !== 'study' || nextAction(s, p)?.missing) return '';
  spend(s, p.study.cost);
  takeOut(s, studyLots(s, p).sort((a, b) => b.grade.localeCompare(a.grade)), p.study.grams);
  state(s, p.id).readyDay = s.day + 1;
  return say(s, W('studied'));
}

function learn(s: GameState, p: ProjectConfig): string {
  if (stage(s, p) !== 'learn' || nextAction(s, p)?.missing) return '';
  spend(s, shopItem(p.learn.item)!.price);
  s.owned.push(p.learn.item);
  s.kitStock[p.id] = (s.kitStock[p.id] ?? 0) + p.learn.kits;
  return say(s, W('learned', { kits: p.learn.kits }));
}

function launch(s: GameState, p: ProjectConfig): string {
  if (stage(s, p) !== 'buyers' || nextAction(s, p)?.missing) return '';
  spend(s, p.buyers.cost);
  const l = state(s, p.id);
  l.buyers = true;
  l.plateDue = dueDayFor(s.day, plateConfig(p));
  return say(s, W('launched', { day: p.plate.dueWeekday }));
}

// ---------- Tess's weekly plate ----------

const plateConfig = (p: ProjectConfig): OrderConfig => ({ ...p.plate, id: `plate_${p.id}`, from: 'Tess' });

/** Tess's open order for a lab mushroom, if there is one. */
export function plate(s: GameState): { p: ProjectConfig; cfg: OrderConfig; dueDay: number } | undefined {
  const p = LAB.projects.find((q) => s.lab?.[q.id]?.plateDue !== undefined && s.day >= (s.lab[q.id].plateFrom ?? 0));
  return p && { p, cfg: plateConfig(p), dueDay: s.lab![p.id].plateDue! };
}

/** Visiting the café: a plate you missed is let go (it costs nothing), and Tess asks for the next. Returns what she says. */
export function plateCheck(s: GameState): string | undefined {
  const now = plate(s);
  if (!now || s.day <= now.dueDay) return undefined;
  const l = state(s, now.p.id);
  l.plateDue = dueDayFor(s.day, now.cfg);
  return now.p.plate.missed;
}

const plateLots = (s: GameState, cfg: OrderConfig) => s.basket.filter((l) => countsForOrder(l, cfg) && fresh(s, l));
export const plateGrams = (s: GameState, cfg: OrderConfig) => plateLots(s, cfg).reduce((n, l) => n + l.grams, 0);

export function plateText(s: GameState): string {
  const now = plate(s);
  return now ? W('plate', { text: orderText(s, now.cfg, now.dueDay), n: plateGrams(s, now.cfg) }) : '';
}

export function deliverPlate(s: GameState): string {
  const now = plate(s);
  if (!now) return '';
  const { p, cfg } = now, have = plateGrams(s, cfg);
  if (have < cfg.grams) return W('plateShort', { grams: cfg.grams, n: have });
  takeOut(s, plateLots(s, cfg).sort((a, b) => a.grade.localeCompare(b.grade)), cfg.grams);
  const pay = orderPay(cfg);
  s.money += pay;
  s.totalEarned += pay;
  const l = state(s, p.id);
  l.plates = (l.plates ?? 0) + 1;
  l.fresh = (l.fresh ?? 0) + cfg.grams;
  // The next one opens once this week's day has passed
  l.plateFrom = now.dueDay + 1;
  l.plateDue = dueDayFor(l.plateFrom, cfg);
  recordOrder(s);
  log(s, `You delivered Tess's ${speciesName(p.id).toLowerCase()} for $${pay}.`);
  const grew = addTownXp(s, 'saltmere', pay);
  return `${cfg.thanks} (+$${pay})${grew ? ' ' + grew : ''}`;
}

// ---------- Mornings ----------

onMorning((s) => LAB.projects.filter((p) => !p.soon && s.lab?.[p.id]?.readyDay === s.day).map(() => W('morning')));
