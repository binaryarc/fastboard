// 시작 화면 아래의 최근 기록. 점수를 내는 점수표(범용·스컬킹·티츄)가 함께 쓴다.
import { useEffect, useState } from 'preact/hooks';
import { archiveGame, browserKV, loadHistory, type HistoryEntry } from '../lib/score/storage';

/** 결과를 최근 기록에 남긴다. 저장하지 못하면 false */
export function keepResult(entry: HistoryEntry): boolean {
  const kv = browserKV();
  return kv !== null && archiveGame(kv, entry);
}

export default function RecentGames({ gameId }: { gameId: string }) {
  const [games, setGames] = useState<HistoryEntry[]>([]);
  useEffect(() => {
    const kv = browserKV();
    if (kv) setGames(loadHistory(kv).filter((h) => h.gameId === gameId));
  }, [gameId]);

  if (games.length === 0) return null;
  return (
    <details class="history">
      <summary>최근 기록 {games.length}판</summary>
      <ul>
        {games.map((h) => (
          <li key={h.endedAt}>
            <time dateTime={h.endedAt}>{new Date(h.endedAt).toLocaleDateString('ko-KR')}</time>{' '}
            {h.players.map((p, i) => `${p} ${h.totals[i]}`).join(' · ')}
          </li>
        ))}
      </ul>
    </details>
  );
}
