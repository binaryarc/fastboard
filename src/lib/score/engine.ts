// 점수표 엔진 — 순수 함수만 둔다. UI·저장소와 분리해 웹/Capacitor 앱에서 그대로 재사용한다.
// 설계 근거: docs/DECISIONS.md ADR-004 (항목은 JSON, 합산은 코드)

export type ScoringDef =
  | {
      type: 'categories';
      /** color: 기록지 행 색 띠(CSS 색). 화면 표시용이며 계산에는 쓰지 않는다 */
      categories: { id: string; label: string; hint?: string; color?: string }[];
      lowerIsBetter?: boolean;
      tieBreaks?: TieBreak[];
    }
  | { type: 'rounds'; defaultRounds: number; lowerIsBetter?: boolean };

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

/** 경쟁 순위(1,1,3). 동점은 같은 순위 */
export function rankPlayers(scores: number[], lowerIsBetter = false): number[] {
  return scores.map(
    (s) => scores.filter((o) => (lowerIsBetter ? o < s : o > s)).length + 1,
  );
}

/** 사람마다 적은 칸 수. 0점도 적은 칸이다 */
export function filledCounts(sheet: Sheet): number[] {
  return sheet.players.map((_, p) => sheet.rows.filter((r) => (sheet.values[r.id]?.[p] ?? null) !== null).length);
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
