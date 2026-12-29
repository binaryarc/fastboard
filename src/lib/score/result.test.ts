import { describe, expect, it } from 'vitest';
import { byRank, resultText } from './result';

const entry = {
  gameId: 'rummikub',
  gameName: '루미큐브',
  players: ['진', '곰', '여우'],
  totals: [-20, 46, 46],
  ranks: [3, 1, 1],
  endedAt: '2026-12-29T03:00:00.000Z',
};

describe('결과 글', () => {
  it('순위가 높은 사람부터 늘어놓는다', () => expect(byRank(entry)).toEqual([1, 2, 0]));

  it('게임 이름, 날짜, 순위와 점수, 점수표 주소를 담는다', () => {
    expect(resultText(entry, 'https://fastboardapp.com/games/rummikub/score/').split('\n')).toEqual([
      `루미큐브 결과 · ${new Date(entry.endedAt).toLocaleDateString('ko-KR')}`,
      '1위 곰 46점',
      '1위 여우 46점',
      '3위 진 -20점',
      'https://fastboardapp.com/games/rummikub/score/',
    ]);
  });
});
