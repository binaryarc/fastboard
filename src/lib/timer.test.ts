import { describe, expect, it } from 'vitest';
import { clockText, cueBetween, nextTurn, pause, remaining, resume, startTurn } from './timer';

describe('차례 시계', () => {
  it('끝나는 시각으로 남은 시간을 구한다. 화면이 잠시 멈췄다 돌아와도 맞고, 0 아래로 내려가지 않는다', () => {
    const c = startTurn(0, 60, 1000);
    expect(remaining(c, 1000)).toBe(60_000);
    expect(remaining(c, 46_000)).toBe(15_000);
    expect(remaining(c, 999_000)).toBe(0);
  });

  it('멈춘 동안에는 시간이 가지 않고, 이어 가면 남은 만큼만 흐른다', () => {
    const stopped = pause(startTurn(2, 60, 0), 20_000);
    expect(remaining(stopped, 500_000)).toBe(40_000);
    const again = resume(stopped, 500_000);
    expect(again.player).toBe(2);
    expect(remaining(again, 510_000)).toBe(30_000);
  });

  it('다음 사람은 처음부터 다시 재고, 마지막 사람 다음은 첫 사람이다', () => {
    const c = nextTurn(startTurn(2, 60, 0), 3, 60, 59_000);
    expect(c.player).toBe(0);
    expect(remaining(c, 59_000)).toBe(60_000);
  });
});

describe('알림', () => {
  it('10초, 마지막 3초, 끝에서 한 번씩 알린다', () => {
    expect(cueBetween(10_200, 10_000)).toBe('warn');
    expect(cueBetween(10_000, 9_800)).toBeNull();
    expect(cueBetween(3_100, 2_900)).toBe('tick');
    expect(cueBetween(1_100, 900)).toBe('tick');
    expect(cueBetween(200, 0)).toBe('end');
    expect(cueBetween(0, 0)).toBeNull();
  });

  it('화면이 꺼졌다 켜져 여러 시점을 건너뛰면 가장 나중 것만 알린다', () => {
    expect(cueBetween(40_000, 0)).toBe('end');
    expect(cueBetween(40_000, 2_000)).toBe('tick');
  });
});

it('남은 시간은 분:초로 올림해 보여 준다', () => {
  expect([60_000, 59_400, 9_001, 1, 0].map(clockText)).toEqual(['1:00', '1:00', '0:10', '0:01', '0:00']);
});
