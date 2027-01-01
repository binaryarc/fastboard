// 낸 카드를 눌러 점수를 계산하는 규칙(로스트 시티, 플립7). 근거: docs/CONTENT_GUIDE.md "룰 검수 기준"
import { describe, expect, it } from 'vitest';
import { CARD_PADS, blockedCards, removeCard, toggleCard } from './cards';
import { expeditionScore, flipSevenScore, rummikubRound } from './engine';

describe('로스트 시티 탐험 점수', () => {
  it('룰북 예시: 다섯 탐험의 합이 18점이다', () => {
    const scores = [
      expeditionScore([5, 8, 10], 0),
      expeditionScore([], 0),
      expeditionScore([], 1),
      expeditionScore([3, 5, 7], 1),
      expeditionScore([2, 3, 5, 7, 8, 10], 2),
    ];
    expect(scores).toEqual([3, 0, -40, -10, 65]);
    expect(scores.reduce((a, b) => a + b)).toBe(18);
  });

  it('카드 8장부터 20점을 더하고, 이 점수는 배수로 늘리지 않는다', () => {
    expect(expeditionScore([2, 3, 4, 5, 6, 7, 8], 0)).toBe(15);
    expect(expeditionScore([2, 3, 4, 5, 6, 7, 8, 9], 0)).toBe(44);
    expect(expeditionScore([2, 3, 4, 5, 6, 7, 8, 9, 10], 3)).toBe(156); // 한 색에서 얻을 수 있는 최고점
  });
});

describe('플립7 라운드 점수', () => {
  it('룰북 예시와 같다', () => {
    expect(flipSevenScore([3, 11, 5, 7, 10], [], false)).toBe(36);
    expect(flipSevenScore([3, 11, 5, 7, 10], [], true)).toBe(72);
    expect(flipSevenScore([3, 11, 5, 7, 10], [10], false)).toBe(46);
    expect(flipSevenScore([3, 11, 5, 7, 10, 9, 4], [], false)).toBe(64);
  });

  it('숫자 합만 두 배로 하고 더하기 카드와 7장 보너스는 그 뒤에 더한다', () => {
    expect(flipSevenScore([5, 5 + 1], [4], true)).toBe(26);
    expect(flipSevenScore([0, 1, 2, 3, 4, 5, 6], [2], true)).toBe(21 * 2 + 2 + 15);
  });

  it('숫자가 없어도 더하기 카드는 점수가 되고, ×2만 있으면 0점이다', () => {
    expect(flipSevenScore([], [4, 2], true)).toBe(6);
    expect(flipSevenScore([], [], true)).toBe(0);
  });
});

describe('카드 판: 로스트 시티', () => {
  const pad = CARD_PADS['lost-cities'];

  it('색마다 연구 카드 3장과 2~10이 있고, 다섯 색에 보라를 더해 여섯 색이다', () => {
    expect(pad.groups.map((g) => g.label)).toEqual(['노랑', '파랑', '하양', '초록', '빨강', '보라']);
    for (const g of pad.groups) expect(g.cards).toHaveLength(12);
    const ids = pad.groups.flatMap((g) => g.cards.map((c) => c.id));
    expect(new Set(ids).size).toBe(72);
  });

  it('누른 카드로 탐험마다 점수를 내고 모두 더한다', () => {
    const hand = ['yellow-5', 'yellow-8', 'yellow-10', 'white-r1', 'green-r1', 'green-3', 'green-5', 'green-7'];
    expect(pad.groups.map((g) => g.score!(hand))).toEqual([3, 0, -40, -10, 0, 0]);
    expect(pad.score(hand)).toBe(-47);
  });

  it('다른 사람이 낸 카드는 누를 수 없다', () => {
    expect(blockedCards(pad, [['yellow-5'], []], 1)).toEqual(new Set(['yellow-5']));
    expect(blockedCards(pad, [['yellow-5'], []], 0).size).toBe(0);
  });
});

