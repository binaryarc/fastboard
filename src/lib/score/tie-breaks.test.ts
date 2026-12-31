// 가이드에 적은 동점 규칙과 점수표 데이터가 어긋나지 않게 고정한다
import { expect, it } from 'vitest';
import sevenWonders from '../../data/games/seven-wonders.json';
import duel from '../../data/games/seven-wonders-duel.json';
import splendor from '../../data/games/splendor.json';
import ticketToRide from '../../data/games/ticket-to-ride.json';
import wingspan from '../../data/games/wingspan.json';

const rules = (g: { scoring: { tieBreaks: { id: string; lowerIsBetter?: boolean }[] } }) =>
  g.scoring.tieBreaks.map((t) => [t.id, t.lowerIsBetter ? '적은 쪽' : '많은 쪽']);

it('스플렌더는 산 카드가 적은 사람이 이긴다', () => expect(rules(splendor)).toEqual([['cardCount', '적은 쪽']]));
it('세븐 원더스는 주화가 많은 사람이 이긴다', () => expect(rules(sevenWonders)).toEqual([['coinCount', '많은 쪽']]));
it('윙스팬은 남은 먹이가 많은 사람이 이긴다', () => expect(rules(wingspan)).toEqual([['unusedFood', '많은 쪽']]));
it('티켓 투 라이드는 완성한 목적지 수, 가장 긴 노선 순으로 가린다', () => {
  expect(rules(ticketToRide)).toEqual([['ticketCount', '많은 쪽'], ['longest', '많은 쪽']]);
  // 가장 긴 노선은 점수표에 이미 있는 항목이라 그 값을 그대로 쓴다
  expect(ticketToRide.scoring.categories.some((c) => c.id === 'longest')).toBe(true);
});
it('7원더스 대결은 공공 건물(파랑) 점수가 많은 사람이 이긴다. 이미 적은 항목이라 다시 묻지 않는다', () => {
  expect(rules(duel)).toEqual([['civilian', '많은 쪽']]);
  expect(duel.scoring.categories.some((c) => c.id === 'civilian')).toBe(true);
});
