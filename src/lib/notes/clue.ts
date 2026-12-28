// 클루 추리 노트 — 순수 함수만 둔다(ADR-011). 저장은 lib/score/storage, 화면은 ClueSheet.
// 직접 적은 표시(marks)와 추리 기록(suggestions)만 저장하고, 자동 표시는 볼 때마다 다시 계산한다.
// 그래서 기록 하나를 지우면 그 기록에서 나온 표시도 함께 사라진다.
import { normalizePlayers } from '../score/engine';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

/** 표시: 가지고 있음 / 없음 / 셋 중 하나일 수 있음 / 모름 */
export type Mark = 'yes' | 'no' | 'maybe' | '';
export type Edition = 'new' | 'classic';

/** 카드 묶음. 봉투에는 묶음마다 1장씩 들어 있다 */
export const GROUPS = [
  { id: 'who', label: '누가', start: 0, count: 6 },
  { id: 'what', label: '무엇으로', start: 6, count: 6 },
  { id: 'where', label: '어디에서', start: 12, count: 9 },
] as const;
export const CARD_COUNT = 21;
/** 봉투 3장을 뺀, 나눠 주는 카드 수 */
const DEALT_CARDS = CARD_COUNT - GROUPS.length;

/** 한글판 카드 이름. new: 2023년 신판(F6420) 추리 노트 순서, classic: 그 전 한글판(해즈브로 코리아 게임 가이드) */
export const CLUE_EDITIONS: Record<Edition, { label: string; hint: string; names: string[] }> = {
  new: {
    label: '신판',
    hint: '연회장·온실·당구장이 있는 판',
    names: [
      '그린', '머스터드', '피콕', '플럼', '스칼렛', '화이트',
      '촛대', '단검', '파이프', '권총', '밧줄', '렌치',
      '연회장', '당구장', '온실', '식당', '로비', '주방', '서재', '거실', '개인 사무실',
    ],
  },
  classic: {
    label: '구판',
    hint: '차고·침실·욕실이 있는 판',
    names: [
      '그린', '머스타드', '피콕', '플럼', '스칼렛', '화이트',
      '촛대', '단검', '파이프', '권총', '밧줄', '렌치',
      '마당', '게임룸', '서재', '식당', '차고', '거실', '부엌', '침실', '욕실',
    ],
  },
};

/** 추리(질문) 한 번의 기록. 사람은 자리 번호(0 = 나, 이후 시계 방향) */
export interface Suggestion {
  asker: number;
  /** 용의자·도구·방 카드의 줄 번호 */
  cards: [number, number, number];
  /** 카드를 보여 준 사람. null이면 아무도 못 보여 줌 */
  shower: number | null;
  /** 내가 본 카드의 줄 번호. 못 봤으면 null */
  seen: number | null;
}

export interface ClueNotes {
  version: 1;
  edition: Edition;
  /** 카드 이름 21개(GROUPS 순서) */
  names: string[];
  /** players[0]은 나. 이후 내 왼쪽부터 시계 방향 */
  players: string[];
  /** 직접 적은 표시 marks[카드][열]. 열은 플레이어, 바닥 카드가 있는 인원이면 마지막 열이 바닥 */
  marks: Mark[][];
  suggestions: Suggestion[];
  startedAt: string;
}

/** 누구 손에도 가지 않는 카드 수. 2인은 4장을 따로 두고, 구판은 똑같이 나눈 뒤 남은 카드를 공개한다 */
export function tableCardCount(edition: Edition, players: number): number {
  if (players === 2) return 4;
  return edition === 'classic' ? DEALT_CARDS % players : 0;
}

const columnsOf = (n: ClueNotes) => n.players.length + (tableCardCount(n.edition, n.players.length) > 0 ? 1 : 0);

export function createClueNotes(names: string[], edition: Edition, cardNames: string[], now: string): ClueNotes {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    throw new RangeError(`플레이어 수는 ${MIN_PLAYERS}~${MAX_PLAYERS}명이어야 합니다`);
  }
  const defaults = CLUE_EDITIONS[edition].names;
  const cols = names.length + (tableCardCount(edition, names.length) > 0 ? 1 : 0);
  return {
    version: 1,
    edition,
    names: defaults.map((d, i) => cardNames[i]?.trim() || d),
    players: normalizePlayers(names),
    marks: defaults.map(() => Array<Mark>(cols).fill('')),
    suggestions: [],
    startedAt: now,
  };
}

