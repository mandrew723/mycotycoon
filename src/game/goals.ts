// Goals, ribbons and badges (build brief step 4, Andrew 19 Dec): long goals from day 1 that keep going forever,
// and a collection of badges for milestones. Words and numbers are in src/data/goals.json. Nothing about drawing here.
import goalsData from '../data/goals.json';
import { log, onMorning, supplies } from './growLogic';
import { FORAGE, findConfig } from './forage';
import { auctionBest, onTheMenu } from './signature';
import { auditsPassed, contractStreak, lodgeSupplier, speciesFound } from './towns';
import { townLevel } from './townLevels';
import { CAVE_IDS } from './fantastic';
import { celebrate, marketRunNow, stats } from './stats';
import { built, type JobId } from './harbour';
import type { GameState } from './types';

interface Reward { money?: number; kits?: Record<string, number>; spawn?: Record<string, number>; straw?: number; badge?: string }
interface TrackConfig { id: string; name: string; counts: string; unit: 'kg' | 'money' | 'days' | 'count'; ask: string; endless?: boolean; tiers: { target: number | 'all'; reward: Reward }[] }
interface BadgeConfig { id: string; name: string; about: string; when: Record<string, string | number | boolean>; hidden?: boolean }
interface GoalsConfig {
  chime: boolean;
  ribbons: string[];
  reachedText: string;
  badgeText: string;
  more: { target: number; reward: number };
  tracks: TrackConfig[];
  badges: BadgeConfig[];
}

export const GOALS = goalsData as unknown as GoalsConfig;

/** How many different wild mushrooms there are to find (the Field guide's "all"). */
const ALL_WILD = FORAGE.finds.filter((f) => f.onlyAt !== 'grove').length; // truffles are their own hunt

/** The number a track counts, right now. */
export function trackValue(s: GameState, t: TrackConfig): number {
  const st = stats(s);
  switch (t.counts) {
    case 'grownGrams': return st.grownGrams;
    case 'gradeA': return st.gradeA;
    case 'earned': return s.totalEarned;
    case 'marketRun': return st.market.best;
    case 'wildPicked': return st.wildPicked;
    case 'speciesFound': return speciesFound(s) - Object.keys(s.found ?? {}).filter((id) => findConfig(id)?.onlyAt === 'grove').length;
    case 'ordersFilled': return st.ordersFilled;
    case 'cleanRun': return st.clean.best;
    default: return 0;
  }
}

/** Tier n of a track (0 = first): its target and reward. Past the written tiers it doubles, forever (unless the track ends). */
export function tier(t: TrackConfig, n: number): { target: number; reward: Reward } | undefined {
  const written = t.tiers[n];
  const num = (x: number | 'all') => (x === 'all' ? ALL_WILD : x);
  if (written) return { target: num(written.target), reward: written.reward };
  if (t.endless === false) return undefined;
  const last = t.tiers[t.tiers.length - 1];
  const k = n - (t.tiers.length - 1);
  return { target: Math.round(num(last.target) * GOALS.more.target ** k), reward: { money: Math.round((last.reward.money ?? 0) * GOALS.more.reward ** k) } };
}

/** How many tiers of a track are reached. */
export function tiersReached(s: GameState, t: TrackConfig): number {
  const v = trackValue(s, t);
  let n = 0;
  for (let next = tier(t, n); next && v >= next.target && n < 60; next = tier(t, ++n));
  return n;
}

/** "Bronze", "Silver", "Gold", then "Gold ×2", "Gold ×3"... for tier n (0 = first). */
export function ribbonName(n: number): string {
  const r = GOALS.ribbons;
  return n < r.length ? r[n] : `${r[r.length - 1]} ×${n - r.length + 2}`;
}

/** A number in a track's unit: "25 kg", "$1,000", "7 days", "50". */
export function amountText(t: TrackConfig, v: number): string {
  if (t.unit === 'kg') return v >= 1000 ? `${+(v / 1000).toFixed(1)} kg` : `${Math.round(v)} g`;
  if (t.unit === 'money') return `$${Math.round(v).toLocaleString('en-US')}`;
  if (t.unit === 'days') return `${v} day${v === 1 ? '' : 's'}`;
  return Math.round(v).toLocaleString('en-US');
}

/** A reward in words: "$150", "1 free pearl oyster kit", "3 bales of straw". */
export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.money) parts.push(`$${r.money.toLocaleString('en-US')}`);
  for (const [id, n] of Object.entries(r.kits ?? {})) parts.push(`${n} free ${id.replace(/_/g, ' ')} kit${n === 1 ? '' : 's'}`);
  for (const [id, n] of Object.entries(r.spawn ?? {})) parts.push(`${n} bag${n === 1 ? '' : 's'} of ${id.replace(/_/g, ' ')} spawn`);
  if (r.straw) parts.push(`${r.straw} bale${r.straw === 1 ? '' : 's'} of straw`);
  if (r.badge) parts.push(`the ${badge(r.badge)?.name ?? r.badge} badge`);
  return parts.join(' + ');
}

