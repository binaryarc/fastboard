import { describe, expect, it } from 'vitest';
import {
  CLUE_EDITIONS,
  GROUPS,
  addSuggestion,
  createClueNotes,
  deduce,
  isClueNotes,
  nextMark,
  removeSuggestion,
  setMark,
  tableCardCount,
  toggleHand,
  type ClueNotes,
} from './clue';

const NOW = '2026-12-26T10:00:00.000Z';
const make = (players = ['나', '왼쪽', '앞', '오른쪽'], edition: 'new' | 'classic' = 'new') =>
  createClueNotes(players, edition, CLUE_EDITIONS[edition].names, NOW);
/** 카드 이름 → 줄 번호 */
const at = (n: ClueNotes, name: string) => {
  const i = n.names.indexOf(name);
  if (i < 0) throw new Error(`없는 카드: ${name}`);
  return i;
};

describe('카드 목록', () => {
  it('판본마다 용의자 6, 도구 6, 방 9로 21장이고 이름이 겹치지 않는다', () => {
    expect(GROUPS.map((g) => g.count)).toEqual([6, 6, 9]);
    for (const e of Object.values(CLUE_EDITIONS)) {
      expect(e.names).toHaveLength(21);
      expect(new Set(e.names).size).toBe(21);
    }
  });

  it('묶음 시작 위치는 앞 묶음 장수의 합과 같다', () => {
    expect(GROUPS.map((g) => g.start)).toEqual([0, 6, 12]);
  });
});

describe('createClueNotes', () => {
  it('2~6명만 받고 빈 이름을 채운다', () => {
    expect(() => make(['나'])).toThrow(RangeError);
    expect(() => make(Array(7).fill('x'))).toThrow(RangeError);
    const n = make(['', '', '']);
    expect(n.players).toHaveLength(3);
    expect(n.players.every((p) => p.length > 0)).toBe(true);
  });

  it('고친 카드 이름을 쓰고, 비워 두면 판본 이름으로 채운다', () => {
    const names = [...CLUE_EDITIONS.new.names];
    names[0] = '  해리  ';
    names[1] = ' ';
    const n = createClueNotes(['나', '너'], 'new', names, NOW);
    expect(n.names[0]).toBe('해리');
    expect(n.names[1]).toBe(CLUE_EDITIONS.new.names[1]);
  });
});

describe('tableCardCount — 누구 손에도 없는 카드 수', () => {
  it('2인은 판본과 상관없이 4장', () => {
    expect(tableCardCount('new', 2)).toBe(4);
    expect(tableCardCount('classic', 2)).toBe(4);
  });
  it('신판은 남는 카드도 모두 나눠 줘서 0장', () => {
    for (const p of [3, 4, 5, 6]) expect(tableCardCount('new', p)).toBe(0);
  });
  it('구판은 똑같이 나누고 남은 카드를 공개한다', () => {
    expect([3, 4, 5, 6].map((p) => tableCardCount('classic', p))).toEqual([0, 2, 3, 0]);
  });
});

describe('deduce — 한 줄 안에서', () => {
  it('내 카드를 고르면 내 칸은 O, 다른 사람 칸은 X, 내 나머지 카드는 X', () => {
    let n = make();
    n = toggleHand(n, at(n, '그린'));
    const d = deduce(n);
    expect(d.cells[at(n, '그린')]).toEqual(['yes', 'no', 'no', 'no']);
    expect(d.cells[at(n, '플럼')][0]).toBe('no');
    expect(d.cells[at(n, '플럼')][1]).toBe('');
    expect(d.status[at(n, '그린')]).toBe('held');
  });

  it('모두에게 없는 카드는 봉투 속 카드다', () => {
    let n = make();
    n = toggleHand(n, at(n, '그린'));
    for (const p of [1, 2, 3]) n = setMark(n, at(n, '플럼'), p, 'no');
    const d = deduce(n);
    expect(d.status[at(n, '플럼')]).toBe('answer');
    expect(d.answers[0]).toBe(at(n, '플럼'));
    // 답이 정해지면 같은 묶음의 다른 카드는 모두 누군가의 손에 있다
    expect(d.status[at(n, '스칼렛')]).toBe('held');
    expect(d.candidates).toEqual([1, 6, 9]);
  });

  it('묶음에서 하나만 남으면 그 카드가 답이다', () => {
    let n = make();
    for (const name of ['그린', '머스터드', '피콕', '플럼', '스칼렛']) n = setMark(n, at(n, name), 1, 'yes');
    expect(deduce(n).answers[0]).toBe(at(n, '화이트'));
  });

  it('답이 아닌 카드를 한 사람만 가질 수 있으면 그 사람 카드다', () => {
    let n = make();
    n = toggleHand(n, at(n, '그린'));
    for (const p of [1, 2, 3]) n = setMark(n, at(n, '플럼'), p, 'no');
    n = setMark(setMark(n, at(n, '피콕'), 1, 'no'), at(n, '피콕'), 2, 'no');
    expect(deduce(n).cells[at(n, '피콕')][3]).toBe('yes');
  });
});