const NEXT: Record<Mark, Mark> = { '': 'no', no: 'yes', yes: 'maybe', maybe: '' };
/** 눌렀을 때의 다음 표시. 자동 ?는 지워도 다시 붙으므로 빈칸에서 누른 것으로 본다 */
export const nextMark = (m: Mark, auto = false): Mark => NEXT[auto && m === 'maybe' ? '' : m];

export function setMark(notes: ClueNotes, card: number, column: number, mark: Mark): ClueNotes {
  if (notes.marks[card]?.[column] === undefined) throw new RangeError(`없는 칸: ${card}, ${column}`);
  return {
    ...notes,
    marks: notes.marks.map((row, i) => (i === card ? row.map((m, c) => (c === column ? mark : m)) : row)),
  };
}

/** 내 카드 고르기·취소 */
export const toggleHand = (notes: ClueNotes, card: number): ClueNotes =>
  setMark(notes, card, 0, notes.marks[card]?.[0] === 'yes' ? '' : 'yes');

const inGroup = (card: number, g: (typeof GROUPS)[number]) => card >= g.start && card < g.start + g.count;

export function addSuggestion(notes: ClueNotes, s: Suggestion): ClueNotes {
  const seat = (p: number) => Number.isInteger(p) && p >= 0 && p < notes.players.length;
  if (!seat(s.asker) || (s.shower !== null && (!seat(s.shower) || s.shower === s.asker))) {
    throw new RangeError('질문한 사람과 보여 준 사람이 올바르지 않습니다');
  }
  if (!GROUPS.every((g, i) => inGroup(s.cards[i], g))) throw new RangeError('묶음마다 카드 1장씩 골라야 합니다');
  if (s.seen !== null && (s.shower === null || !s.cards.includes(s.seen))) {
    throw new RangeError('본 카드는 질문한 세 장 중 하나여야 합니다');
  }
  return { ...notes, suggestions: [...notes.suggestions, s] };
}

export const removeSuggestion = (notes: ClueNotes, index: number): ClueNotes => ({
  ...notes,
  suggestions: notes.suggestions.filter((_, i) => i !== index),
});

/** 카드를 보여 주지 못하고 넘긴 사람들(질문한 사람 왼쪽부터 보여 준 사람 전까지) */
function passersOf(s: Suggestion, players: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < players; i++) {
    const p = (s.asker + i) % players;
    if (p === s.shower) break;
    out.push(p);
  }
  return out;
}

export interface Deduction {
  /** 화면에 보일 표시 cells[카드][열] */
  cells: Mark[][];
  /** 카드 상태: 누군가의 카드 / 봉투 속 답 / 아직 모름 */
  status: ('held' | 'answer' | 'open')[];
  /** 묶음별 답 카드의 줄 번호. 모르면 null */
  answers: (number | null)[];
  /** 묶음별 남은 후보 수 */
  candidates: number[];
  columns: number;
}

