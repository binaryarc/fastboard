// 인쇄용 빈 점수표 구조. 페이지(src/pages/games/[slug]/print.astro)는 이 결과를 표로 그리기만 한다.
// "{게임} 종이", "{게임} 점수판 pdf" 검색 의도(종이에 인쇄해 쓰기)에 대응한다.

import type { CardGame } from './score/engine';
import { CARD_PADS } from './score/cards';
import { CLUE_EDITIONS, GROUPS, MAX_PLAYERS as CLUE_MAX_PLAYERS } from './notes/clue';

export interface PrintGameInput {
  name: string;
  players: { min: number; max: number };
  scoring:
    | { type: 'categories'; categories: { id: string; label: string; hint?: string; color?: string }[]; lowerIsBetter?: boolean }
    | { type: 'rounds'; defaultRounds: number; lowerIsBetter?: boolean; helper?: CardGame; target?: number }
    | { type: 'notes'; template: 'decrypto' | 'skull-king' | 'clue' | 'tichu' };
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
  | (SheetBase & {
      kind: 'table';
      rows: PrintRow[];
      subColumns?: string[];
      /** 이름 아래 작은 칸이 있을 때 첫 칸의 머리글. 없으면 '라운드' */
      rowHead?: string;
      /** 종이 한 장에 넣는 판 수(같은 표를 되풀이). 없으면 1 */
      games?: number;
    })
  | (SheetBase & { kind: 'decrypto'; rounds: number; cluesPerRound: number; sides: string[]; keywords: number })
  | (SheetBase & {
      kind: 'clue';
      /** 종이 한 장에 나란히 인쇄하는 부수 */
      copies: number;
      editions: { id: string; label: string; hint: string; groups: { label: string; items: string[] }[] }[];
    });

/** 종이 라운드형 점수표에 주는 최소 줄 수 */
const MIN_PRINT_ROUNDS = 10;
const SKULL_KING_ROUNDS = 10;
const DECRYPTO_ROUNDS = 8;
const TICHU_ROUNDS = 15;

/** 항목이 이만큼 이하면 표가 짧아 종이가 많이 남으므로 한 장에 여러 판을 넣는다 */
const SHORT_CATEGORIES = 4;
/** 한 장에 들어가는 항목 줄 수(머리·합계 줄과 여백을 뺀 값). A4와 레터 용지 모두 한 장에 들어가는 값이다 */
const CATEGORY_ROWS_PER_PAGE = 13;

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
      games: s.categories.length <= SHORT_CATEGORIES ? Math.floor(CATEGORY_ROWS_PER_PAGE / s.categories.length) : 1,
      notes: s.lowerIsBetter ? ['합계가 가장 낮은 사람이 이깁니다.'] : [],
    };
  }

  if (s.type === 'rounds' && s.helper === 'lost-cities') {
    return {
      kind: 'table',
      playerColumns: g.players.max,
      orientation: 'portrait',
      rowHead: '탐험',
      subColumns: Array.from({ length: s.defaultRounds }, (_, i) => `${i + 1}라운드`),
      rows: [...CARD_PADS[s.helper].groups.map((c) => ({ label: c.label, hint: c.hint })), TOTAL],
      games: 2,
      notes: [
        '탐험마다 (숫자 합 - 20) × (연구 카드 수 + 1)을 적습니다. 그 탐험의 카드가 8장 이상이면 20점을 더합니다.',
        '카드를 한 장도 놓지 않은 탐험은 0점입니다. 세 라운드 합계가 높은 사람이 이깁니다.',
      ],
    };
  }

  if (s.type === 'rounds') {
    const n = Math.max(s.defaultRounds, MIN_PRINT_ROUNDS);
    return {
      kind: 'table',
      playerColumns,
      orientation: 'portrait',
      rows: [...Array.from({ length: n }, (_, i) => ({ label: `${i + 1}라운드` })), TOTAL],
      notes: [
        ...(s.lowerIsBetter ? ['점수가 낮은 사람이 이깁니다. 끝나는 점수를 미리 정해 두세요.'] : []),
        ...(s.helper === 'flip-seven'
          ? ['숫자 합을 구하고, ×2 카드가 있으면 두 배로 한 뒤, 더하기 카드를 더합니다. 숫자 7장을 모았으면 15점을 더합니다.']
          : []),
        ...(s.target ? [`누군가 ${s.target}점 이상이 된 라운드까지 하고, 점수가 가장 높은 사람이 이깁니다. 1위가 동점이면 모두 한 라운드 더 합니다.`] : []),
      ],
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

  if (s.template === 'tichu') {
    return {
      kind: 'table',
      playerColumns: 2,
      orientation: 'portrait',
      subColumns: ['카드', '티츄', '누계'],
      rows: Array.from({ length: TICHU_ROUNDS }, (_, i) => ({ label: `${i + 1}라운드` })),
      notes: [
        '이름 칸에 마주 앉은 두 사람을 한 팀으로 적습니다. 카드 점수는 두 팀 합이 100점입니다.',
        '같은 팀이 1·2등이면 카드 칸에 200과 0을 적습니다. 티츄는 성공하면 +, 실패하면 -로 스몰 100, 라지 200입니다.',
      ],
    };
  }

  if (s.template === 'clue') {
    return {
      kind: 'clue',
      playerColumns: CLUE_MAX_PLAYERS,
      orientation: 'landscape',
      copies: 2,
      editions: Object.entries(CLUE_EDITIONS).map(([id, e]) => ({
        id,
        label: e.label,
        hint: e.hint,
        groups: GROUPS.map((g) => ({ label: g.label, items: e.names.slice(g.start, g.start + g.count) })),
      })),
      notes: [],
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
