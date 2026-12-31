// 첫 화면의 이어하기. 이 기기에 진행 중인 판이 있을 때만 보인다.
import { useEffect, useState } from 'preact/hooks';
import { activeGames, browserKV, isDefaultName, type ActiveGame } from '../lib/score/storage';
import GameBox from './GameBox';

interface Props {
  games: { id: string; name: string; href: string; icon?: string }[];
}

const dayText = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
const whoText = (players: string[]) =>
  players.length > 0 && players.every(isDefaultName) ? `${players.length}명` : players.join(', ');

export default function ResumeGames({ games }: Props) {
  const [active, setActive] = useState<ActiveGame[]>([]);
  useEffect(() => {
    const kv = browserKV();
    if (!kv) return;
    const read = () => setActive(activeGames(kv, games.map((g) => g.id)));
    read();
    // 점수표에서 뒤로 돌아오면 브라우저가 이 화면을 그대로 되살리므로 다시 읽는다
    window.addEventListener('pageshow', read);
    return () => window.removeEventListener('pageshow', read);
  }, []);

  if (active.length === 0) return null;
  return (
    <section aria-labelledby="resume-title">
      <h2 id="resume-title">이어하기</h2>
      <ul class="shelf">
        {active.map((a) => {
          const g = games.find((x) => x.id === a.gameId)!;
          return (
            <li key={a.gameId}>
              <GameBox id={g.id} name={g.name} href={g.href} icon={g.icon} meta={[dayText(a.startedAt), whoText(a.players)].filter(Boolean)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
