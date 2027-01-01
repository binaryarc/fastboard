// 차례 타이머의 시계. 1초씩 세지 않고 끝나는 시각을 기억해, 화면이 잠깐 멈췄다 돌아와도 시간이 맞는다.
export interface TurnClock {
  /** 지금 차례인 사람 번호 */
  player: number;
  /** 끝나는 시각(ms). 멈춰 있으면 null */
  endsAt: number | null;
  /** 멈췄을 때 남은 시간(ms) */
  left: number;
}

export type Cue = 'warn' | 'tick' | 'end';

/** 색을 바꾸고 알리기 시작하는 남은 시간 */
export const WARN_MS = 10_000;

export const startTurn = (player: number, seconds: number, now: number): TurnClock => ({
  player,
  endsAt: now + seconds * 1000,
  left: seconds * 1000,
});

export const remaining = (c: TurnClock, now: number): number =>
  c.endsAt === null ? c.left : Math.max(0, c.endsAt - now);

export const pause = (c: TurnClock, now: number): TurnClock => ({ ...c, endsAt: null, left: remaining(c, now) });

export const resume = (c: TurnClock, now: number): TurnClock =>
  c.endsAt === null ? { ...c, endsAt: now + c.left } : c;

export const nextTurn = (c: TurnClock, players: number, seconds: number, now: number): TurnClock =>
  startTurn((c.player + 1) % players, seconds, now);

/** 남은 시간이 before에서 after로 줄어드는 사이에 울릴 알림. 여러 개를 지났으면 마지막 것만 */
export function cueBetween(before: number, after: number): Cue | null {
  const passed = (at: number) => before > at && after <= at;
  if (passed(0)) return 'end';
  if ([1000, 2000, 3000].some(passed)) return 'tick';
  return passed(WARN_MS) ? 'warn' : null;
}

/** 1:00, 0:09 */
export function clockText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 30초, 1분, 1분 30초 */
export const secondsText = (s: number): string =>
  [s >= 60 && `${Math.floor(s / 60)}분`, s % 60 > 0 && `${s % 60}초`].filter(Boolean).join(' ');
