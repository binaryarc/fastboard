// 티츄 점수표(Preact island). 계산은 lib/notes/tichu, 저장은 lib/score/storage에만 위임한다.
// 두 팀 카드 점수의 합이 늘 100점이라 막대 하나로 나눠 적는다.
import { useMemo, useState } from 'preact/hooks';
import { editNames, rankPlayers } from '../lib/score/engine';
import {
  MAX_POINTS,
  MIN_POINTS,
  POINT_STEP,
  TARGET,
  addRound,
  createTichuNotes,
  isTichuNotes,
  matchResult,
  removeLastRound,
  roundProblem,
  roundScore,
  runningTotals,
  setCall,
  setPoints,
  teamOf,
  type Call,
  type TichuNotes,
  type TichuRound,
} from '../lib/notes/tichu';
import { clearNotes, loadNotes, saveNotes, type HistoryEntry } from '../lib/score/storage';
import PlayerEditor from './PlayerEditor';
import PlayerNames, { rememberNames } from './PlayerNames';
import RecentGames, { keepResult } from './RecentGames';
import { useWakeLock } from './useWakeLock';
import ShareResult from './ShareResult';
import { useStored } from './useStored';

const GAME_ID = 'tichu';
const NAME_MAX = 8;
const DEFAULT_NAMES = ['나', '왼쪽', '짝', '오른쪽'];
const CALL_NAME: Record<Call, string> = { 0: '없음', 100: '스몰', 200: '라지' };