describe('deduce — 추리 기록', () => {
  const ask = (n: ClueNotes, asker: number, names: [string, string, string], shower: number | null, seen: string | null = null) =>
    addSuggestion(n, {
      asker,
      cards: [at(n, names[0]), at(n, names[1]), at(n, names[2])],
      shower,
      seen: seen === null ? null : at(n, seen),
    });

  it('질문한 사람과 보여 준 사람 사이에서 넘긴 사람은 세 장 모두 X', () => {
    let n = make();
    n = ask(n, 0, ['플럼', '촛대', '온실'], 2, '온실');
    const d = deduce(n);
    for (const c of ['플럼', '촛대', '온실']) expect(d.cells[at(n, c)][1]).toBe('no');
    expect(d.cells[at(n, '온실')]).toEqual(['no', 'no', 'yes', 'no']);
    // 보지 못한 나머지 두 장은 아직 모른다
    expect(d.cells[at(n, '플럼')][3]).toBe('');
  });

  it('남의 질문에서는 보여 준 사람의 세 칸이 ?가 되고, 두 장이 지워지면 O로 확정된다', () => {
    let n = make();
    n = ask(n, 1, ['플럼', '촛대', '온실'], 3);
    let d = deduce(n);
    expect(d.cells[at(n, '플럼')][3]).toBe('maybe');
    expect(d.cells[at(n, '플럼')][2]).toBe('no');
    n = setMark(n, at(n, '온실'), 3, 'no');
    n = toggleHand(n, at(n, '촛대'));
    d = deduce(n);
    expect(d.cells[at(n, '플럼')][3]).toBe('yes');
  });

  it('보여 준 사람이 세 장 중 하나를 가진 것이 이미 확실하면 나머지에 ?를 달지 않는다', () => {
    let n = make();
    n = setMark(n, at(n, '촛대'), 3, 'yes');
    n = ask(n, 1, ['플럼', '촛대', '온실'], 3);
    expect(deduce(n).cells[at(n, '플럼')][3]).toBe('');
  });

  it('아무도 못 보여 주면 질문한 사람 말고는 모두 X', () => {
    let n = make();
    n = ask(n, 2, ['플럼', '촛대', '온실'], null);
    const d = deduce(n);
    expect(d.cells[at(n, '플럼')]).toEqual(['no', 'no', '', 'no']);
  });

  it('기록을 지우면 표시도 함께 사라진다', () => {
    let n = make();
    n = ask(n, 0, ['플럼', '촛대', '온실'], null);
    n = removeSuggestion(n, 0);
    expect(n.suggestions).toHaveLength(0);
    expect(deduce(n).cells[at(n, '플럼')]).toEqual(['', '', '', '']);
  });

  it('질문한 사람이 보여 준 사람일 수 없고, 묶음마다 한 장씩이어야 한다', () => {
    const n = make();
    expect(() => ask(n, 1, ['플럼', '촛대', '온실'], 1)).toThrow(RangeError);
    expect(() => ask(n, 1, ['플럼', '그린', '온실'], 2)).toThrow(RangeError);
  });
});

describe('바닥 카드', () => {
  it('구판 4인은 바닥 칸이 하나 더 있고, 2장을 다 고르면 나머지는 X가 된다', () => {
    let n = make(undefined, 'classic');
    expect(deduce(n).columns).toBe(5);
    n = setMark(n, at(n, '차고'), 4, 'yes');
    expect(deduce(n).cells[at(n, '마당')][4]).toBe('');
    n = setMark(n, at(n, '단검'), 4, 'yes');
    expect(deduce(n).cells[at(n, '마당')][4]).toBe('no');
    expect(deduce(n).cells[at(n, '차고')][1]).toBe('no');
  });
});

describe('nextMark·setMark', () => {
  it('누를 때마다 X → O → ? → 빈칸으로 돈다', () => {
    expect([nextMark(''), nextMark('no'), nextMark('yes'), nextMark('maybe')]).toEqual(['no', 'yes', 'maybe', '']);
  });
  it('자동으로 붙은 ?는 빈칸처럼 다뤄, 누르면 X로 바뀐다', () => {
    expect(nextMark('maybe', true)).toBe('no');
    // 자동 X·O는 보이는 표시에서 다음으로 넘어간다
    expect(nextMark('no', true)).toBe('yes');
  });
  it('직접 적은 표시가 자동 표시보다 우선한다', () => {
    let n = make();
    n = setMark(n, 0, 1, 'yes');
    n = setMark(n, 0, 2, 'maybe');
    expect(deduce(n).cells[0]).toEqual(['no', 'yes', 'maybe', 'no']);
  });
  it('원래 노트는 바꾸지 않고, 없는 칸은 거부한다', () => {
    const n = make();
    setMark(n, 0, 1, 'no');
    expect(n.marks[0][1]).toBe('');
    expect(() => setMark(n, 21, 0, 'no')).toThrow(RangeError);
    expect(() => setMark(n, 0, 9, 'no')).toThrow(RangeError);
  });
});

describe('isClueNotes', () => {
  it('저장했다가 읽은 노트를 받아들이고 망가진 값은 거부한다', () => {
    const n = make();
    expect(isClueNotes(JSON.parse(JSON.stringify(n)))).toBe(true);
    expect(isClueNotes(null)).toBe(false);
    expect(isClueNotes({ ...n, names: [] })).toBe(false);
    expect(isClueNotes({ ...n, marks: [[]] })).toBe(false);
    expect(isClueNotes({ ...n, suggestions: [{ asker: 0 }] })).toBe(false);
  });
});
