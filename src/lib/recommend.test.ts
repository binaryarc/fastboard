import { describe, expect, it } from 'vitest';
import { DIFFICULTY_LABEL, recommend, type GameInfo, playersText } from './recommend';

const games: GameInfo[] = [
  { id: 'camel', name: '카멜 업', players: { min: 3, max: 8 }, playMinutes: 45, difficulty: 1 },
  { id: 'decrypto', name: '디크립토', players: { min: 3, max: 8 }, playMinutes: 30, difficulty: 2 },
  { id: '7w', name: '세븐 원더스', players: { min: 3, max: 7 }, playMinutes: 30, difficulty: 2 },
  { id: 'heavy', name: '무거운 게임', players: { min: 1, max: 4 }, playMinutes: 120, difficulty: 3 },
];
const ids = (r: { game: GameInfo }[]) => r.map((x) => x.game.id);

describe('recommend', () => {
  it('인원이 맞지 않는 게임은 아예 빼고, 조건이 없으면 할 수 있는 게임을 모두 추천한다', () => {
    const r = recommend(games, { players: 8, difficulty: null, maxMinutes: null });
    expect(ids(r.matches).sort()).toEqual(['camel', 'decrypto']);
    expect(r.others).toEqual([]);
  });

  it('난이도·시간을 모두 만족하면 추천, 조금 벗어나면 대안으로 나눈다', () => {
    const r = recommend(games, { players: 4, difficulty: 2, maxMinutes: 30 });
    expect(ids(r.matches).sort()).toEqual(['7w', 'decrypto']);
    // 카멜 업: 난이도 1단계 낮고 15분 초과 → 대안. 무거운 게임: 난이도 1단계 높고 90분 초과 → 대안(뒤쪽)
    expect(ids(r.others)).toEqual(['camel', 'heavy']);
  });

  it('대안에는 무엇이 다른지 이유를 붙인다', () => {
    const r = recommend(games, { players: 4, difficulty: 2, maxMinutes: 30 });
    const camel = r.others.find((x) => x.game.id === 'camel')!;
    expect(camel.reasons).toContain('난이도가 한 단계 낮아요');
    expect(camel.reasons).toContain('약 15분 더 걸려요');
    const heavy = r.others.find((x) => x.game.id === 'heavy')!;
    expect(heavy.reasons).toContain('난이도가 한 단계 높아요');
  });

  it('추천 목록은 짧은 게임 먼저, 같으면 이름순이고 이유로 인원·난이도·시간을 보여 준다', () => {
    const r = recommend(games, { players: 4, difficulty: null, maxMinutes: null });
    // 디크립토·세븐 원더스 30분(이름순 디 < 세) → 카멜 업 45분 → 무거운 게임 120분
    expect(ids(r.matches)).toEqual(['decrypto', '7w', 'camel', 'heavy']);
    expect(r.matches[1].reasons).toEqual(['3~7명', '난이도 보통', '약 30분']);
  });

  it('할 수 있는 게임이 하나도 없으면 둘 다 빈 목록', () => {
    const r = recommend(games, { players: 12, difficulty: null, maxMinutes: null });
    expect(r.matches).toEqual([]);
    expect(r.others).toEqual([]);
  });

  it('난이도 라벨', () => {
    expect(DIFFICULTY_LABEL).toEqual({ 1: '쉬움', 2: '보통', 3: '어려움' });
  });
});

describe('playersText', () => {
  it('인원 범위를 적고, 정해진 인원만 되는 게임은 숫자 하나로 적는다', () => {
    expect(playersText({ min: 2, max: 6 })).toBe('2~6');
    expect(playersText({ min: 4, max: 4 })).toBe('4');
  });
});
