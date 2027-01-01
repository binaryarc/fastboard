// 점수표 엔진 — 순수 함수만 둔다. UI·저장소와 분리해 웹/Capacitor 앱에서 그대로 재사용한다.
// 설계 근거: docs/DECISIONS.md ADR-004 (항목은 JSON, 합산은 코드)

export type ScoringDef =
  | {
      type: 'categories';
      /** color: 기록지 행 색 띠(CSS 색). 화면 표시용이며 계산에는 쓰지 않는다 */
      categories: Category[];
      lowerIsBetter?: boolean;
      tieBreaks?: TieBreak[];
    }
  | {
      type: 'rounds';
      defaultRounds: number;
      lowerIsBetter?: boolean;
      /** 한 라운드의 합이 늘 0인 게임(루미큐브). 승자 점수를 나머지 사람 점수로 계산해 준다 */
      zeroSum?: boolean;
      /** 낸 카드를 눌러 라운드 점수를 계산하는 화면(cards.ts) */
      helper?: CardGame;
      /** 누군가 이 점수 이상이 된 라운드에 끝나는 게임(플립7 200점) */
      target?: number;
    };

/** 카드 판이 있는 게임 */
export type CardGame = 'lost-cities' | 'flip-seven' | 'rummikub';

export interface Category {
  id: string;
  label: string;
  hint?: string;
  color?: string;
  bonus?: Bonus;
  /** 점수를 대신 계산해 주는 화면. science = 세븐 원더스 과학 기호(scienceScore) */
  helper?: 'science';
}

/** 자동으로 채우는 보너스 칸: of 항목의 합이 min 이상이면 score점(요트 다이스 1~6 보너스) */
export interface Bonus {
  of: string[];
  min: number;
  score: number;
}

/** 1위가 여럿일 때 순서대로 비교할 값. id가 점수 항목과 같으면 그 항목의 점수를 쓰고, 다르면 끝날 때 묻는다 */
export interface TieBreak {
  id: string;
  label: string;
  lowerIsBetter?: boolean;
}

export interface Row {
  id: string;
  label: string;
  hint?: string;
}

export interface Sheet {
  version: 1;
  gameId: string;
  kind: ScoringDef['type'];
  lowerIsBetter: boolean;
  players: string[];
  rows: Row[];
  /** 행 id → 플레이어별 값. null은 아직 입력하지 않은 칸 */
  values: Record<string, (number | null)[]>;
  startedAt: string;
}

export const MAX_PLAYERS = 12;
const NAME_MAX = 12;
const SCORE_LIMIT = 99_999;

export function normalizePlayers(names: string[]): string[] {
  return names.map((n, i) => n.trim().slice(0, NAME_MAX) || `플레이어 ${i + 1}`);
}

const roundRow = (n: number): Row => ({ id: `r${n}`, label: `${n}라운드` });

export function createSheet(
  gameId: string,
  scoring: ScoringDef,
  playerNames: string[],
  now: string,
): Sheet {
  if (playerNames.length < 1 || playerNames.length > MAX_PLAYERS) {
    throw new RangeError(`플레이어 수는 1~${MAX_PLAYERS}명이어야 합니다`);
  }
  const players = normalizePlayers(playerNames);
  const rows: Row[] =
    scoring.type === 'categories'
      ? scoring.categories.map(({ id, label, hint }) => ({ id, label, ...(hint ? { hint } : {}) }))
      : Array.from({ length: Math.max(1, scoring.defaultRounds) }, (_, i) => roundRow(i + 1));

  return {
    version: 1,
    gameId,
    kind: scoring.type,
    lowerIsBetter: scoring.lowerIsBetter ?? false,
    players,
    rows,
    values: Object.fromEntries(rows.map((r) => [r.id, players.map(() => null)])),
    startedAt: now,
  };
}

export function setValue(
  sheet: Sheet,
  rowId: string,
  playerIndex: number,
  value: number | null,
): Sheet {
  const row = sheet.values[rowId];
  if (!row) throw new RangeError(`없는 행: ${rowId}`);
  if (!Number.isInteger(playerIndex) || playerIndex < 0 || playerIndex >= sheet.players.length) {
    throw new RangeError(`플레이어 범위 밖: ${playerIndex}`);
  }
  if (value !== null && !Number.isFinite(value)) throw new RangeError('유한한 숫자가 아님');

  const nextRow = row.slice();
  nextRow[playerIndex] = value;
  return { ...sheet, values: { ...sheet.values, [rowId]: nextRow } };
}

/** 사람 고치기의 한 줄. from은 지금 시트에서의 번호이고, 새로 넣은 사람은 null */
export interface PlayerEdit {
  from: number | null;
  name: string;
}