export interface GoalRow {
  id: string;
  name: string;
  ask: string; // "Harvest 25 kg you grew"
  progress: string; // "18.4 kg of 25 kg"
  fraction: number; // 0..1 toward the next target
  ribbon?: number; // best tier collected (0 = bronze), if any
  ribbonName?: string;
  collect?: { tier: number; reward: string }; // a reached tier waiting to be collected
  nextReward?: string; // what the next target pays
  streak?: string; // "Current run 4, best 9"
  done?: boolean; // a track that ends (the Field guide) is finished
}

/** Everything the Goals page shows, one row per track. */
export function goalRows(s: GameState): GoalRow[] {
  const st = stats(s);
  return GOALS.tracks.map((t) => {
    const v = trackValue(s, t);
    const claimed = st.claimed[t.id] ?? 0;
    const reached = tiersReached(s, t);
    const next = tier(t, reached);
    const prev = reached > 0 ? tier(t, reached - 1)!.target : 0;
    const waiting = claimed < reached ? tier(t, claimed)! : undefined;
    const row: GoalRow = {
      id: t.id,
      name: t.name,
      ask: next ? t.ask.replace('{target}', amountText(t, next.target)) : 'All done!',
      progress: next ? `${amountText(t, Math.min(v, next.target))} of ${amountText(t, next.target)}` : amountText(t, v),
      fraction: next ? Math.max(0, Math.min(1, (v - prev) / Math.max(1, next.target - prev))) : 1,
      done: !next,
      nextReward: next ? rewardText(next.reward) : undefined,
    };
    if (claimed > 0) {
      row.ribbon = claimed - 1;
      row.ribbonName = ribbonName(claimed - 1);
    }
    if (waiting) row.collect = { tier: claimed, reward: rewardText(waiting.reward) };
    // Streaks count the best run; the bar also says where the current run stands
    const now = t.counts === 'marketRun' ? marketRunNow(s) : t.counts === 'cleanRun' ? st.clean.cur : undefined;
    if (now !== undefined) {
      row.streak = `Current run ${now}, best ${v}`;
      row.progress = `best ${row.progress} · now ${now}`;
    }
    return row;
  });
}

/** How many goal rewards are waiting to be collected. */
export function rewardsWaiting(s: GameState): number {
  const st = stats(s);
  return GOALS.tracks.reduce((n, t) => n + Math.max(0, tiersReached(s, t) - (st.claimed[t.id] ?? 0)), 0);
}

/** Collect the next waiting reward of a track. Returns what happened. */
export function collect(s: GameState, trackId: string): string {
  const t = GOALS.tracks.find((x) => x.id === trackId);
  if (!t) return '';
  const st = stats(s);
  const claimed = st.claimed[t.id] ?? 0;
  if (claimed >= tiersReached(s, t)) return 'Nothing to collect yet.';
  const r = tier(t, claimed)!.reward;
  if (r.money) s.money += r.money; // a gift, not earnings: it doesn't count toward the Seller goal
  for (const [id, n] of Object.entries(r.kits ?? {})) s.kitStock[id] = (s.kitStock[id] ?? 0) + n;
  if (r.spawn || r.straw) {
    const sup = supplies(s);
    for (const [id, n] of Object.entries(r.spawn ?? {})) sup.spawn[id] = (sup.spawn[id] ?? 0) + n;
    sup.straw += r.straw ?? 0;
  }
  if (r.badge && !st.badges.includes(r.badge)) st.badges.push(r.badge);
  st.claimed[t.id] = claimed + 1;
  const msg = `${t.name}, ${ribbonName(claimed).toLowerCase()} ribbon: you got ${rewardText(r)}.`;
  log(s, `Goal reward collected. ${msg}`);
  return msg;
}

// ---------- Badges ----------

export function badge(id: string): BadgeConfig | undefined {
  return GOALS.badges.find((b) => b.id === id);
}

const RANK: Record<string, number> = { common: 0, uncommon: 1, rare: 2, special: 3 };

