// 끝난 판을 보여 주고 공유할 글로 바꾸는 순수 함수. 화면은 ShareResult·RecentGames.
import type { HistoryEntry } from './storage';

/** 순위가 높은 사람부터 늘어놓은 번호 */
export const byRank = (e: Pick<HistoryEntry, 'players' | 'ranks'>): number[] =>
  e.players.map((_, i) => i).sort((a, b) => e.ranks[a] - e.ranks[b]);

/** 메신저에 붙여 넣을 결과 글 */
export const resultText = (e: HistoryEntry, url: string): string =>
  [
    `${e.gameName} 결과 · ${new Date(e.endedAt).toLocaleDateString('ko-KR')}`,
    ...byRank(e).map((i) => `${e.ranks[i]}위 ${e.players[i]} ${e.totals[i]}점`),
    url,
  ].join('\n');