/** 고친 뒤의 이름들. 비우면 원래 이름을 쓰고, 새 사람은 다른 사람과 겹치지 않는 기본 이름을 쓴다 */
export function editNames(players: string[], edits: PlayerEdit[]): string[] {
  const names = edits.map((e) => e.name.trim().slice(0, NAME_MAX) || (e.from === null ? '' : players[e.from]));
  names.forEach((name, i) => {
    let n = i + 1;
    while (!name && names.includes(`플레이어 ${n}`)) n++;
    if (!name) names[i] = `플레이어 ${n}`;
  });
  return names;
}

/** 사람별 값 한 줄을 고친 순서대로 다시 늘어놓는다. 새 사람은 blank로 채운다 */
export const movePlayers = <T>(row: T[], edits: PlayerEdit[], blank: () => T): T[] =>
  edits.map((e) => (e.from === null ? blank() : row[e.from]));

/** 진행 중에 이름을 바꾸고 사람을 더하거나 뺀다. 적은 점수는 그 사람을 따라간다 */
export function editPlayers(sheet: Sheet, edits: PlayerEdit[]): Sheet {
  if (edits.length < 1 || edits.length > MAX_PLAYERS) {
    throw new RangeError(`플레이어 수는 1~${MAX_PLAYERS}명이어야 합니다`);
  }
  return {
    ...sheet,
    players: editNames(sheet.players, edits),
    values: Object.fromEntries(
      Object.entries(sheet.values).map(([id, row]) => [id, movePlayers<number | null>(row, edits, () => null)]),
    ),
  };
}

export function addRound(sheet: Sheet): Sheet {
  if (sheet.kind !== 'rounds') throw new Error('라운드형 점수표만 라운드를 추가할 수 있습니다');
  const row = roundRow(sheet.rows.length + 1);
  return {
    ...sheet,
    rows: [...sheet.rows, row],
    values: { ...sheet.values, [row.id]: sheet.players.map(() => null) },
  };
}

export function removeLastRound(sheet: Sheet): Sheet {
  if (sheet.kind !== 'rounds' || sheet.rows.length <= 1) return sheet;
  const last = sheet.rows[sheet.rows.length - 1];
  const { [last.id]: _removed, ...values } = sheet.values;
  return { ...sheet, rows: sheet.rows.slice(0, -1), values };
}

export function totals(sheet: Sheet): number[] {
  return sheet.players.map((_, p) =>
    sheet.rows.reduce((sum, r) => sum + (sheet.values[r.id]?.[p] ?? 0), 0),
  );
}

/** 자동 보너스 칸을 뺀, 사람이 적는 항목의 소계 */
export const bonusSum = (sheet: Sheet, bonus: Bonus, player: number): number =>
  bonus.of.reduce((sum, id) => sum + (sheet.values[id]?.[player] ?? 0), 0);

/** 자동 보너스 칸을 다시 채운다. 기준에 닿으면 보너스 점수, 다 적고도 못 닿으면 0, 그 전에는 빈칸 */
export function fillBonus(sheet: Sheet, scoring: ScoringDef): Sheet {
  if (scoring.type !== 'categories') return sheet;
  return scoring.categories.reduce((s, { id, bonus }) => {
    if (!bonus || !s.values[id]) return s;
    const row = s.players.map((_, p) => {
      if (bonusSum(s, bonus, p) >= bonus.min) return bonus.score;
      return bonus.of.every((o) => (s.values[o]?.[p] ?? null) !== null) ? 0 : null;
    });
    return { ...s, values: { ...s.values, [id]: row } };
  }, sheet);
}

/**
 * 합이 0이어야 하는 라운드에서 승자 칸에 적을 점수. 권할 것이 없으면 null.
 * 한 명만 비고 나머지가 모두 0 이하이면 그 사람이, 다 적었으면 점수를 얻은 한 사람이 승자다.
 */
export function winnerFix(values: (number | null)[]): { player: number; score: number } | null {
  const at = (test: (v: number | null) => boolean) => values.flatMap((v, i) => (test(v) ? [i] : []));
  const open = at((v) => v === null);
  const won = at((v) => (v ?? 0) > 0);
  const [player] = open.length > 0 ? open : won;
  if (open.length + won.length !== 1) return null;
  const score = values.reduce<number>((sum, v, i) => (i === player ? sum : sum - (v ?? 0)), 0);
  return score > 0 && score !== values[player] ? { player, score } : null;
}

/** 경쟁 순위(1,1,3). 동점은 같은 순위 */
export function rankPlayers(scores: number[], lowerIsBetter = false): number[] {
  return scores.map(
    (s) => scores.filter((o) => (lowerIsBetter ? o < s : o > s)).length + 1,
  );
}

/**
 * 세븐 원더스 과학 점수: 같은 기호는 개수의 제곱, 서로 다른 3종 한 세트마다 7점.
 * wild는 세 기호 중 하나로 골라 쓰는 기호 수이고, 점수가 가장 높은 쪽으로 정한다.
 */
