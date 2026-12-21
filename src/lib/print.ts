// 인쇄용 빈 점수표 구조. 페이지(src/pages/games/[slug]/print.astro)는 이 결과를 표로 그리기만 한다.
// "{게임} 종이", "{게임} 점수판 pdf" 검색 의도(종이에 인쇄해 쓰기)에 대응한다.

export interface PrintGameInput {
  name: string;
  players: { min: number; max: number };
  scoring:
    | { type: 'categories'; categories: { id: string; label: string; hint?: string; color?: string }[]; lowerIsBetter?: boolean }
    | { type: 'rounds'; defaultRounds: number; lowerIsBetter?: boolean }
    | { type: 'notes'; template: 'decrypto' | 'skull-king' };
}

export interface PrintRow {
  label: string;
  hint?: string;
  color?: string;
  /** 합계 줄 */
  total?: boolean;
}

interface SheetBase {
  playerColumns: number;
  orientation: 'portrait' | 'landscape';
  /** 표 아래 안내문 */
  notes: string[];
}

export type PrintSheet =
  | (SheetBase & { kind: 'table'; rows: PrintRow[]; subColumns?: string[] })
  | (SheetBase & { kind: 'decrypto'; rounds: number; cluesPerRound: number; sides: string[]; keywords: number });

/** 종이 라운드형 점수표에 주는 최소 줄 수 */
const MIN_PRINT_ROUNDS = 10;
const SKULL_KING_ROUNDS = 10;
const DECRYPTO_ROUNDS = 8;

const TOTAL: PrintRow = { label: '합계', total: true };

// 손님 수가 늘어도 쓸 수 있게 최소 4칸, A4 한 장에 들어가게 최대 10칸
const playerColumnsOf = (max: number) => Math.min(10, Math.max(4, max));

export function printSheetOf(g: PrintGameInput): PrintSheet {
  const playerColumns = playerColumnsOf(g.players.max);
  const s = g.scoring;

  if (s.type === 'categories') {
    return {
      kind: 'table',
      playerColumns,
      orientation: 'portrait',
      rows: [...s.categories.map((c) => ({ label: c.label, hint: c.hint, color: c.color })), TOTAL],
      notes: s.lowerIsBetter ? ['합계가 가장 낮은 사람이 이깁니다.'] : [],
    };
  }

  if (s.type === 'rounds') {
    const n = Math.max(s.defaultRounds, MIN_PRINT_ROUNDS);
    return {
      kind: 'table',
      playerColumns,
      orientation: 'portrait',
      rows: [...Array.from({ length: n }, (_, i) => ({ label: `${i + 1}라운드` })), TOTAL],
      notes: s.lowerIsBetter ? ['점수가 낮은 사람이 이깁니다. 끝나는 점수를 미리 정해 두세요.'] : [],
    };
  }

  if (s.template === 'skull-king') {
    return {
      kind: 'table',
      playerColumns,
      orientation: 'landscape',
      subColumns: ['예측', '획득', '점수'],
      rows: [
        ...Array.from({ length: SKULL_KING_ROUNDS }, (_, i) => ({ label: `${i + 1}라운드`, hint: `카드 ${i + 1}장` })),
        TOTAL,
      ],
      notes: [
        '예측이 맞으면 20점×예측, 틀리면 차이마다 -10점. 0을 예측했다면 맞으면 10점×카드 수, 틀리면 -10점×카드 수.',
        '보너스는 예측을 맞혔을 때만 점수 칸에 더해 적습니다.',
      ],
    };
  }

  return {
    kind: 'decrypto',
    playerColumns,
    orientation: 'portrait',
    rounds: DECRYPTO_ROUNDS,
    cluesPerRound: 3,
    sides: ['우리 팀', '상대 팀'],
    keywords: 4,
    notes: ['팀마다 한 장씩 씁니다. 1라운드에는 상대 팀 코드를 추측하지 않습니다.'],
  };
}
