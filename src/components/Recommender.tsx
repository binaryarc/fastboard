// 게임 추천(Preact island). 판단은 lib/recommend의 순수 함수에 맡기고, 여기서는 입력과 표시만 한다.
import { useMemo, useState } from 'preact/hooks';
import { DIFFICULTY_LABEL, playersText, recommend, type Difficulty, type GameInfo, type Recommendation } from '../lib/recommend';
import GameBox from './GameBox';

export interface RecGame extends GameInfo {
  summary: string;
  /** '점수표' 또는 '노트 시트' */
  sheetName: string;
  /** 자체 제작 게임 아이콘 경로(없으면 생략) */
  icon?: string;
}

const PLAYER_MIN = 1;
const PLAYER_MAX = 12;
const TIME_OPTIONS: { label: string; value: number | null }[] = [
  { label: '상관없음', value: null },
  { label: '30분 이내', value: 30 },
  { label: '60분 이내', value: 60 },
  { label: '90분 이내', value: 90 },
];

export default function Recommender({ games }: { games: RecGame[] }) {
  const [players, setPlayers] = useState(4);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [maxMinutes, setMaxMinutes] = useState<number | null>(null);

  const { matches, others } = useMemo(
    () => recommend(games, { players, difficulty, maxMinutes }),
    [games, players, difficulty, maxMinutes],
  );

  const item = ({ game, reasons }: Recommendation<RecGame>, offer: boolean) => (
    <li key={game.id}>
      <GameBox
        id={game.id}
        name={game.name}
        href={`/games/${game.id}/`}
        icon={game.icon}
        meta={[`${playersText(game.players)}명`, `${game.playMinutes}분`, DIFFICULTY_LABEL[game.difficulty]]}
        minutes={game.playMinutes}
      />
      {/* 조건에 맞는 게임의 이유(인원·난이도·시간)는 상자에 이미 적혀 있다 */}
      {!offer && <p class="rec-why">{reasons.join(', ')}</p>}
      <p>{game.summary}</p>
      <a class="sheet-open" href={`/games/${game.id}/score/`}>
        {game.name} {game.sheetName} 열기
      </a>
    </li>
  );

  return (
    <section class="recommender">
      <fieldset>
        <legend>인원</legend>
        <div class="stepper">
          <button
            aria-label="인원 줄이기"
            disabled={players <= PLAYER_MIN}
            onClick={() => setPlayers((p) => Math.max(PLAYER_MIN, p - 1))}
          >
            −
          </button>
          <output aria-label="인원">{players}</output>
          <span class="muted">명</span>
          <button
            aria-label="인원 늘리기"
            disabled={players >= PLAYER_MAX}
            onClick={() => setPlayers((p) => Math.min(PLAYER_MAX, p + 1))}
          >
            +
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend>난이도</legend>
        <div class="segmented">
          <button aria-pressed={difficulty === null} onClick={() => setDifficulty(null)}>
            상관없음
          </button>
          {([1, 2, 3] as const).map((d) => (
            <button key={d} aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>
              {DIFFICULTY_LABEL[d]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>게임 시간</legend>
        <div class="segmented">
          {TIME_OPTIONS.map((t) => (
            <button key={t.label} aria-pressed={maxMinutes === t.value} onClick={() => setMaxMinutes(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite">
        {matches.length > 0 && (
          <>
            <h2>추천 게임 {matches.length}개</h2>
            <ul class="shelf wide rec-matches">{matches.map((m) => item(m, true))}</ul>
          </>
        )}
        {matches.length === 0 && others.length > 0 && (
          <p class="notice">조건에 딱 맞는 게임은 없어요. 아래 게임은 {players}명이 할 수 있어요.</p>
        )}
        {others.length > 0 && (
          <>
            <h2>{matches.length > 0 ? '조건을 조금 벗어나는 게임' : '할 수 있는 게임'}</h2>
            <ul class="shelf wide rec-others">{others.map((o) => item(o, false))}</ul>
          </>
        )}
        {matches.length === 0 && others.length === 0 && (
          <p class="notice">
            {players}명이 할 수 있는 게임이 아직 없어요. <a href="/score/">범용 점수표</a>는 어떤 게임에도
            쓸 수 있습니다.
          </p>
        )}
      </div>
    </section>
  );
}
