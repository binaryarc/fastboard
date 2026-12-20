import { describe, expect, it } from 'vitest';
import { SEATS, clampStep, seatIcon, seatTitle } from './demo';

describe('demo helpers', () => {
  it('자리 순서는 북·동·남·서(시계 방향)', () => {
    expect(SEATS).toEqual(['N', 'E', 'S', 'W']);
  });

  it('자리마다 동물 플레이어가 앉는다(남쪽 자리는 나). 이름을 주면 이름이 우선', () => {
    expect(['N', 'E', 'S', 'W'].map((s) => seatTitle(s as 'N'))).toEqual(['곰', '여우', '나', '고양이']);
    expect(seatTitle('E', { E: '지우' })).toBe('지우');
    expect(seatIcon('N')).toBe('/images/players/bear.webp');
    expect(seatIcon('S')).toBe('/images/players/rabbit.webp');
  });

  it('단계 번호는 0~마지막 사이로 자른다', () => {
    expect(clampStep(-1, 5)).toBe(0);
    expect(clampStep(3, 5)).toBe(3);
    expect(clampStep(9, 5)).toBe(4);
  });
});