describe('카드 판: 플립7', () => {
  const pad = CARD_PADS['flip-seven'];

  it('숫자 0~12와 더하기 카드 5장, ×2를 누른다', () => {
    expect(pad.groups.map((g) => g.cards.map((c) => c.label))).toEqual([
      ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      ['+2', '+4', '+6', '+8', '+10', '×2'],
    ]);
    expect(pad.score(['n3', 'n11', 'n5', 'n7', 'n10', 'x2', 'p4'])).toBe(76);
  });

  it('숫자 7장을 모으면 나머지 숫자는 누를 수 없고, 누른 카드는 뺄 수 있다', () => {
    const seven = ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6'];
    const blocked = blockedCards(pad, [seven], 0);
    expect([...blocked].sort()).toEqual(['n10', 'n11', 'n12', 'n7', 'n8', 'n9']);
    expect(blockedCards(pad, [seven.slice(1)], 0).size).toBe(0);
  });

  it('같은 숫자가 여러 장이라 다른 사람이 낸 숫자도 누를 수 있다', () => {
    expect(blockedCards(pad, [['n5'], []], 1).size).toBe(0);
  });

  it('버스트를 누르면 0점이 되고, 다른 카드를 누르면 풀린다', () => {
    const bust = toggleCard(pad, ['n5', 'p10'], 'bust');
    expect(bust).toEqual(['bust']);
    expect(pad.score(bust)).toBe(0);
    expect(toggleCard(pad, bust, 'n3')).toEqual(['n3']);
    expect(toggleCard(pad, bust, 'bust')).toEqual([]);
  });

  it('한 번 더 누르면 카드가 빠진다', () => {
    expect(toggleCard(pad, ['n5', 'n6'], 'n5')).toEqual(['n6']);
  });
});

describe('루미큐브 한 판 점수', () => {
  it('룰북 점수표 예시와 같다: 나머지는 남은 합만큼 잃고 승자가 모두 받는다', () => {
    expect(rummikubRound([0, 5, 16, 3])).toEqual([24, -5, -16, -3]);
  });

  it('더미가 떨어져 끝나면 가장 적게 남은 사람이 이기고, 나머지는 그 사람과의 차이만큼 잃는다', () => {
    expect(rummikubRound([12, 5, 30])).toEqual([-7, 32, -25]);
  });

  it('가장 적게 남은 사람이 한 명이 아니면 점수를 정하지 않는다', () => {
    expect(rummikubRound([0, 0, 9])).toEqual([null, null, null]);
    expect(rummikubRound([7, 7, 9])).toEqual([null, null, null]);
  });
});

describe('타일 판: 루미큐브', () => {
  const pad = CARD_PADS.rummikub;
  const press = (...ids: string[]) => ids.reduce((held, id) => toggleCard(pad, held, id), [] as string[]);

  it('1~13과 조커가 있고, 같은 숫자를 여러 번 누르면 그만큼 더한다', () => {
    expect(pad.groups[0].cards.map((c) => c.label)).toEqual([...Array.from({ length: 13 }, (_, i) => `${i + 1}`), '조커']);
    expect(pad.score(press('t4', 't7'))).toBe(11);
    expect(pad.score(press('t7', 't7', 't7'))).toBe(21);
    expect(pad.score(press('joker', 't1'))).toBe(31);
  });

  it('잘못 누른 타일은 하나만 뺀다', () => {
    expect(removeCard(press('t7', 't4', 't7'), 0)).toEqual(['t4', 't7']);
  });

  it('같은 숫자는 모두 합쳐 8개, 조커는 2개까지만 누를 수 있다', () => {
    expect(blockedCards(pad, [['joker'], ['joker']], 0).has('joker')).toBe(true);
    expect(blockedCards(pad, [['joker'], []], 0).has('joker')).toBe(false);
    expect(blockedCards(pad, [Array(5).fill('t9'), Array(3).fill('t9')], 1).has('t9')).toBe(true);
  });
});