export function scienceScore(counts: [number, number, number], wild = 0): number {
  const [a, b, c] = counts;
  if (wild > 0) {
    return Math.max(
      scienceScore([a + 1, b, c], wild - 1),
      scienceScore([a, b + 1, c], wild - 1),
      scienceScore([a, b, c + 1], wild - 1),
    );
  }
  return a * a + b * b + c * c + 7 * Math.min(a, b, c);
}

/**
 * 로스트 시티의 탐험 하나: (숫자 합 - 20) × (연구 카드 수 + 1). 8장 이상이면 20점을 더하고, 카드가 없으면 0점.
 * 근거: 영문 룰북(Thames & Kosmos 2014) 3~4쪽
 */
export function expeditionScore(numbers: number[], research: number): number {
  const cards = numbers.length + research;
  if (cards === 0) return 0;
  return (numbers.reduce((a, b) => a + b, 0) - 20) * (research + 1) + (cards >= 8 ? 20 : 0);
}

/** 플립7의 한 라운드: 숫자 합 → ×2 → 더하기 카드 → 숫자 7장이면 15점. 근거: 영문 룰북 3.1판 */
export function flipSevenScore(numbers: number[], plus: number[], double: boolean): number {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  return sum(numbers) * (double ? 2 : 1) + sum(plus) + (numbers.length >= 7 ? 15 : 0);
}

/**
 * 루미큐브 한 판. 받침대에 남은 합이 가장 작은 사람이 승자이고, 나머지는 승자와의 차이만큼 잃고 승자는 그 합을 얻는다.
 * 타일을 다 낸 사람이 있으면 그 사람의 합이 0이라 같은 식이 된다. 가장 작은 사람이 여럿인 경우는 룰북에 없어 정하지 않는다(null).
 * 근거: 영문 룰북(2019) 4쪽
 */
export function rummikubRound(left: number[]): (number | null)[] {
  const low = Math.min(...left);
  if (left.filter((v) => v === low).length !== 1) return left.map(() => null);
  const won = left.reduce((sum, v) => sum + v - low, 0);
  return left.map((v) => (v === low ? won : low - v));
}

/** 라운드를 모두 적었을 때 끝나는 점수(target)에 닿은 사람들의 번호. 적는 중이면 빈 배열 */
export function reachedTarget(sheet: Sheet, target: number): number[] {
  const counts = filledCounts(sheet);
  return canRank(counts) ? totals(sheet).flatMap((t, p) => (t >= target ? [p] : [])) : [];
}

/** 사람마다 적은 칸 수. 0점도 적은 칸이다. 저절로 채워지는 칸(auto)은 세지 않는다 */
export function filledCounts(sheet: Sheet, auto: string[] = []): number[] {
  const rows = sheet.rows.filter((r) => !auto.includes(r.id));
  return sheet.players.map((_, p) => rows.filter((r) => (sheet.values[r.id]?.[p] ?? null) !== null).length);
}

/** 진행 중에 순위를 보여 줄지. 적은 칸 수가 서로 다르면 덜 적은 사람이 앞서 보일 수 있어 숨긴다 */
export const canRank = (counts: number[]): boolean => counts[0] > 0 && counts.every((c) => c === counts[0]);

/** 공동 1위인 사람들의 번호. 1위가 한 명이면 빈 배열 */
export function tiedLeaders(ranks: number[]): number[] {
  const leaders = ranks.flatMap((r, i) => (r === 1 ? [i] : []));
  return leaders.length > 1 ? leaders : [];
}

/** 공동 1위를 기준 순서대로 가려 순위를 다시 매긴다. 한 명이라도 값이 비면 그 기준부터는 쓰지 않는다 */
export function breakTie(
  ranks: number[],
  keys: { values: (number | null)[]; lowerIsBetter?: boolean }[],
): number[] {
  const tied = tiedLeaders(ranks);
  const blank = keys.findIndex((k) => tied.some((p) => k.values[p] === null));
  const usable = blank < 0 ? keys : keys.slice(0, blank);
  const beats = (a: number, b: number) => {
    const key = usable.find((k) => k.values[a] !== k.values[b]);
    if (!key) return false;
    const diff = (key.values[a] ?? 0) - (key.values[b] ?? 0);
    return key.lowerIsBetter ? diff < 0 : diff > 0;
  };
  return ranks.map((r, i) => (tied.includes(i) ? 1 + tied.filter((o) => beats(o, i)).length : r));
}

/** 입력 문자열 → 숫자. 빈 칸은 null, 정수가 아니거나 범위 밖이면 'invalid' */
export function parseScore(input: string): number | null | 'invalid' {
  const t = input.trim();
  if (t === '') return null;
  if (!/^[+-]?\d+$/.test(t)) return 'invalid';
  const n = Number(t);
  return Math.abs(n) > SCORE_LIMIT ? 'invalid' : n;
}
