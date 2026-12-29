import { describe, expect, it } from 'vitest';
import {
  addRound,
  breakTie,
  canRank,
  createSheet,
  editNames,
  editPlayers,
  fillBonus,
  filledCounts,
  normalizePlayers,
  parseScore,
  rankPlayers,
  removeLastRound,
  scienceScore,
  setValue,
  tiedLeaders,
  totals,
  winnerFix,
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

describe('진행 중에 사람 고치기', () => {
  it('이름을 비우면 원래 이름을, 새 사람은 겹치지 않는 기본 이름을 쓴다', () => {
    expect(editNames(['진', '플레이어 2', '플레이어 3'], [
      { from: 1, name: ' ' },
      { from: 2, name: ' 곰 ' },
      { from: null, name: '' },
      { from: null, name: '아주아주아주아주아주긴이름' },
    ])).toEqual(['플레이어 2', '곰', '플레이어 3', '아주아주아주아주아주긴이']);
  });

  it('적은 점수는 그 사람을 따라가고, 새 사람은 빈칸으로 시작한다', () => {
    let s = createSheet('7w', categories, ['A', 'B', 'C'], NOW);
    s = setValue(s, 'military', 0, 1);
    s = setValue(s, 'military', 1, 2);
    s = setValue(s, 'military', 2, 3);
    const next = editPlayers(s, [{ from: 2, name: 'C' }, { from: 1, name: '비' }, { from: null, name: '새' }]);
    expect(next.players).toEqual(['C', '비', '새']);
    expect(next.values.military).toEqual([3, 2, null]);
    expect(next.values.coins).toEqual([null, null, null]);
    expect(s.players).toEqual(['A', 'B', 'C']);
  });

  it('아무도 남지 않거나 너무 많으면 거부한다', () => {
    const s = createSheet('7w', categories, ['A'], NOW);
    expect(() => editPlayers(s, [])).toThrow(RangeError);
    expect(() => editPlayers(s, Array.from({ length: 13 }, () => ({ from: null, name: '' })))).toThrow(RangeError);
  });
});

describe('자동 보너스 칸', () => {
  const upper: ScoringDef = {
    type: 'categories',
    categories: [
      { id: 'ones', label: '1' },
      { id: 'sixes', label: '6' },
      { id: 'bonus', label: '보너스', bonus: { of: ['ones', 'sixes'], min: 20, score: 35 } },
      { id: 'choice', label: '초이스' },
    ],
  };
  const play = (...cells: [string, number, number | null][]) =>
    fillBonus(cells.reduce((s, [id, p, v]) => setValue(s, id, p, v), createSheet('y', upper, ['A', 'B'], NOW)), upper);

  it('기준에 닿으면 바로, 다 적고도 못 닿으면 0점, 그 전에는 비워 둔다', () => {
    expect(play(['sixes', 0, 20]).values.bonus).toEqual([35, null]);
    expect(play(['sixes', 0, 12], ['ones', 0, 3], ['choice', 1, 9]).values.bonus).toEqual([0, null]);
  });

  it('점수를 고쳐 기준 아래로 내려가면 보너스도 사라진다', () => {
    const before = play(['sixes', 0, 20]);
    expect(fillBonus(setValue(before, 'sixes', 0, 12), upper).values.bonus).toEqual([null, null]);
  });

  it('자동 칸은 적은 칸 수에 넣지 않는다', () => {
    expect(filledCounts(play(['sixes', 0, 20], ['ones', 1, 3]), ['bonus'])).toEqual([1, 1]);
  });

  it('자동 칸이 없는 게임은 시트를 그대로 돌려준다', () => {
    const s = createSheet('7w', categories, ['A'], NOW);
    expect(fillBonus(s, categories)).toBe(s);
  });
});

describe('합이 0이어야 하는 라운드의 승자 점수', () => {
  it('한 명만 비고 나머지가 모두 잃었으면 그 사람이 승자다', () => {
    expect(winnerFix([-11, null, -5, -30])).toEqual({ player: 1, score: 46 });
  });

  it('다 적었는데 합이 0이 아니면 승자 점수를 고쳐 준다', () => {
    expect(winnerFix([-11, 45, -5, -30])).toEqual({ player: 1, score: 46 });
    expect(winnerFix([-11, 46, -5, -30])).toBeNull();
  });

  it('승자를 알 수 없으면 아무것도 권하지 않는다', () => {
    expect(winnerFix([null, null, -5])).toBeNull();
    expect(winnerFix([10, null, -5])).toBeNull();
    expect(winnerFix([10, 20, -5])).toBeNull();
    expect(winnerFix([null, 0])).toBeNull();
    expect(winnerFix([null])).toBeNull();
  });
});

// 근거: 세븐 원더스 공식 룰북(Repos Production 2020, 영문) 8쪽 "Green Cards"
describe('scienceScore', () => {
  it('같은 기호는 개수의 제곱, 서로 다른 3종 한 세트는 7점(룰북 예시: 3·2·1개 = 21점)', () => {
    expect(scienceScore([3, 2, 1])).toBe(21);
    expect(scienceScore([0, 0, 0])).toBe(0);
    expect([1, 2, 3, 4, 5, 6].map((n) => scienceScore([n, 0, 0]))).toEqual([1, 4, 9, 16, 25, 36]);
    expect(scienceScore([2, 2, 2])).toBe(26);
  });

  it('고르는 기호는 점수가 가장 높은 쪽으로 정한다', () => {
    expect(scienceScore([3, 0, 0], 1)).toBe(16); // 4개째
    expect(scienceScore([1, 1, 0], 1)).toBe(10); // 세트 완성
    expect(scienceScore([3, 3, 2], 1)).toBe(48); // 9+9+9+21
    expect(scienceScore([1, 0, 0], 2)).toBe(10); // 1·1·1 세트가 같은 기호 3개(9)보다 높다
  });
});
