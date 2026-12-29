// 스컬킹 점수표 — 순수 함수만 둔다(ADR-011). 저장은 lib/score/storage, 화면은 SkullKingSheet.
// 점수 규칙(공식 룰북 기본 점수 방식):
//  - 1 이상 예측: 맞히면 트릭당 20점 + 보너스, 틀리면 차이 1당 -10점(보너스 없음)
//  - 0 예측: 맞히면 그 라운드에 받은 카드 수×10점 + 보너스, 틀리면 받은 카드 수×-10점
//    (기본은 라운드 번호 = 받은 카드 수. 7~8인은 덱이 모자라 후반 라운드 장수를 반복하므로 따로 적는다)
import { editNames, movePlayers, normalizePlayers, type PlayerEdit } from '../score/engine';

export const ROUNDS = 10;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

export interface SkullKingEntry {
  /** 예측한 트릭 수. null은 아직 적지 않은 칸 */
  bid: number | null;
  /** 실제로 가져간 트릭 수 */
  tricks: number | null;
  /** 보너스 점수 합(14 카드·잡은 캐릭터·동맹 등). 예측을 맞혔을 때만 더한다 */
  bonus: number;
}

export interface SkullKingNotes {
  version: 1;
  players: string[];
  /** 지금 적고 있는 라운드(1~10) */
  round: number;
  /** 라운드별 받은 카드 수. 기본은 라운드 번호 */
  dealt: number[];
  /** entries[라운드-1][플레이어] */
  entries: SkullKingEntry[][];
  startedAt: string;
  /** 게임 종료를 눌러 결과를 보는 중인지. 새로고침해도 결과 화면이 남게 저장한다 */
  finished?: boolean;
}

const BONUS_LIMIT = 9_999;

export function roundScore(
  dealt: number,
  bid: number | null,
  tricks: number | null,
  bonus: number,
): number | null {
  if (bid === null || tricks === null) return null;
  const hit = bid === tricks;
  if (bid === 0) return hit ? dealt * 10 + bonus : dealt * -10;
  return hit ? bid * 20 + bonus : Math.abs(bid - tricks) * -10;
}

const emptyEntry = (): SkullKingEntry => ({ bid: null, tricks: null, bonus: 0 });

export function createSkullKingNotes(names: string[], now: string): SkullKingNotes {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    throw new RangeError(`플레이어 수는 ${MIN_PLAYERS}~${MAX_PLAYERS}명이어야 합니다`);
  }
  const players = normalizePlayers(names);
  return {
    version: 1,
    players,
    round: 1,
    dealt: Array.from({ length: ROUNDS }, (_, i) => i + 1),
    entries: Array.from({ length: ROUNDS }, () => players.map(emptyEntry)),
    startedAt: now,
  };
}

/** 진행 중에 이름을 바꾸고 사람을 더하거나 뺀다. 적은 예측·획득은 그 사람을 따라간다 */
export function editSkullKingPlayers(notes: SkullKingNotes, edits: PlayerEdit[]): SkullKingNotes {
  if (edits.length < MIN_PLAYERS || edits.length > MAX_PLAYERS) {
    throw new RangeError(`플레이어 수는 ${MIN_PLAYERS}~${MAX_PLAYERS}명이어야 합니다`);
  }
  return {
    ...notes,
    players: editNames(notes.players, edits),
    entries: notes.entries.map((row) => movePlayers(row, edits, emptyEntry)),
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.trunc(v)));

/** 라운드의 받은 카드 수를 1~라운드 번호 안에서 바꾼다. 그 수보다 큰 예측·획득은 있을 수 없으므로 비운다 */
export function setDealt(notes: SkullKingNotes, round: number, cards: number): SkullKingNotes {
  if (round < 1 || round > ROUNDS) throw new RangeError(`없는 라운드: ${round}`);
  const count = clamp(cards, 1, round);
  const keep = (v: number | null) => (v !== null && v > count ? null : v);
  return {
    ...notes,
    dealt: notes.dealt.map((d, i) => (i === round - 1 ? count : d)),
    entries: notes.entries.map((row, i) =>
      i === round - 1 ? row.map((e) => ({ ...e, bid: keep(e.bid), tricks: keep(e.tricks) })) : row,
    ),
  };
}

/** 칸 하나를 고친 새 노트를 돌려준다. 예측·획득은 0~받은 카드 수, 보너스는 ±9999 안으로 자른다 */
export function setEntry(
  notes: SkullKingNotes,
  round: number,
  player: number,
  patch: Partial<SkullKingEntry>,
): SkullKingNotes {
  const r = round - 1;
  const cur = notes.entries[r]?.[player];
  if (!cur) throw new RangeError(`없는 칸: ${round}라운드 ${player}`);
  const fix = (v: number | null | undefined, old: number | null) =>
    v === undefined ? old : v === null ? null : clamp(v, 0, notes.dealt[r]);
  const next: SkullKingEntry = {
    bid: fix(patch.bid, cur.bid),
    tricks: fix(patch.tricks, cur.tricks),
    bonus: patch.bonus === undefined ? cur.bonus : clamp(patch.bonus, -BONUS_LIMIT, BONUS_LIMIT),
  };
  const entries = notes.entries.map((row, i) =>
    i === r ? row.map((e, p) => (p === player ? next : e)) : row,
  );
  return { ...notes, entries };
}

/** 라운드마다 그 라운드까지의 누계. 아직 비어 있는 칸은 0점으로 친다 */
export function runningTotals(notes: SkullKingNotes): number[][] {
  const sums = notes.players.map(() => 0);
  return notes.entries.map((row, r) =>
    row.map((e, p) => (sums[p] += roundScore(notes.dealt[r], e.bid, e.tricks, e.bonus) ?? 0)),
  );
}

/** 사람마다 예측과 획득을 다 적은 라운드 수 */
export function finishedRounds(notes: SkullKingNotes): number[] {
  return notes.players.map((_, p) => notes.entries.filter((row) => row[p].bid !== null && row[p].tricks !== null).length);
}

export function totals(notes: SkullKingNotes): number[] {
  return runningTotals(notes)[ROUNDS - 1];
}

const isEntry = (e: unknown): e is SkullKingEntry =>
  typeof e === 'object' &&
  e !== null &&
  typeof (e as SkullKingEntry).bonus === 'number' &&
  ['bid', 'tricks'].every((k) => {
    const v = (e as Record<string, unknown>)[k];
    return v === null || typeof v === 'number';
  });

export function isSkullKingNotes(x: unknown): x is SkullKingNotes {
  if (typeof x !== 'object' || x === null) return false;
  const n = x as SkullKingNotes;
  return (
    n.version === 1 &&
    Array.isArray(n.players) &&
    typeof n.round === 'number' &&
    Array.isArray(n.dealt) &&
    n.dealt.length === ROUNDS &&
    Array.isArray(n.entries) &&
    n.entries.length === ROUNDS &&
    n.entries.every((row) => Array.isArray(row) && row.length === n.players.length && row.every(isEntry))
  );
}
