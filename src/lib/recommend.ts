// 게임 추천 — 순수 함수. 인원은 필수 조건(못 하는 게임은 제외), 난이도·시간은 맞으면 추천, 벗어나면 대안.
// 난이도는 fastboard 자체 기준(1 쉬움: 규칙 설명 5분 안팎 / 2 보통 / 3 어려움), docs/CONTENT_GUIDE.md

export type Difficulty = 1 | 2 | 3;

export interface GameInfo {
  id: string;
  name: string;
  players: { min: number; max: number };
  playMinutes: number;
  difficulty: Difficulty;
}

export interface Query {
  players: number;
  /** null = 상관없음 */
  difficulty: Difficulty | null;
  /** null = 상관없음 */
  maxMinutes: number | null;
}

export interface Recommendation<G extends GameInfo = GameInfo> {
  game: G;
  reasons: string[];
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: '쉬움', 2: '보통', 3: '어려움' };

/** 인원 표시. 정해진 인원만 되는 게임(티츄)은 숫자 하나로 적는다 */
export const playersText = (p: { min: number; max: number }) => (p.min === p.max ? `${p.min}` : `${p.min}~${p.max}`);

const STEP = ['', '한', '두'];

export function recommend<G extends GameInfo>(
  games: G[],
  q: Query,
): { matches: Recommendation<G>[]; others: Recommendation<G>[] } {
  const playable = games.filter((g) => g.players.min <= q.players && q.players <= g.players.max);

  const scored = playable.map((game) => {
    const diffDelta = q.difficulty === null ? 0 : game.difficulty - q.difficulty;
    const overMinutes = q.maxMinutes === null ? 0 : Math.max(0, game.playMinutes - q.maxMinutes);
    const reasons: string[] = [];
    if (diffDelta !== 0) {
      reasons.push(`난이도가 ${STEP[Math.abs(diffDelta)]} 단계 ${diffDelta > 0 ? '높아요' : '낮아요'}`);
    }
    if (overMinutes > 0) reasons.push(`약 ${overMinutes}분 더 걸려요`);
    // 대안 정렬용 벌점: 난이도 1단계 = 10점, 초과 5분 = 1점
    const penalty = Math.abs(diffDelta) * 10 + overMinutes / 5;
    return { game, reasons, penalty, match: diffDelta === 0 && overMinutes === 0 };
  });

  const byTimeThenName = (a: { game: G }, b: { game: G }) =>
    a.game.playMinutes - b.game.playMinutes || a.game.name.localeCompare(b.game.name, 'ko');

  const matches = scored
    .filter((s) => s.match)
    .sort(byTimeThenName)
    .map(({ game }) => ({
      game,
      reasons: [
        `${playersText(game.players)}명`,
        `난이도 ${DIFFICULTY_LABEL[game.difficulty]}`,
        `약 ${game.playMinutes}분`,
      ],
    }));

  const others = scored
    .filter((s) => !s.match)
    .sort((a, b) => a.penalty - b.penalty || byTimeThenName(a, b))
    .map(({ game, reasons }) => ({ game, reasons }));

  return { matches, others };
}
