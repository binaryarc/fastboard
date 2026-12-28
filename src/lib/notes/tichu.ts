// 티츄 점수표 — 순수 함수만 둔다(ADR-011). 저장은 lib/score/storage, 화면은 TichuSheet.
// 점수 규칙(파타 모르가나 룰북):
//  - 카드 점수는 두 팀 합이 항상 100점(K·10 10점, 5 5점, 용 25점, 봉황 -25점)
//  - 한 팀이 1·2등으로 나가면(원투) 카드 점수를 세지 않고 그 팀이 200점
//  - 티츄를 부른 사람이 1등이면 스몰 +100/라지 +200, 아니면 같은 만큼 뺀다
import { normalizePlayers } from '../score/engine';

export const PLAYERS = 4;
export const TARGET = 1000;
export const MIN_POINTS = -25;
export const MAX_POINTS = 125;
export const POINT_STEP = 5;

export type Team = 0 | 1;
export type Call = 0 | 100 | 200;

export interface TichuRound {
  /** 가장 먼저 카드를 다 낸 사람(자리 번호). null은 아직 고르지 않음 */
  first: number | null;
  /** 1등의 짝이 2등으로 나갔는지(원투) */
  double: boolean;
  /** 자리별 티츄 선언 */
  calls: [Call, Call, Call, Call];
  /** 0번 팀의 카드 점수. 1번 팀은 100에서 뺀 값 */
  points: number;
}

export interface TichuNotes {
  version: 1;
  /** 앉은 순서. 0·2번이 한 팀, 1·3번이 한 팀 */
  players: string[];
  rounds: TichuRound[];
  /** 지금 적고 있는 라운드 */
  draft: TichuRound;
  /** 지난 라운드를 고치는 동안 미뤄 둔 라운드. 앞쪽부터 차례로 다시 적는다 */
  pending?: TichuRound[];
  startedAt: string;
}

export const teamOf = (player: number): Team => (player % 2) as Team;

export const emptyRound = (): TichuRound => ({ first: null, double: false, calls: [0, 0, 0, 0], points: 50 });

export function createTichuNotes(names: string[], now: string): TichuNotes {
  if (names.length !== PLAYERS) throw new RangeError(`플레이어 수는 ${PLAYERS}명이어야 합니다`);
  return { version: 1, players: normalizePlayers(names), rounds: [], draft: emptyRound(), startedAt: now };
}

export function setPoints(r: TichuRound, points: number): TichuRound {
  const stepped = Math.round(points / POINT_STEP) * POINT_STEP;
  return { ...r, points: Math.min(MAX_POINTS, Math.max(MIN_POINTS, stepped)) };
}

const NEXT_CALL: Record<Call, Call> = { 0: 100, 100: 200, 200: 0 };

/** 선언을 없음 → 스몰 → 라지 → 없음으로 돌린다 */
export const setCall = (r: TichuRound, player: number): TichuRound => ({
  ...r,
  calls: r.calls.map((c, i) => (i === player ? NEXT_CALL[c] : c)) as TichuRound['calls'],
});

export function roundScore(r: TichuRound): [number, number] {
  const score: [number, number] = r.double && r.first !== null ? [0, 0] : [r.points, 100 - r.points];
  if (r.double && r.first !== null) score[teamOf(r.first)] = 200;
  r.calls.forEach((call, p) => {
    if (call) score[teamOf(p)] += p === r.first ? call : -call;
  });
  return score;
}

/** 라운드를 기록할 수 없는 이유. 기록할 수 있으면 null */
export const roundProblem = (r: TichuRound): string | null =>
  r.first === null ? '1등으로 나간 사람을 골라 주세요' : null;

export function addRound(notes: TichuNotes): TichuNotes {
  const problem = roundProblem(notes.draft);
  if (problem) throw new RangeError(problem);
  const [next = emptyRound(), ...pending] = notes.pending ?? [];
  return { ...notes, rounds: [...notes.rounds, notes.draft], draft: next, pending };
}

const isBlank = (r: TichuRound) => JSON.stringify(r) === JSON.stringify(emptyRound());

/** 마지막 라운드를 지우고 그 내용을 입력 칸으로 되돌린다. 적던 라운드는 미뤄 두었다가 다시 꺼낸다 */
export function removeLastRound(notes: TichuNotes): TichuNotes {
  const last = notes.rounds.at(-1);
  if (!last) return notes;
  const waiting = notes.pending ?? [];
  // 뒤에 미뤄 둔 라운드가 있으면 빈 라운드도 자리를 지켜야 순서가 맞는다
  const pending = isBlank(notes.draft) && waiting.length === 0 ? waiting : [notes.draft, ...waiting];
  return { ...notes, rounds: notes.rounds.slice(0, -1), draft: last, pending };
}

/** 라운드마다 그 라운드까지의 누계 [0번 팀, 1번 팀] */
export function runningTotals(notes: TichuNotes): [number, number][] {
  let sum: [number, number] = [0, 0];
  return notes.rounds.map((r) => {
    const s = roundScore(r);
    sum = [sum[0] + s[0], sum[1] + s[1]];
    return sum;
  });
}

export type MatchResult = { status: 'ongoing' } | { status: 'win'; team: Team } | { status: 'draw' };

export function matchResult(notes: TichuNotes): MatchResult {
  const [a, b] = runningTotals(notes).at(-1) ?? [0, 0];
  if (a < TARGET && b < TARGET) return { status: 'ongoing' };
  if (a === b) return { status: 'draw' };
  return { status: 'win', team: a > b ? 0 : 1 };
}

const isRound = (x: unknown): x is TichuRound => {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as TichuRound;
  return (
    (r.first === null || typeof r.first === 'number') &&
    typeof r.double === 'boolean' &&
    typeof r.points === 'number' &&
    Array.isArray(r.calls) &&
    r.calls.length === PLAYERS &&
    r.calls.every((c) => c === 0 || c === 100 || c === 200)
  );
};

export function isTichuNotes(x: unknown): x is TichuNotes {
  if (typeof x !== 'object' || x === null) return false;
  const n = x as TichuNotes;
  return (
    n.version === 1 &&
    Array.isArray(n.players) &&
    n.players.length === PLAYERS &&
    Array.isArray(n.rounds) &&
    n.rounds.every(isRound) &&
    isRound(n.draft) &&
    (n.pending === undefined || (Array.isArray(n.pending) && n.pending.every(isRound)))
  );
}