interface Props {
  gameName: string;
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function TichuSheet({ gameName }: Props) {
  const { value: notes, saveFailed, persist, clear } = useStored<TichuNotes>(
    GAME_ID,
    {
      load: (kv) => loadNotes(kv, GAME_ID, isTichuNotes),
      save: (kv, next) => saveNotes(kv, GAME_ID, next),
      clear: (kv) => clearNotes(kv, GAME_ID),
    },
    () => setEditingPlayers(false),
  );
  const [names, setNames] = useState<string[]>(() => Array(4).fill(''));
  const [editingPlayers, setEditingPlayers] = useState(false);

  const totals = useMemo(() => (notes ? runningTotals(notes) : []), [notes]);
  const result = useMemo(() => (notes ? matchResult(notes) : null), [notes]);
  const over = result !== null && result.status !== 'ongoing';
  useWakeLock(notes !== null && !over);

  const reset = () => {
    if (confirm('점수표를 모두 지울까요?')) clear();
  };

  const resultOf = (n: TichuNotes, teams: string[], final: [number, number]): HistoryEntry => ({
    gameId: GAME_ID,
    gameName,
    players: teams,
    totals: final,
    ranks: rankPlayers(final),
    // 끝난 시각은 따로 적지 않는다. 며칠 뒤에 새 게임을 눌러도 날짜가 맞도록 시작한 날을 쓴다
    endedAt: n.startedAt,
    rows: n.rounds.map((r, i) => ({ label: `${i + 1}라운드`, values: roundScore(r) })),
  });

  /** 끝난 판을 최근 기록에 남기고 새 판을 준비한다 */
  const newGame = (result: HistoryEntry) => {
    if (keepResult(result) || confirm('결과를 최근 기록에 저장하지 못했습니다. 그래도 지울까요?')) clear();
  };

  const padHead = (date?: string) => (
    <header class="pad-head">
      <span class="pad-title">{gameName}</span>
      <span class="pad-date">{date ? new Date(date).toLocaleDateString('ko-KR') : '날짜 ____'}</span>
    </header>
  );

  if (!notes) {
    return (
      <section class="sheet pad">
        {padHead()}
        <h2 class="pad-sub">앉은 순서대로 이름 적기</h2>
        <p class="muted">마주 앉은 1번과 3번, 2번과 4번이 한 팀입니다.</p>
        <PlayerNames
          names={names}
          onNames={setNames}
          min={4}
          max={4}
          maxLength={NAME_MAX}
          placeholder={(i) => DEFAULT_NAMES[i]}
          side={teamOf}
        />
        <button
          class="primary block"
          onClick={() => {
            rememberNames(names);
            persist(createTichuNotes(names.map((n, i) => n.trim() || DEFAULT_NAMES[i]), new Date().toISOString()));
          }}
        >
          시작
        </button>
        <RecentGames gameId={GAME_ID} />
      </section>
    );
  }

  if (editingPlayers) {
    return (
      <section class="sheet pad">
        {padHead(notes.startedAt)}
        <PlayerEditor
          players={notes.players}
          min={4}
          max={4}
          maxLength={NAME_MAX}
          onSave={(edits) => {
            persist({ ...notes, players: editNames(notes.players, edits) });
            setEditingPlayers(false);
          }}
          onCancel={() => setEditingPlayers(false)}
        />
      </section>
    );
  }

  const draft = notes.draft;
  const edit = (next: TichuRound) => persist({ ...notes, draft: next });
  const teamNames = [0, 1].map((t) => `${notes.players[t]}·${notes.players[t + 2]}`);
  const last: [number, number] = totals.at(-1) ?? [0, 0];
  const preview = roundScore(draft);
  const problem = roundProblem(draft);

  return (
    <section class="sheet pad">
      {padHead(notes.startedAt)}
      {saveFailed && (
        <p class="warn" role="alert">
          이 브라우저에서는 자동 저장이 되지 않습니다. 페이지를 닫으면 점수가 사라집니다.
        </p>
      )}
      <div class="tc-board">
        {[0, 1].map((t) => (
          <div key={t} data-team={t} data-side={t}>
            <span class="tc-team">{teamNames[t]}</span>
            <strong class="tc-total">{last[t]}</strong>
            <progress max={TARGET} value={Math.max(0, last[t])} aria-label={`${teamNames[t]} ${TARGET}점까지`} />
          </div>
        ))}
      </div>

      {over ? (
        <div role="status" class="tc-result">
          {result.status === 'win' ? `${teamNames[result.team]} 승리` : '점수가 같아 비겼습니다'}
        </div>
      ) : (
        <>
          <h2 class="pad-sub">{notes.rounds.length + 1}라운드</h2>
          <div class="tc-field" role="group" aria-label="1등으로 나간 사람">
            <span>1등으로 나간 사람</span>
            <div class="tc-seats">
              {notes.players.map((p, i) => (
                <button
                  key={i}
                  data-side={teamOf(i)}
                  aria-label={`1등 ${p}`}
                  aria-pressed={draft.first === i}
                  onClick={() => edit({ ...draft, first: draft.first === i ? null : i })}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div class="tc-field" role="group" aria-label="티츄 선언">
            <span>티츄 선언 (누를 때마다 스몰, 라지)</span>
            <div class="tc-seats">
              {notes.players.map((p, i) => (
                <button
                  key={i}
                  data-side={teamOf(i)}
                  aria-label={`티츄 선언 ${p}: ${CALL_NAME[draft.calls[i]]}`}
                  aria-pressed={draft.calls[i] > 0}
                  onClick={() => edit(setCall(draft, i))}
                >
                  {p}
                  <small>{CALL_NAME[draft.calls[i]]}</small>
                </button>
              ))}
            </div>
          </div>
          <button class="tc-double" aria-pressed={draft.double} onClick={() => edit({ ...draft, double: !draft.double })}>
            원투 (같은 팀이 1·2등) 200점
          </button>
          {!draft.double && (
            <div class="tc-field">
              <span>카드 점수</span>
              <div class="tc-split">
                <strong data-side={0}>{draft.points}</strong>
                <input
                  type="range"
                  min={MIN_POINTS}
                  max={MAX_POINTS}
                  step={POINT_STEP}
                  value={draft.points}
                  style={{ '--p': `${((draft.points - MIN_POINTS) / (MAX_POINTS - MIN_POINTS)) * 100}%` }}
                  aria-label={`${teamNames[0]} 카드 점수`}
                  aria-valuetext={`${teamNames[0]} ${draft.points}점, ${teamNames[1]} ${100 - draft.points}점`}
                  onInput={(e) => edit(setPoints(draft, Number(e.currentTarget.value)))}
                />
                <strong data-side={1}>{100 - draft.points}</strong>
              </div>
              <div class="tc-steps">
                <button aria-label={`${teamNames[0]} 5점 올리기`} onClick={() => edit(setPoints(draft, draft.points + POINT_STEP))}>
                  {teamNames[0]} +5
                </button>
                <button aria-label={`${teamNames[1]} 5점 올리기`} onClick={() => edit(setPoints(draft, draft.points - POINT_STEP))}>
                  {teamNames[1]} +5
                </button>
              </div>
            </div>
          )}
          <p class="tc-preview">
            {problem ?? (
              <>
                이번 라운드 <strong>{`${signed(preview[0])} : ${signed(preview[1])}`}</strong>
              </>
            )}
          </p>
          <button class="primary block" disabled={problem !== null} onClick={() => persist(addRound(notes))}>
            라운드 기록
          </button>
        </>
      )}

      {notes.rounds.length > 0 && (
        <table class="tc-rounds">
          <thead>
            <tr>
              <th scope="col">라운드</th>
              {teamNames.map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {notes.rounds.map((r, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {roundScore(r).map((s, t) => (
                  <td key={t}>
                    {signed(s)}
                    <small>{totals[i][t]}</small>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div class="actions">
        {over && (
          <button class="primary" onClick={() => newGame(resultOf(notes, teamNames, last))}>
            새 게임
          </button>
        )}
        {notes.rounds.length > 0 && (
          <button onClick={() => persist(removeLastRound(notes))}>마지막 라운드 고치기</button>
        )}
        {over && <ShareResult entry={resultOf(notes, teamNames, last)} />}
        <button onClick={() => setEditingPlayers(true)}>이름 고치기</button>
        {!over && (
          <button class="ghost" onClick={reset}>
            초기화
          </button>
        )}
      </div>
    </section>
  );
}
