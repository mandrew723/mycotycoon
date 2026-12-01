// The shapes of the game's data. No game rules here.

export type Stage = 'colonizing' | 'pinning' | 'fruiting' | 'ready' | 'resting' | 'spent';

export interface SpeciesConfig {
  name: string;
  flavor: string;
  kitName: string;
  colonizeDays: number;
  pinDays: number;
  fruitDays: number;
  restDays: number;
  flushes: number;
  baseYieldGrams: number;
  flushYield: number[];
  humidity: { afterOpening: number; nightlyDrop: number; mistAmount: number; goodMin: number; tooWet: number };
  freshAir: { afterOpening: number; nightlyDrop: number; goodMin: number; fanHumidityCost: number };
  penalties: { dry: number; wet: number; stuffy: number; qualityFloor: number };
  harvest: { earlyFactor: number; gettingOldFactor: number; overripeFactor: number; gradeA: number; gradeB: number };
}

export interface Grow {
  speciesId: string;
  stage: Stage;
  daysInStage: number;
  flush: number; // 0 = first flush
  humidity: number;
  freshAir: number;
  quality: number; // 0-100, drops when care is missed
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

export interface GameState {
  version: 1;
  day: number;
  grow: Grow | null;
  basketGrams: number;
  harvests: Harvest[];
  journal: Record<string, { timesHarvested: number; bestGrade: Grade }>;
  log: LogEntry[]; // newest first
}
