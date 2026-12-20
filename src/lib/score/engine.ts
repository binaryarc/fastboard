// 점수표 엔진 — 순수 함수만 둔다. UI·저장소와 분리해 웹/Capacitor 앱에서 그대로 재사용한다.
// 설계 근거: docs/DECISIONS.md ADR-004 (항목은 JSON, 합산은 코드)

export type ScoringDef =
  | {
      type: 'categories';
      /** color: 기록지 행 색 띠(CSS 색). 화면 표시용이며 계산에는 쓰지 않는다 */
      categories: { id: string; label: string; hint?: string; color?: string }[];
      lowerIsBetter?: boolean;
    }
  | { type: 'rounds'; defaultRounds: number; lowerIsBetter?: boolean };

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

/** 입력 문자열 → 숫자. 빈 칸은 null, 정수가 아니거나 범위 밖이면 'invalid' */
export function parseScore(input: string): number | null | 'invalid' {
  const t = input.trim();
  if (t === '') return null;
  if (!/^[+-]?\d+$/.test(t)) return 'invalid';
  const n = Number(t);
  return Math.abs(n) > SCORE_LIMIT ? 'invalid' : n;
}
