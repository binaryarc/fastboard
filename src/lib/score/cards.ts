// 낸 카드나 남은 타일을 눌러 라운드 점수를 계산하는 판(ADR-004). 화면은 CardHelper.tsx, 점수식은 engine.ts
import type { PIECE_COLORS } from '../demo';
import { expeditionScore, flipSevenScore, rummikubRound, type CardGame } from './engine';

export interface Card {
  id: string;
  /** 버튼 글자 */
  label: string;
  /** 화면 낭독기가 읽는 이름 */
  name: string;
  /** 똑같은 것이 여러 개면 모두 합친 개수. 누를 때마다 하나씩 더하고, 아래 목록에서 뺀다 */
  copies?: number;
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
  /** 단추 글자 "1라운드 카드로 계산"의 가운데 말 */
  by: '카드로' | '타일로';
  groups: CardGroup[];
  /** 한 장뿐인 카드라 한 사람만 낼 수 있다 */
  unique?: boolean;
  /** 이 묶음에서 누를 수 있는 최대 장수 */
  limit?: { group: number; max: number };
  /** 누르면 다른 카드를 모두 빼고 0점이 되는 버튼 */
  zero?: Card;
  /** 한 사람이 누른 것의 점수. round가 있으면 남은 합이다 */
  score: (held: string[]) => number;
  /** 모두의 합을 견줘야 점수가 나오는 게임(루미큐브). 아직 정할 수 없으면 null */
  round?: (sums: number[]) => (number | null)[];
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
    by: '카드로',
    guide: '탐험마다 자기 앞에 놓은 카드를 모두 누르세요. 탐험 비용 20점, 연구 카드 배수, 8장 보너스까지 계산합니다.',
    groups: expeditions,
    unique: true,
    score: (held) => expeditions.reduce((sum, g) => sum + g.score!(held), 0),
  },
  'flip-seven': {
    by: '카드로',
    guide: '라운드가 끝났을 때 자기 앞에 있는 카드를 모두 누르세요.',
    groups: [NUMBERS, MODIFIERS],
    limit: { group: 0, max: 7 },
    zero: { id: 'bust', label: '버스트', name: '버스트' },
    score: (held) =>
      held.includes('bust') ? 0 : flipSevenScore(valuesOf(held, 'n'), valuesOf(held, 'p'), held.includes('x2')),
  },
  rummikub: {
    by: '타일로',
    guide: '받침대에 남은 타일을 모두 누르세요. 색은 상관없습니다. 타일을 다 낸 사람은 비워 둡니다.',
    groups: [
      {
        label: '남은 타일',
        hint: '조커는 30점',
        cards: [
          ...range(1, 13).map((n) => ({ id: `t${n}`, label: `${n}`, name: `${n}`, copies: 8 })),
          { id: 'joker', label: '조커', name: '조커', copies: 2 },
        ],
      },
    ],
    score: (held) =>
      valuesOf(held, 't').reduce((a, b) => a + b, 0) + held.filter((id) => id === 'joker').length * 30,
    round: rummikubRound,
  },
};

/** 카드를 누르거나 뺀다. 0점 버튼은 다른 카드와 함께 있을 수 없다 */
export function toggleCard(pad: CardPad, held: string[], id: string): string[] {
  if (pad.groups.some((g) => g.cards.some((c) => c.id === id && c.copies))) return [...held, id];
  if (held.includes(id)) return held.filter((h) => h !== id);
  if (id === pad.zero?.id) return [id];
  return [...held.filter((h) => h !== pad.zero?.id), id];
}

/** 여러 번 누른 것 가운데 하나만 뺀다 */
export const removeCard = (held: string[], index: number): string[] => held.filter((_, i) => i !== index);

/** player가 지금 누를 수 없는 카드 */
export function blockedCards(pad: CardPad, hands: string[][], player: number): Set<string> {
  const mine = hands[player];
  const blocked = new Set(pad.unique ? hands.flatMap((h, i) => (i === player ? [] : h)) : []);
  const all = hands.flat();
  for (const c of pad.groups.flatMap((g) => g.cards)) {
    if (c.copies && all.filter((id) => id === c.id).length >= c.copies) blocked.add(c.id);
  }
  if (pad.limit) {
    const ids = pad.groups[pad.limit.group].cards.map((c) => c.id);
    if (ids.filter((id) => mine.includes(id)).length >= pad.limit.max) {
      for (const id of ids) if (!mine.includes(id)) blocked.add(id);
    }
  }
  return blocked;
}
