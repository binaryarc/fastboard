// 낸 카드를 눌러 라운드 점수를 계산하는 카드 판(ADR-004). 화면은 CardHelper.tsx, 점수식은 engine.ts
import type { PIECE_COLORS } from '../demo';
import { expeditionScore, flipSevenScore, type CardGame } from './engine';

export interface Card {
  id: string;
  /** 버튼 글자 */
  label: string;
  /** 화면 낭독기가 읽는 이름 */
  name: string;
}

export interface CardGroup {
  label: string;
  hint?: string;
  color?: (typeof PIECE_COLORS)[number];
  cards: Card[];
  /** 묶음마다 점수가 따로 있으면(로스트 시티의 탐험) 그 점수 */
  score?: (held: string[]) => number;
}

export interface CardPad {
  guide: string;
  groups: CardGroup[];
  /** 한 장뿐인 카드라 한 사람만 낼 수 있다 */
  unique?: boolean;
  /** 이 묶음에서 누를 수 있는 최대 장수 */
  limit?: { group: number; max: number };
  /** 누르면 다른 카드를 모두 빼고 0점이 되는 버튼 */
  zero?: Card;
  score: (held: string[]) => number;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** 누른 카드 중 머리글자가 prefix인 것의 숫자들 */
const valuesOf = (held: string[], prefix: string) =>
  held.filter((id) => id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length))).map((id) => Number(id.slice(prefix.length)));

const EXPEDITIONS = [
  ['yellow', '노랑'],
  ['blue', '파랑'],
  ['white', '하양'],
  ['green', '초록'],
  ['red', '빨강'],
  ['purple', '보라'],
] as const;

const expeditions: CardGroup[] = EXPEDITIONS.map(([color, label]) => ({
  label,
  color,
  ...(color === 'purple' ? { hint: '보라색이 든 판에서만' } : {}),
  cards: [
    ...range(1, 3).map((n) => ({ id: `${color}-r${n}`, label: '연구', name: `${label} 연구 ${n}` })),
    ...range(2, 10).map((n) => ({ id: `${color}-${n}`, label: `${n}`, name: `${label} ${n}` })),
  ],
  score: (held) => expeditionScore(valuesOf(held, `${color}-`), valuesOf(held, `${color}-r`).length),
}));

const NUMBERS: CardGroup = {
  label: '숫자 카드',
  hint: '7장을 모으면 +15점',
  cards: range(0, 12).map((n) => ({ id: `n${n}`, label: `${n}`, name: `숫자 ${n}` })),
};
const MODIFIERS: CardGroup = {
  label: '점수 카드',
  color: 'orange',
  cards: [
    ...[2, 4, 6, 8, 10].map((n) => ({ id: `p${n}`, label: `+${n}`, name: `점수 +${n}` })),
    { id: 'x2', label: '×2', name: '점수 ×2' },
  ],
};

export const CARD_PADS: Record<CardGame, CardPad> = {
  'lost-cities': {
    guide: '탐험마다 자기 앞에 놓은 카드를 모두 누르세요. 탐험 비용 20점, 연구 카드 배수, 8장 보너스까지 계산합니다.',
    groups: expeditions,
    unique: true,
    score: (held) => expeditions.reduce((sum, g) => sum + g.score!(held), 0),
  },
  'flip-seven': {
    guide: '라운드가 끝났을 때 자기 앞에 있는 카드를 모두 누르세요.',
    groups: [NUMBERS, MODIFIERS],
    limit: { group: 0, max: 7 },
    zero: { id: 'bust', label: '버스트', name: '버스트' },
    score: (held) =>
      held.includes('bust') ? 0 : flipSevenScore(valuesOf(held, 'n'), valuesOf(held, 'p'), held.includes('x2')),
  },
};

/** 카드를 누르거나 뺀다. 0점 버튼은 다른 카드와 함께 있을 수 없다 */
export function toggleCard(pad: CardPad, held: string[], id: string): string[] {
  if (held.includes(id)) return held.filter((h) => h !== id);
  if (id === pad.zero?.id) return [id];
  return [...held.filter((h) => h !== pad.zero?.id), id];
}

/** player가 지금 누를 수 없는 카드 */
export function blockedCards(pad: CardPad, hands: string[][], player: number): Set<string> {
  const mine = hands[player];
  const blocked = new Set(pad.unique ? hands.flatMap((h, i) => (i === player ? [] : h)) : []);
  if (pad.limit) {
    const ids = pad.groups[pad.limit.group].cards.map((c) => c.id);
    if (ids.filter((id) => mine.includes(id)).length >= pad.limit.max) {
      for (const id of ids) if (!mine.includes(id)) blocked.add(id);
    }
  }
  return blocked;
}
