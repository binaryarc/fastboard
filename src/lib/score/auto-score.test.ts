// 자동 계산을 쓰는 게임의 실제 정의(JSON) 확인
import { expect, it } from 'vitest';
import rummikub from '../../data/games/rummikub.json';
import sevenWonders from '../../data/games/seven-wonders.json';
import yacht from '../../data/games/yacht-dice.json';

it('요트 다이스 보너스는 1~6 칸 합이 63점 이상일 때 35점', () => {
  const { categories } = yacht.scoring;
  const { of, min, score } = categories.find((c) => c.bonus)!.bonus!;
  expect([min, score]).toEqual([63, 35]);
  expect(of).toEqual(categories.slice(0, 6).map((c) => c.id));
});

it('루미큐브는 한 라운드의 합이 0이다', () => expect(rummikub.scoring.zeroSum).toBe(true));

it('세븐 원더스는 과학 칸에만 기호 계산을 붙인다', () =>
  expect(sevenWonders.scoring.categories.filter((c) => c.helper).map((c) => [c.id, c.helper])).toEqual([['science', 'science']]));
