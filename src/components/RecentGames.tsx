// 시작 화면 아래의 최근 기록. 점수를 내는 점수표(범용·스컬킹·티츄)가 함께 쓴다. 판을 펼치면 항목별 점수가 나온다.
import { useEffect, useState } from 'preact/hooks';
import { byRank } from '../lib/score/result';
import { archiveGame, browserKV, loadHistory, type HistoryEntry } from '../lib/score/storage';
import ShareResult from './ShareResult';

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
            <details>
              <summary>
                <time dateTime={h.endedAt}>{new Date(h.endedAt).toLocaleDateString('ko-KR')}</time>
                <span>
                  {byRank(h)
                    .map((i) => `${h.ranks[i]}위 ${h.players[i]} ${h.totals[i]}`)
                    .join(' · ')}
                </span>
              </summary>
              {h.rows && (
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">항목</th>
                        {h.players.map((p, i) => (
                          <th key={i} scope="col">
                            {p}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {h.rows.map((r, k) => (
                        <tr key={k}>
                          <th scope="row">{r.label}</th>
                          {r.values.map((v, i) => (
                            <td key={i}>{v}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row">합계</th>
                        {h.totals.map((t, i) => (
                          <td key={i}>{t}</td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              <ShareResult entry={h} />
            </details>
          </li>
        ))}
      </ul>
    </details>
  );
}
