import { describe, expect, it } from 'vitest';
import {
  MAX_ROUNDS,
  MAX_TOKENS,
  adjustToken,
  createDecryptoNotes,
  keywordClues,
  outcome,
  parseDigit,
  setLine,
  type Tokens,
} from './decrypto';

const NOW = '2026-12-20T00:00:00.000Z';
const notes = () => createDecryptoNotes('흰 모자', 'white', NOW);
const tokens = (w: [number, number], b: [number, number]): Tokens => ({
  white: { interception: w[0], miscommunication: w[1] },
  black: { interception: b[0], miscommunication: b[1] },
});

describe('createDecryptoNotes', () => {
  it('양 팀 면에 8라운드 × 단서 3줄의 빈 칸을 만든다', () => {
    const n = notes();
    expect(MAX_ROUNDS).toBe(8);
    expect(n.sides.white).toHaveLength(8);
    expect(n.sides.black[7]).toHaveLength(3);
    expect(n.sides.white[0][0]).toEqual({ clue: '', guess: null, answer: null });
    expect(n.round).toBe(1);
    expect(n.teamName).toBe('흰 모자');
  });

  it('팀 이름이 비면 기본 이름을 쓴다', () => {
    expect(createDecryptoNotes('  ', 'black', NOW).teamName).toBe('우리 팀');
  });
});

describe('setLine', () => {
  it('원본을 바꾸지 않고 한 줄만 고친다', () => {
    const n = notes();
    const m = setLine(n, 'black', 1, 2, { clue: '해골', answer: 4 });
    expect(m.sides.black[1][2]).toEqual({ clue: '해골', guess: null, answer: 4 });
    expect(n.sides.black[1][2].clue).toBe('');
  });

  it('범위를 벗어나면 예외', () => {
    expect(() => setLine(notes(), 'white', 8, 0, { clue: 'x' })).toThrow(RangeError);
    expect(() => setLine(notes(), 'white', 0, 3, { clue: 'x' })).toThrow(RangeError);
  });
});

describe('parseDigit', () => {
  it('1~4만 숫자로, 빈 값은 null, 나머지는 invalid', () => {
    expect(parseDigit('3')).toBe(3);
    expect(parseDigit(' ')).toBeNull();
    expect(parseDigit('5')).toBe('invalid');
    expect(parseDigit('a')).toBe('invalid');
  });
});

describe('keywordClues', () => {
  it('정답 번호가 적힌 단서를 키워드 1~4 칸에 라운드 순서대로 모은다', () => {
    let n = notes();
    n = setLine(n, 'white', 0, 0, { clue: '공포 영화', answer: 1 });
    n = setLine(n, 'white', 0, 1, { clue: '곤충', answer: 2 });
    n = setLine(n, 'white', 1, 0, { clue: '저녁 모임', answer: 1 });
    n = setLine(n, 'white', 1, 1, { clue: '양산' }); // 정답 미기록 → 제외
    expect(keywordClues(n, 'white')).toEqual([['공포 영화', '저녁 모임'], ['곤충'], [], []]);
  });
});

describe('adjustToken', () => {
  it('0 아래로 내려가지 않는다', () => {
    const n = adjustToken(notes(), 'black', 'interception', -1);
    expect(n.tokens.black.interception).toBe(0);
    expect(adjustToken(n, 'black', 'interception', 1).tokens.black.interception).toBe(1);
  });
});

describe('토큰 상한', () => {
  it('2개면 승패가 갈리므로 그보다 많이 놓지 않는다', () => {
    let n = notes();
    for (let i = 0; i < 3; i++) n = adjustToken(n, 'white', 'interception', 1);
    expect(n.tokens.white.interception).toBe(MAX_TOKENS);
    expect(MAX_TOKENS).toBe(2);
  });
});

describe('outcome (룰북 승패·동점 규칙)', () => {
  it('조건을 채운 팀이 없으면 진행 중', () => {
    expect(outcome(tokens([1, 1], [0, 1]), 3)).toEqual({ status: 'ongoing' });
  });

  it('가로채기 2개면 승리', () => {
    expect(outcome(tokens([2, 0], [0, 1]), 4)).toEqual({ status: 'win', winner: 'white', by: 'tokens' });
  });

  it('오해 2개면 패배 → 상대 승리', () => {
    expect(outcome(tokens([0, 0], [1, 2]), 4)).toEqual({ status: 'win', winner: 'white', by: 'tokens' });
  });

  it('한 팀이 이기면서 상대가 지는 경우는 그대로 승리', () => {
    expect(outcome(tokens([0, 2], [2, 0]), 5)).toEqual({ status: 'win', winner: 'black', by: 'tokens' });
  });

  it('두 팀이 같은 라운드에 가로채기 2개를 모으면 점수(가로채기 +1, 오해 -1)로 가린다', () => {
    expect(outcome(tokens([2, 1], [2, 0]), 5)).toEqual({ status: 'win', winner: 'black', by: 'points' });
  });

  it('한 팀이 가로채기 2개와 오해 2개를 함께 가지면 점수로 가린다', () => {
    expect(outcome(tokens([2, 2], [1, 0]), 6)).toEqual({ status: 'win', winner: 'black', by: 'points' });
  });

  it('8라운드가 끝나도 승패가 없으면 점수로 가리고, 점수도 같으면 키워드 맞히기', () => {
    expect(outcome(tokens([1, 0], [0, 0]), 8)).toEqual({ status: 'win', winner: 'white', by: 'points' });
    expect(outcome(tokens([1, 1], [0, 0]), 8)).toEqual({ status: 'keywords' });
    expect(outcome(tokens([1, 1], [0, 0]), 7)).toEqual({ status: 'ongoing' });
  });
});