/** Is a badge's rule true right now? */
function badgeEarned(s: GameState, b: BadgeConfig): boolean {
  const w = b.when;
  const st = stats(s);
  const towns = s.towns;
  if (w.visited !== undefined) return s.visited.includes(String(w.visited));
  if (w.found !== undefined) return (s.found?.[String(w.found)] ?? 0) > 0;
  if (w.rarity !== undefined) return Object.keys(s.found ?? {}).some((id) => (s.found![id] ?? 0) > 0 && RANK[findConfig(id)?.rarity ?? 'common'] >= RANK[String(w.rarity)]);
  if (w.earned !== undefined) return s.totalEarned >= Number(w.earned);
  if (w.dayEarned !== undefined) return st.bestDay >= Number(w.dayEarned);
  if (w.owns !== undefined) return s.owned.includes(String(w.owns));
  if (w.certified) return !!towns?.hollisbend?.certified;
  if (w.member) return !!towns?.fernhollow?.member;
  if (w.permit) return !!towns?.saltmere?.permit;
  if (w.supplier) return lodgeSupplier(s);
  if (w.audit) return auditsPassed(s) > 0;
  if (w.madeOil) return (s.pantry ?? []).some((p) => p.recipeId === 'truffle_oil');
  if (w.signature) return onTheMenu(s);
  if (w.auction !== undefined) return auctionBest(s) >= Number(w.auction);
  if (w.truffle) return (s.truffles?.raked ?? 0) + (s.truffles?.pigFinds ?? 0) > 0;
  if (w.pigTruffle) return (s.truffles?.pigFinds ?? 0) > 0;
  if (w.whiteTruffle) return !!s.truffles?.white;
  if (w.pigNamed) return !!s.truffles?.named;
  if (w.grown !== undefined) return (s.cave?.harvested[String(w.grown)] ?? 0) > 0;
  if (w.allFantastic) return CAVE_IDS.every((id) => (s.cave?.harvested[id] ?? 0) > 0);
  if (w.island) return !!s.islandSighted;
  if (w.contractStreak !== undefined) return contractStreak(s) >= Number(w.contractStreak);
  if (w.pinkFresh !== undefined) return (s.lab?.pink_oyster?.fresh ?? 0) >= Number(w.pinkFresh);
  if (w.harbour !== undefined) return built(s, String(w.harbour) as JobId);
  if (w.fullHouse !== undefined) return (s.harbour?.full ?? 0) >= Number(w.fullHouse);
  if (w.festivals !== undefined) return (s.harbour?.festivals ?? 0) >= Number(w.festivals);
  if (w.townLevel !== undefined) return (['port_bellows', 'saltmere', 'fernhollow', 'hollisbend', 'cinderridge'] as const).some((t) => townLevel(s, t) >= Number(w.townLevel));
  return false; // { goal: ... } badges come only from goal rewards
}

export interface BadgeCard { id: string; name: string; about: string; earned: boolean; hidden: boolean }

/** The badge collection, in order, for the Badges page. */
export function badgeCards(s: GameState): BadgeCard[] {
  const have = stats(s).badges;
  return GOALS.badges.map((b) => {
    const earned = have.includes(b.id);
    return { id: b.id, name: earned || !b.hidden ? b.name : '???', about: earned || !b.hidden ? b.about : 'A secret. Keep exploring!', earned, hidden: !earned && !!b.hidden };
  });
}

// ---------- News: goals reached, badges earned ----------

/**
 * Checks for goals reached and badges earned since the last check, and returns every banner waiting to show
 * (including town levels and contract streaks queued elsewhere). Call it whenever the screen updates.
 */
export function takeNews(s: GameState): string[] {
  const st = stats(s);
  for (const t of GOALS.tracks) {
    const reached = tiersReached(s, t);
    const seen = st.seen[t.id] ?? 0;
    if (reached > seen) {
      const n = reached - 1;
      const line = GOALS.reachedText.replace('{goal}', `${t.name} (${amountText(t, tier(t, n)!.target)})`).replace('{ribbon}', ribbonName(n));
      log(s, line);
      celebrate(s, line);
      st.seen[t.id] = reached;
    }
  }
  for (const b of GOALS.badges) {
    if (st.badges.includes(b.id) || !badgeEarned(s, b)) continue;
    st.badges.push(b.id);
    const line = GOALS.badgeText.replace('{badge}', b.name);
    log(s, `${line} ${b.about}`);
    celebrate(s, line);
  }
  const out = st.pending;
  st.pending = [];
  return out;
}

/** Marks every goal and badge already reached as seen, so no banners pop up for them. */
export function markReached(s: GameState) {
  const st = stats(s);
  for (const t of GOALS.tracks) st.seen[t.id] = tiersReached(s, t);
  for (const b of GOALS.badges) if (!st.badges.includes(b.id) && badgeEarned(s, b)) st.badges.push(b.id);
}

/**
 * For old saves: goals and badges already reached when goals arrive are marked as seen without a pile of banners
 * (their rewards still wait on the Goals page).
 */
export function quietStart(s: GameState) {
  if (s.stats) return;
  stats(s);
  markReached(s);
  const waiting = rewardsWaiting(s);
  celebrate(s, waiting ? `New: Goals and badges! ${waiting} goal reward${waiting === 1 ? ' is' : 's are'} waiting for you. Tap Goals to collect.` : 'New: Goals and badges! Tap Goals to see what to aim for next.');
}

// ---------- The clean-grower streak, judged each morning ----------

onMorning((s) => {
  const growing = s.grows.some((g) => g && g.stage !== 'spent' && g.stage !== 'lost');
  const c = stats(s).clean;
  if (s.grows.some((g) => g?.contamination)) c.cur = 0;
  else if (growing) {
    c.cur++;
    c.best = Math.max(c.best, c.cur);
  }
  return [];
});
