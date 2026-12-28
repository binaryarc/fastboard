// 디크립토 노트 시트 — 순수 함수만 둔다. 화면은 components/DecryptoSheet, 저장은 lib/score/storage.
// 규칙 근거: 공식 룰북(Le Scorpion Masqué, 2019 영문판) Gameplay·End of Game·Tiebreaker 절

export type TeamColor = 'white' | 'black';
export type Digit = 1 | 2 | 3 | 4;
export type TokenKind = 'interception' | 'miscommunication';

export interface ClueLine {
  clue: string;
  /** 추측한 번호(첫 번째 칸) */
  guess: Digit | null;
  /** 출제자가 공개한 정답 번호(두 번째 칸) */
  answer: Digit | null;
}

export type Tokens = Record<TeamColor, Record<TokenKind, number>>;

export interface DecryptoNotes {
  version: 1;
  teamName: string;
  /** 우리 팀 가림막 색. 노트 시트의 같은 색 면에 우리 단서를 적는다 */
  ourColor: TeamColor;
  /** 진행 중인 라운드(1~8) */
  round: number;
  /** 면(흰/검) → 라운드(0~7) → 단서 3줄 */
  sides: Record<TeamColor, ClueLine[][]>;
  tokens: Tokens;
  startedAt: string;
}

export type Outcome =
  | { status: 'ongoing' }
  | { status: 'win'; winner: TeamColor; by: 'tokens' | 'points' }
  /** 점수까지 같음 → 서로 상대 키워드 4개를 말해 많이 맞힌 팀이 승리 */
  | { status: 'keywords' };

export const MAX_ROUNDS = 8;
/** 가로채기든 오해든 2개를 모으면 승패가 갈린다 */
export const MAX_TOKENS = 2;
export const CLUES_PER_ROUND = 3;
const TEAM_NAME_MAX = 16;
const CLUE_MAX = 40;

const emptySide = (): ClueLine[][] =>
  Array.from({ length: MAX_ROUNDS }, () =>
    Array.from({ length: CLUES_PER_ROUND }, () => ({ clue: '', guess: null, answer: null })),
  );

export function createDecryptoNotes(teamName: string, ourColor: TeamColor, now: string): DecryptoNotes {
  return {
    version: 1,
    teamName: teamName.trim().slice(0, TEAM_NAME_MAX) || '우리 팀',
    ourColor,
    round: 1,
    sides: { white: emptySide(), black: emptySide() },
    tokens: {
      white: { interception: 0, miscommunication: 0 },
      black: { interception: 0, miscommunication: 0 },
    },
    startedAt: now,
  };
}

export const otherColor = (c: TeamColor): TeamColor => (c === 'white' ? 'black' : 'white');

export function setLine(
  notes: DecryptoNotes,
  side: TeamColor,
  roundIdx: number,
  lineIdx: number,
  patch: Partial<ClueLine>,
): DecryptoNotes {
  if (roundIdx < 0 || roundIdx >= MAX_ROUNDS || lineIdx < 0 || lineIdx >= CLUES_PER_ROUND) {
    throw new RangeError('라운드 또는 단서 줄 범위를 벗어났습니다');
  }
  const next = { ...notes.sides[side][roundIdx][lineIdx], ...patch };
  next.clue = next.clue.slice(0, CLUE_MAX);
  const rounds = notes.sides[side].map((r, ri) =>
    ri === roundIdx ? r.map((l, li) => (li === lineIdx ? next : l)) : r,
  );
  return { ...notes, sides: { ...notes.sides, [side]: rounds } };
}

/** 번호 칸 입력 해석: 빈 값 → null, 1~4 → 숫자, 그 외 → 'invalid' */
export function parseDigit(raw: string): Digit | null | 'invalid' {
  const t = raw.trim();
  if (t === '') return null;
  return /^[1-4]$/.test(t) ? (Number(t) as Digit) : 'invalid';
}

/** 노트 시트 아래쪽 칸: 키워드 1~4별로 지금까지 나온 단서(정답 번호가 적힌 것만) */
export function keywordClues(notes: DecryptoNotes, side: TeamColor): string[][] {
  const cols: string[][] = [[], [], [], []];
  for (const round of notes.sides[side]) {
    for (const line of round) {
      if (line.answer && line.clue.trim()) cols[line.answer - 1].push(line.clue.trim());
    }
  }
  return cols;
}

export function adjustToken(
  notes: DecryptoNotes,
  team: TeamColor,
  kind: TokenKind,
  delta: number,
): DecryptoNotes {
  const value = Math.min(MAX_TOKENS, Math.max(0, notes.tokens[team][kind] + delta));
  return {
    ...notes,
    tokens: { ...notes.tokens, [team]: { ...notes.tokens[team], [kind]: value } },
  };
}

/**
 * 라운드가 끝났을 때의 승패.
 * - 가로채기 2개 → 승리, 오해 2개 → 패배
 * - 양 팀 동시 승리·동시 패배, 한 팀의 승리+패배 동시 충족, 8라운드 종료 시 미결 → 점수(+1/-1)로 판정
 */
export function outcome(tokens: Tokens, roundsCompleted: number): Outcome {
  const won = (c: TeamColor) => tokens[c].interception >= 2;
  const lost = (c: TeamColor) => tokens[c].miscommunication >= 2;
  const points = (c: TeamColor) => tokens[c].interception - tokens[c].miscommunication;

  const anyCondition = won('white') || won('black') || lost('white') || lost('black');
  if (!anyCondition) {
    if (roundsCompleted < MAX_ROUNDS) return { status: 'ongoing' };
    return byPoints();
  }

  // 각 팀이 승리로 이어지는 조건: 내가 2번 가로채기 또는 상대가 오해 2개
  const claims = (c: TeamColor) => won(c) || lost(otherColor(c));
  const conflicted =
    (won('white') && lost('white')) || (won('black') && lost('black')) || (claims('white') && claims('black'));
  if (conflicted) return byPoints();
  return { status: 'win', winner: claims('white') ? 'white' : 'black', by: 'tokens' };

  function byPoints(): Outcome {
    const diff = points('white') - points('black');
    if (diff === 0) return { status: 'keywords' };
    return { status: 'win', winner: diff > 0 ? 'white' : 'black', by: 'points' };
  }
}

export const isDecryptoNotes = (x: unknown): x is DecryptoNotes =>
  typeof x === 'object' &&
  x !== null &&
  (x as DecryptoNotes).version === 1 &&
  ((x as DecryptoNotes).ourColor === 'white' || (x as DecryptoNotes).ourColor === 'black') &&
  Array.isArray((x as DecryptoNotes).sides?.white) &&
  Array.isArray((x as DecryptoNotes).sides?.black);
