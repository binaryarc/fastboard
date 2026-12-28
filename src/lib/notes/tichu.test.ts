import { describe, expect, it } from 'vitest';
import {
  addRound,
  createTichuNotes,
  emptyRound,
  isTichuNotes,
  matchResult,
  removeLastRound,
  roundProblem,
  roundScore,
  runningTotals,
  setCall,
  setPoints,
  teamOf,
  type TichuNotes,
  type TichuRound,
} from './tichu';

const NOW = '2026-12-26T10:00:00.000Z';
const make = () => createTichuNotes(['나', '왼쪽', '짝', '오른쪽'], NOW);
const round = (patch: Partial<TichuRound>): TichuRound => ({ ...emptyRound(), first: 0, ...patch });

describe('자리와 팀', () => {
  it('마주 앉은 두 사람이 한 팀이다', () => {
    expect([0, 1, 2, 3].map(teamOf)).toEqual([0, 1, 0, 1]);
  });
  it('4명만 받는다', () => {
    expect(() => createTichuNotes(['a', 'b', 'c'], NOW)).toThrow(RangeError);
    expect(make().players).toEqual(['나', '왼쪽', '짝', '오른쪽']);
  });
});

describe('roundScore', () => {
  it('카드 점수는 두 팀 합이 100점이다', () => {
    expect(roundScore(round({ points: 65 }))).toEqual([65, 35]);
    expect(roundScore(round({ points: -25 }))).toEqual([-25, 125]);
  });

  it('한 팀이 1·2등이면 그 팀이 200점, 카드 점수는 세지 않는다', () => {
    expect(roundScore(round({ first: 1, double: true, points: 80 }))).toEqual([0, 200]);
  });

  it('스몰 티츄는 ±100, 라지 티츄는 ±200이고 부른 사람이 1등이어야 성공이다', () => {
    expect(roundScore(round({ first: 0, points: 50, calls: [100, 0, 0, 0] }))).toEqual([150, 50]);
    // 같은 팀이 1등이어도 부른 사람이 아니면 실패
    expect(roundScore(round({ first: 2, points: 50, calls: [100, 0, 0, 0] }))).toEqual([-50, 50]);
    expect(roundScore(round({ first: 3, double: true, calls: [0, 0, 0, 200] }))).toEqual([0, 400]);
    expect(roundScore(round({ first: 0, points: 60, calls: [100, 200, 0, 0] }))).toEqual([160, -160]);
  });
});

describe('roundProblem — 아직 적을 수 없는 이유', () => {
  it('1등을 고르지 않으면 적을 수 없다', () => {
    expect(roundProblem(emptyRound())).toMatch(/1등/);
    expect(roundProblem(round({ points: 50 }))).toBeNull();
  });
});

describe('setPoints·setCall', () => {
  it('카드 점수는 5점 단위, -25~125로 맞춘다', () => {
    expect(setPoints(emptyRound(), 63).points).toBe(65);
    expect(setPoints(emptyRound(), 999).points).toBe(125);
    expect(setPoints(emptyRound(), -90).points).toBe(-25);
  });
  it('선언은 누를 때마다 없음 → 스몰 → 라지 → 없음', () => {
    let r = emptyRound();
    r = setCall(r, 2);
    expect(r.calls).toEqual([0, 0, 100, 0]);
    r = setCall(r, 2);
    expect(r.calls[2]).toBe(200);
    r = setCall(r, 2);
    expect(r.calls[2]).toBe(0);
  });
});

describe('라운드 기록과 승패', () => {
  const play = (rounds: Partial<TichuRound>[]) =>
    rounds.reduce<TichuNotes>((n, r) => addRound({ ...n, draft: round(r) }), make());

  it('기록하면 누계가 쌓이고 입력 칸은 비워진다', () => {
    const n = play([{ points: 65 }, { first: 1, double: true }]);
    expect(runningTotals(n)).toEqual([[65, 35], [65, 235]]);
    expect(n.draft).toEqual(emptyRound());
  });

  it('덜 적은 라운드는 기록하지 않는다', () => {
    const n = make();
    expect(() => addRound(n)).toThrow(RangeError);
  });

  it('마지막 라운드를 되돌리면 그 내용이 입력 칸으로 돌아온다', () => {
    const n = removeLastRound(play([{ points: 65 }, { first: 1, double: true }]));
    expect(n.rounds).toHaveLength(1);
    expect(n.draft.double).toBe(true);
    expect(removeLastRound(make()).rounds).toHaveLength(0);
  });

  it('지난 라운드를 고치는 동안 적던 라운드를 간직했다가 다시 꺼낸다', () => {
    const typing = setCall(emptyRound(), 1);
    let n = removeLastRound({ ...play([{ points: 65 }, { points: 30 }]), draft: typing });
    expect(n.draft.points).toBe(30);
    // 두 번 연달아 되돌려도 앞서 꺼낸 라운드가 남는다
    n = removeLastRound(n);
    expect(n.draft.points).toBe(65);
    n = addRound(n);
    expect(n.draft.points).toBe(30);
    n = addRound(n);
    expect(n.rounds).toHaveLength(2);
    expect(n.draft).toEqual(typing);
    expect(isTichuNotes(JSON.parse(JSON.stringify(removeLastRound(n))))).toBe(true);
    // 적던 것이 없으면 빈 라운드를 쌓지 않는다
    expect(addRound(removeLastRound(play([{ points: 65 }]))).draft).toEqual(emptyRound());
  });

  it('1000점에 닿은 팀이 이기고, 둘 다 닿으면 높은 팀, 같으면 무승부', () => {
    const win = (first: number) => ({ first, double: true, calls: [0, 0, 0, 0].map((_, i) => (i === first ? 200 : 0)) as TichuRound['calls'] });
    expect(matchResult(play([win(0), win(0)]))).toEqual({ status: 'ongoing' });
    expect(matchResult(play([win(0), win(0), win(2)]))).toEqual({ status: 'win', team: 0 });
    // 960:940에서 카드 점수 50:50 → 1010:990
    expect(matchResult(play([win(0), win(1), win(0), win(1), { points: 100 }, { points: 0 }]))).toEqual({ status: 'ongoing' });
    expect(matchResult(play([win(0), win(1), win(0), win(1), { points: 100 }, { points: 0 }, { points: 40, first: 0 }, { points: 60 }]))).toEqual({
      status: 'draw',
    });
    expect(matchResult(play([win(0), win(1), win(0), win(1), { points: 100 }, { points: 0 }, { points: 40 }, { points: 65 }]))).toEqual({
      status: 'win',
      team: 0,
    });
  });
});

describe('isTichuNotes', () => {
  it('저장했다가 읽은 점수표를 받아들이고 망가진 값은 거부한다', () => {
    const n = addRound({ ...make(), draft: round({ points: 30 }) });
    expect(isTichuNotes(JSON.parse(JSON.stringify(n)))).toBe(true);
    expect(isTichuNotes({ ...n, players: ['a'] })).toBe(false);
    expect(isTichuNotes({ ...n, rounds: [{}] })).toBe(false);
    expect(isTichuNotes({ ...n, pending: [{}] })).toBe(false);
    expect(isTichuNotes(null)).toBe(false);
  });
});
