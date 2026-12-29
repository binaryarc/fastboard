import { describe, expect, it } from 'vitest';
import {
  ROUNDS,
  createSkullKingNotes,
  editSkullKingPlayers,
  finishedRounds,
  setDealt,
  isSkullKingNotes,
  roundScore,
  runningTotals,
  setEntry,
  totals,
} from './skull-king';

describe('roundScore', () => {
  it('1 이상을 예측해 정확히 맞히면 트릭당 20점에 보너스를 더한다', () => {
    expect(roundScore(5, 3, 3, 0)).toBe(60);
    expect(roundScore(5, 2, 2, 30)).toBe(70);
  });

  it('1 이상을 예측해 틀리면 차이 1당 -10점이고 보너스는 없다', () => {
    expect(roundScore(5, 3, 1, 30)).toBe(-20);
    expect(roundScore(5, 1, 4, 0)).toBe(-30);
  });

  it('0을 예측해 맞히면 받은 카드 수×10점, 틀리면 받은 카드 수×-10점', () => {
    expect(roundScore(7, 0, 0, 0)).toBe(70);
    expect(roundScore(7, 0, 2, 20)).toBe(-70);
  });

  it('예측이나 획득이 비어 있으면 null', () => {
    expect(roundScore(3, null, 2, 0)).toBeNull();
    expect(roundScore(3, 1, null, 0)).toBeNull();
  });
});

describe('skull king notes', () => {
  const now = '2026-12-21T00:00:00.000Z';

  it('10라운드 × 인원만큼 빈 칸으로 시작하고 이름이 비면 기본 이름을 쓴다', () => {
    const n = createSkullKingNotes(['선장', ''], now);
    expect(ROUNDS).toBe(10);
    expect(n.players).toEqual(['선장', '플레이어 2']);
    expect(n.round).toBe(1);
    expect(n.dealt).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(n.entries).toHaveLength(10);
    expect(n.entries[0]).toEqual([
      { bid: null, tricks: null, bonus: 0 },
      { bid: null, tricks: null, bonus: 0 },
    ]);
    expect(isSkullKingNotes(n)).toBe(true);
    expect(isSkullKingNotes({ version: 1 })).toBe(false);
  });

  it('인원은 2~8명만 허용한다', () => {
    expect(() => createSkullKingNotes(['혼자'], now)).toThrow(RangeError);
    expect(() => createSkullKingNotes(Array(9).fill(''), now)).toThrow(RangeError);
  });

  it('7~8인처럼 카드가 모자라면 라운드의 받은 카드 수를 줄일 수 있고, 0 예측 점수도 그 수를 따른다', () => {
    let n = createSkullKingNotes(Array(8).fill(''), now);
    n = setDealt(n, 10, 8);
    expect(n.dealt[9]).toBe(8);
    expect(setDealt(n, 10, 99).dealt[9]).toBe(10);
    expect(setDealt(n, 10, 0).dealt[9]).toBe(1);
    n = setEntry(n, 10, 0, { bid: 0, tricks: 0 });
    expect(runningTotals(n)[9][0]).toBe(80);
  });

  it('받은 카드를 줄이면 그 수보다 큰 예측·획득은 비워 다시 적게 한다', () => {
    let n = createSkullKingNotes(['A', 'B'], now);
    n = setEntry(n, 3, 0, { bid: 3, tricks: 3 });
    n = setEntry(n, 3, 1, { bid: 2, tricks: 0, bonus: 20 });
    n = setEntry(n, 4, 0, { bid: 4, tricks: 4 });
    n = setDealt(n, 3, 2);
    expect(n.entries[2]).toEqual([
      { bid: null, tricks: null, bonus: 0 },
      { bid: 2, tricks: 0, bonus: 20 },
    ]);
    expect(n.entries[3][0].bid).toBe(4);
  });

  it('예측·획득은 0~받은 카드 수 안으로 자르고, 원본은 바꾸지 않는다', () => {
    const n = createSkullKingNotes(['A', 'B'], now);
    const m = setEntry(n, 3, 0, { bid: 9, tricks: -1 });
    expect(m.entries[2][0]).toEqual({ bid: 3, tricks: 0, bonus: 0 });
    expect(n.entries[2][0].bid).toBeNull();
  });

  it('사람마다 예측과 획득을 다 적은 라운드 수를 센다', () => {
    let n = createSkullKingNotes(['A', 'B'], now);
    n = setEntry(n, 1, 0, { bid: 0, tricks: 0 });
    n = setEntry(n, 1, 1, { bid: 1 });
    expect(finishedRounds(n)).toEqual([1, 0]);
  });

  it('라운드별 누계와 합계를 계산한다(빈 라운드는 0점)', () => {
    let n = createSkullKingNotes(['A', 'B'], now);
    n = setEntry(n, 1, 0, { bid: 1, tricks: 1 });
    n = setEntry(n, 1, 1, { bid: 0, tricks: 1 });
    n = setEntry(n, 2, 0, { bid: 0, tricks: 0 });
    n = setEntry(n, 2, 1, { bid: 2, tricks: 2, bonus: 30 });
    expect(runningTotals(n).slice(0, 3)).toEqual([
      [20, -10],
      [40, 60],
      [40, 60],
    ]);
    expect(totals(n)).toEqual([40, 60]);
  });
});

it('진행 중에 사람을 빼거나 더해도 남은 사람의 예측·획득은 그대로다', () => {
  let n = createSkullKingNotes(['A', 'B'], '2026-12-29T00:00:00.000Z');
  n = setEntry(n, 1, 1, { bid: 1, tricks: 1 });
  const next = editSkullKingPlayers(n, [{ from: 1, name: '비' }, { from: null, name: '' }, { from: null, name: 'D' }]);
  expect(next.players).toEqual(['비', '플레이어 2', 'D']);
  expect(totals(next)).toEqual([20, 0, 0]);
  expect(isSkullKingNotes(next)).toBe(true);
  expect(() => editSkullKingPlayers(n, [{ from: 0, name: 'A' }])).toThrow(RangeError);
});
