import { describe, expect, it } from 'vitest';
import { SEATS, clampStep, seatTitle } from './demo';

describe('demo helpers', () => {
  it('자리 순서는 북·동·남·서(시계 방향)', () => {
    expect(SEATS).toEqual(['N', 'E', 'S', 'W']);
  });

  it('자리 이름은 방향, 이름이 있으면 함께 쓴다', () => {
    expect(seatTitle('N')).toBe('북');
    expect(seatTitle('E', { E: '지우' })).toBe('동 · 지우');
  });

  it('단계 번호는 0~마지막 사이로 자른다', () => {
    expect(clampStep(-1, 5)).toBe(0);
    expect(clampStep(3, 5)).toBe(3);
    expect(clampStep(9, 5)).toBe(4);
  });
});
