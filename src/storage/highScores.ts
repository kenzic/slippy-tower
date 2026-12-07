import { HIGH_SCORE_SLOTS, STORAGE_PREFIX } from '../config';

export interface ScoreEntry {
  name: string;
  score: number;
  floor: number;
  bestCombo: number;
  date: number;
}

export type KV = Pick<Storage, 'getItem' | 'setItem'>;

const SCORES_KEY = STORAGE_PREFIX + 'scores';
const NAME_KEY = STORAGE_PREFIX + 'name';
const MUTE_KEY = STORAGE_PREFIX + 'muted';

export const MAX_NAME_LEN = 12;

/** localStorage can throw (privacy mode, quota) — fall back to an in-memory store. */
function defaultStore(): KV {
  try {
    const ls = globalThis.localStorage;
    const probe = STORAGE_PREFIX + 'probe';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)) };
  }
}

function isEntry(v: unknown): v is ScoreEntry {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.name === 'string' &&
    Number.isFinite(e.score) &&
    Number.isFinite(e.floor) &&
    Number.isFinite(e.bestCombo) &&
    Number.isFinite(e.date)
  );
}

type Rankable = Pick<ScoreEntry, 'score' | 'floor' | 'date'>;

/** Table order: higher score, then higher floor, then earlier date. Negative if `a` ranks above `b`. */
export function compareScores(a: Rankable, b: Rankable): number {
  return b.score - a.score || b.floor - a.floor || a.date - b.date;
}

export function sortScores(list: ScoreEntry[]): ScoreEntry[] {
  return [...list].sort(compareScores);
}

export function sanitizeName(raw: string): string {
  const clean = raw.replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, MAX_NAME_LEN);
  return clean || 'PENGUIN';
}

export class HighScores {
  constructor(private store: KV = defaultStore()) {}

  load(): ScoreEntry[] {
    try {
      const raw = this.store.getItem(SCORES_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return sortScores(parsed.filter(isEntry)).slice(0, HIGH_SCORE_SLOTS);
    } catch {
      return [];
    }
  }

  /** Would a run with this score and floor, finished now, make the table? Uses the table's own tiebreakers. */
  qualifies(score: number, floor: number, date = Date.now()): boolean {
    if (score <= 0) return false;
    const list = this.load();
    if (list.length < HIGH_SCORE_SLOTS) return true;
    return compareScores({ score, floor, date }, list[list.length - 1]!) < 0;
  }

  /** Inserts and persists; returns the 0-based rank, or -1 if it did not make the table or could not be stored. */
  add(entry: ScoreEntry): number {
    const e = { ...entry, name: sanitizeName(entry.name) };
    const list = sortScores([...this.load(), e]).slice(0, HIGH_SCORE_SLOTS);
    const rank = list.indexOf(e);
    if (rank < 0) return -1;
    try {
      this.store.setItem(SCORES_KEY, JSON.stringify(list));
    } catch {
      return -1; // storage full or unavailable: the entry was not kept
    }
    return rank;
  }

  get lastName(): string {
    try {
      return this.store.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  }

  set lastName(v: string) {
    try {
      this.store.setItem(NAME_KEY, v);
    } catch {
      /* ignore */
    }
  }

  get muted(): boolean {
    try {
      return this.store.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  set muted(v: boolean) {
    try {
      this.store.setItem(MUTE_KEY, v ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
}
