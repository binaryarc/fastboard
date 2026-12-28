import { describe, expect, it } from 'vitest';
import {
  addRound,
  breakTie,
  canRank,
  createSheet,
  filledCounts,
  normalizePlayers,
  parseScore,
  rankPlayers,
  removeLastRound,
  setValue,
  tiedLeaders,
  totals,
  type ScoringDef,
} from './engine';

const categories: ScoringDef = {
  type: 'categories',
  categories: [
    { id: 'military', label: '군사' },
    { id: 'coins', label: '금화' },
  ],
};
const rounds: ScoringDef = { type: 'rounds', defaultRounds: 2 };
const NOW = '2026-12-20T00:00:00.000Z';

describe('createSheet', () => {
  it('카테고리형은 카테고리마다 행을 만들고 값은 비워 둔다', () => {
    const s = createSheet('7w', categories, ['A', 'B', 'C'], NOW);
    expect(s.rows.map((r) => r.id)).toEqual(['military', 'coins']);
    expect(s.values.military).toEqual([null, null, null]);
    expect(s.kind).toBe('categories');
  });

  it('라운드형은 기본 라운드 수만큼 행을 만든다', () => {
    const s = createSheet('free', rounds, ['A', 'B'], NOW);
    expect(s.rows.map((r) => r.label)).toEqual(['1라운드', '2라운드']);
  });

  it('플레이어가 없으면 거부한다', () => {
    expect(() => createSheet('free', rounds, [], NOW)).toThrow();
  });
});

describe('normalizePlayers', () => {
  it('빈 이름은 기본 이름으로, 긴 이름은 12자로 자른다', () => {
    expect(normalizePlayers(['  ', '가나다라마바사아자차카타파하'])).toEqual([
      '플레이어 1',
      '가나다라마바사아자차카타',
    ]);
  });
});

describe('setValue', () => {
  it('원본을 바꾸지 않고 새 시트를 반환한다', () => {
    const s = createSheet('7w', categories, ['A', 'B'], NOW);
    const next = setValue(s, 'military', 1, 5);
    expect(next.values.military).toEqual([null, 5]);
    expect(s.values.military).toEqual([null, null]);
  });

  it('없는 행·범위 밖 플레이어·유한하지 않은 값은 거부한다', () => {
    const s = createSheet('7w', categories, ['A', 'B'], NOW);
    expect(() => setValue(s, 'nope', 0, 1)).toThrow();
    expect(() => setValue(s, 'military', 2, 1)).toThrow();
    expect(() => setValue(s, 'military', -1, 1)).toThrow();
    expect(() => setValue(s, 'military', 0, Number.NaN)).toThrow();
    expect(() => setValue(s, 'military', 0, Infinity)).toThrow();
  });
});

describe('totals', () => {
  it('빈 칸은 0으로 보고 음수도 합산한다', () => {
    let s = createSheet('7w', categories, ['A', 'B'], NOW);
    s = setValue(s, 'military', 0, -3);
    s = setValue(s, 'coins', 0, 4);
    s = setValue(s, 'coins', 1, 2);
    expect(totals(s)).toEqual([1, 2]);
  });
});

describe('rounds', () => {
  it('라운드를 추가·삭제한다', () => {
    let s = createSheet('free', rounds, ['A', 'B'], NOW);
    s = addRound(s);
    expect(s.rows.at(-1)).toEqual({ id: 'r3', label: '3라운드' });
    expect(s.values.r3).toEqual([null, null]);
    s = removeLastRound(s);
    expect(s.rows).toHaveLength(2);
    expect(s.values.r3).toBeUndefined();
  });

  it('마지막 1라운드는 지우지 않는다', () => {
    let s = createSheet('free', { type: 'rounds', defaultRounds: 1 }, ['A'], NOW);
    s = removeLastRound(s);
    expect(s.rows).toHaveLength(1);
  });

  it('카테고리형에는 라운드를 추가할 수 없다', () => {
    const s = createSheet('7w', categories, ['A'], NOW);
    expect(() => addRound(s)).toThrow();
  });
});

describe('rankPlayers', () => {
  it('높은 점수가 1위이고 동점은 같은 순위(1,1,3)를 받는다', () => {
    expect(rankPlayers([10, 30, 30, 5])).toEqual([3, 1, 1, 4]);
  });

  it('lowerIsBetter이면 낮은 점수가 1위다', () => {
    expect(rankPlayers([10, 30, 5], true)).toEqual([2, 3, 1]);
  });

  it('빈 배열은 빈 배열', () => {
    expect(rankPlayers([])).toEqual([]);
  });
});

describe('parseScore', () => {
  it('정수·음수·부호·공백을 처리한다', () => {
    expect(parseScore('12')).toBe(12);
    expect(parseScore(' -3 ')).toBe(-3);
    expect(parseScore('+5')).toBe(5);
    expect(parseScore('')).toBeNull();
  });

  it('숫자가 아니거나 너무 큰 값은 invalid', () => {
    expect(parseScore('abc')).toBe('invalid');
    expect(parseScore('1e3')).toBe('invalid');
    expect(parseScore('1000000')).toBe('invalid');
  });
});

describe('동점 규칙', () => {
  it('1위가 둘 이상일 때만 그 사람들을 알려 준다', () => {
    expect(tiedLeaders([1, 1, 3])).toEqual([0, 1]);
    expect(tiedLeaders([1, 2, 2])).toEqual([]);
    expect(tiedLeaders([])).toEqual([]);
  });

  it('많은 쪽 또는 적은 쪽이 이기고, 나머지 순위는 그대로 둔다', () => {
    expect(breakTie([1, 1, 3], [{ values: [2, 5, null] }])).toEqual([2, 1, 3]);
    expect(breakTie([1, 1, 3], [{ values: [11, 13, null], lowerIsBetter: true }])).toEqual([1, 2, 3]);
  });

  it('첫 기준도 같으면 다음 기준으로 가리고, 끝까지 같으면 공동 1위', () => {
    expect(breakTie([1, 1], [{ values: [3, 3] }, { values: [0, 10] }])).toEqual([2, 1]);
    expect(breakTie([1, 1], [{ values: [3, 3] }, { values: [10, 10] }])).toEqual([1, 1]);
    expect(breakTie([1, 1, 1], [{ values: [4, 4, 2] }])).toEqual([1, 1, 3]);
  });

  it('동점인 사람 중 한 명이라도 비워 두면 그 기준부터는 쓰지 않는다', () => {
    expect(breakTie([1, 1], [{ values: [3, null] }, { values: [10, 0] }])).toEqual([1, 1]);
  });
});

describe('순위를 보여 줄 때', () => {
  it('사람마다 적은 칸 수를 센다(0점도 적은 칸이다)', () => {
    let s = createSheet('7w', categories, ['A', 'B'], NOW);
    s = setValue(s, 'military', 0, 0);
    s = setValue(s, 'coins', 0, 4);
    s = setValue(s, 'coins', 1, 2);
    expect(filledCounts(s)).toEqual([2, 1]);
  });

  it('모두 같은 수만큼, 한 칸이라도 적었을 때만 순위를 낸다', () => {
    expect(canRank([0, 0])).toBe(false);
    expect(canRank([2, 1])).toBe(false);
    expect(canRank([2, 2])).toBe(true);
    expect(canRank([])).toBe(false);
  });
});