/** 직접 적은 표시와 추리 기록에서 확실한 것만 이끌어 낸다. 직접 적은 표시가 항상 우선한다 */
export function deduce(notes: ClueNotes): Deduction {
  const players = notes.players.length;
  const columns = columnsOf(notes);
  const tableCards = tableCardCount(notes.edition, players);
  // ?는 확실한 정보가 아니므로 계산에서는 빈칸으로 두고 마지막에 다시 얹는다
  const cells: Mark[][] = notes.marks.map((row) => row.map((m) => (m === 'maybe' ? '' : m)));
  const status: Deduction['status'] = notes.names.map(() => 'open');
  let changed = true;
  const put = (card: number, col: number, m: Mark) => {
    if (cells[card][col] !== '') return;
    cells[card][col] = m;
    changed = true;
  };
  const settle = (card: number, st: 'held' | 'answer') => {
    if (status[card] !== 'open') return;
    status[card] = st;
    changed = true;
  };

  // 추리 기록에서 바로 나오는 사실
  for (const s of notes.suggestions) {
    for (const p of passersOf(s, players)) for (const c of s.cards) put(c, p, 'no');
    if (s.shower !== null && s.seen !== null) put(s.seen, s.shower, 'yes');
  }

  while (changed) {
    changed = false;
    // 내 카드를 고르기 시작했으면 고르지 않은 카드는 나에게 없다
    if (cells.some((row) => row[0] === 'yes')) cells.forEach((_, c) => put(c, 0, 'no'));
    // 바닥 카드를 다 찾았으면 나머지는 바닥에 없다
    if (tableCards > 0 && cells.filter((row) => row[players] === 'yes').length >= tableCards) {
      cells.forEach((_, c) => put(c, players, 'no'));
    }
    cells.forEach((row, c) => {
      if (row.includes('yes')) {
        for (let p = 0; p < columns; p++) put(c, p, 'no');
        settle(c, 'held');
      } else if (row.every((m) => m === 'no')) {
        settle(c, 'answer');
      } else if (status[c] === 'held') {
        // 봉투에 없는 카드인데 가질 수 있는 사람이 하나뿐
        const free = row.flatMap((m, p) => (m === '' ? [p] : []));
        if (free.length === 1) put(c, free[0], 'yes');
      } else if (status[c] === 'answer') {
        for (let p = 0; p < columns; p++) put(c, p, 'no');
      }
    });
    for (const g of GROUPS) {
      const idx = Array.from({ length: g.count }, (_, i) => g.start + i);
      if (idx.some((c) => status[c] === 'answer')) idx.forEach((c) => settle(c, 'held'));
      else {
        const open = idx.filter((c) => status[c] === 'open');
        if (open.length === 1) settle(open[0], 'answer');
      }
    }
    // 보여 준 사람에게 세 장 중 두 장이 없으면 나머지 한 장을 가진 것이다
    for (const s of notes.suggestions) {
      if (s.shower === null) continue;
      const mine = s.cards.map((c) => cells[c][s.shower as number]);
      const left = s.cards.filter((_, i) => mine[i] === '');
      if (!mine.includes('yes') && left.length === 1) put(left[0], s.shower, 'yes');
    }
  }

  // 보여 준 사람의 세 칸 중 아직 모르는 칸에 ?를 단다
  for (const s of notes.suggestions) {
    if (s.shower === null || s.cards.some((c) => cells[c][s.shower as number] === 'yes')) continue;
    for (const c of s.cards) if (cells[c][s.shower] === '') cells[c][s.shower] = 'maybe';
  }
  // 직접 적은 표시가 이긴다(직접 적은 ? 포함)
  notes.marks.forEach((row, c) => row.forEach((m, p) => m !== '' && (cells[c][p] = m)));

  const answers = GROUPS.map((g) => {
    const i = status.findIndex((st, c) => st === 'answer' && inGroup(c, g));
    return i < 0 ? null : i;
  });
  const candidates = GROUPS.map((g) => status.filter((st, c) => st !== 'held' && inGroup(c, g)).length);
  return { cells, status, answers, candidates, columns };
}

const MARKS: readonly unknown[] = ['yes', 'no', 'maybe', ''];

const isSuggestion = (x: unknown): x is Suggestion => {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Suggestion;
  const numOrNull = (v: unknown) => v === null || typeof v === 'number';
  return typeof s.asker === 'number' && Array.isArray(s.cards) && s.cards.length === 3 && numOrNull(s.shower) && numOrNull(s.seen);
};

export function isClueNotes(x: unknown): x is ClueNotes {
  if (typeof x !== 'object' || x === null) return false;
  const n = x as ClueNotes;
  if (n.version !== 1 || !(n.edition in CLUE_EDITIONS)) return false;
  if (!Array.isArray(n.players) || n.players.length < MIN_PLAYERS || n.players.length > MAX_PLAYERS) return false;
  if (!Array.isArray(n.names) || n.names.length !== CARD_COUNT) return false;
  const cols = columnsOf(n);
  return (
    Array.isArray(n.marks) &&
    n.marks.length === CARD_COUNT &&
    n.marks.every((row) => Array.isArray(row) && row.length === cols && row.every((m) => MARKS.includes(m))) &&
    Array.isArray(n.suggestions) &&
    n.suggestions.every(isSuggestion)
  );
}
