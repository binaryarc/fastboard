// 스컬킹 점수표(Preact island). 계산은 lib/notes/skull-king, 저장은 lib/score/storage에만 위임한다.
// 한 사람이 휴대폰 1대로 모두의 예측(비딩)·획득 트릭·보너스를 적으면 라운드 점수와 누계가 바로 나온다.
import { useMemo, useRef, useState } from 'preact/hooks';
import { canRank, parseScore, rankPlayers } from '../lib/score/engine';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROUNDS,
  createSkullKingNotes,
  editSkullKingPlayers,
  finishedRounds,
  isSkullKingNotes,
  roundScore,
  runningTotals,
  setDealt,
  setEntry,
  type SkullKingEntry,
  type SkullKingNotes,
} from '../lib/notes/skull-king';
import { clearNotes, loadNotes, saveNotes, type HistoryEntry } from '../lib/score/storage';
import NumberInput from './NumberInput';
import PlayerEditor from './PlayerEditor';
import PlayerNames, { rememberNames } from './PlayerNames';
import RecentGames, { keepResult } from './RecentGames';
import { useWakeLock } from './useWakeLock';
import ShareResult from './ShareResult';
import { useStored } from './useStored';

const GAME_ID = 'skull-king';

interface Props {
  gameName: string;
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** 입력 문자열 → 0 이상 정수. 빈 칸은 null, 숫자가 아니면 'invalid' */
const parseCount = (v: string): number | null | 'invalid' => {
  const t = v.trim();
  if (t === '') return null;
  return /^\d+$/.test(t) ? Number(t) : 'invalid';
};

export default function SkullKingSheet({ gameName }: Props) {
  const { value: notes, latest, saveFailed, persist, clear } = useStored<SkullKingNotes>(
    GAME_ID,
    {
      load: (kv) => loadNotes(kv, GAME_ID, isSkullKingNotes),
      save: (kv, next) => saveNotes(kv, GAME_ID, next),
      clear: (kv) => clearNotes(kv, GAME_ID),
    },
    () => setEditingPlayers(false),
  );
  const [names, setNames] = useState<string[]>(() => Array(4).fill(''));
  const [editingPlayers, setEditingPlayers] = useState(false);
  const finished = notes?.finished ?? false;
  const roundHead = useRef<HTMLDivElement>(null);

  useWakeLock(notes !== null && !finished);

  const running = useMemo(() => (notes ? runningTotals(notes) : []), [notes]);
  const totals = running[ROUNDS - 1] ?? [];
  const ranks = useMemo(() => rankPlayers(totals), [totals]);

  const reset = () => {
    if (confirm('점수표를 모두 지울까요?')) clear();
  };

  const resultOf = (n: SkullKingNotes): HistoryEntry => ({
    gameId: GAME_ID,
    gameName,
    players: n.players,
    totals,
    ranks,
    // 끝난 시각은 따로 적지 않는다. 며칠 뒤에 새 게임을 눌러도 날짜가 맞도록 시작한 날을 쓴다
    endedAt: n.startedAt,
    rows: n.entries.map((row, r) => ({
      label: `${r + 1}라운드`,
      values: row.map((e) => roundScore(n.dealt[r], e.bid, e.tricks, e.bonus)),
    })),
  });

  /** 끝난 판을 최근 기록에 남기고 새 판을 준비한다 */
  const newGame = (saved: SkullKingNotes) => {
    if (keepResult(resultOf(saved)) || confirm('결과를 최근 기록에 저장하지 못했습니다. 그래도 지울까요?')) clear();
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
        <h2 class="pad-sub">플레이어</h2>
        <p class="muted">
          {MIN_PLAYERS}~{MAX_PLAYERS}명이 할 수 있습니다. 한 사람이 모두의 예측과 획득 트릭을 입력하세요.
        </p>
        <PlayerNames names={names} onNames={setNames} min={MIN_PLAYERS} max={MAX_PLAYERS} />
        <div class="actions">
          <button
            disabled={names.length <= MIN_PLAYERS}
            onClick={() => setNames(names.slice(0, -1))}
          >
            − 인원
          </button>
          <button
            disabled={names.length >= MAX_PLAYERS}
            onClick={() => setNames([...names, ''])}
          >
            + 인원
          </button>
          <button
            class="primary"
            onClick={() => {
              rememberNames(names);
              persist(createSkullKingNotes(names, new Date().toISOString()));
            }}
          >
            시작
          </button>
        </div>
        <RecentGames gameId={GAME_ID} />
      </section>
    );
  }

  if (finished) {
    const order = notes.players.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b]);
    return (
      <section class="sheet pad" aria-live="polite">
        {padHead(notes.startedAt)}
        <h2 class="pad-sub">최종 결과</h2>
        <ol class="result">
          {order.map((i) => (
            <li key={i} class={ranks[i] === 1 ? 'winner' : ''}>
              <span class="rank">{ranks[i]}위</span>
              <span class="name">{notes.players[i]}</span>
              <span class="score">{totals[i]}점</span>
            </li>
          ))}
        </ol>
        <div class="actions">
          <button class="primary" onClick={() => newGame(notes)}>
            새 게임
          </button>
          <button onClick={() => persist({ ...notes, finished: false })}>점수표 다시 보기</button>
          <ShareResult entry={resultOf(notes)} />
        </div>
      </section>
    );
  }

  if (editingPlayers) {
    return (
      <section class="sheet pad">
        {padHead(notes.startedAt)}
        <PlayerEditor
          players={notes.players}
          min={MIN_PLAYERS}
          max={MAX_PLAYERS}
          hasScore={(p) => notes.entries.some((row) => row[p].bid !== null || row[p].tricks !== null)}
          onSave={(edits) => {
            const next = editSkullKingPlayers(notes, edits);
            rememberNames(next.players);
            persist(next);
            setEditingPlayers(false);
          }}
          onCancel={() => setEditingPlayers(false)}
        />
      </section>
    );
  }

  const r = notes.round;
  const dealt = notes.dealt[r - 1];
  const showRanks = canRank(finishedRounds(notes));
  const goRound = (next: number) => {
    persist({ ...notes, round: Math.min(ROUNDS, Math.max(1, next)) });
    // 아래쪽 버튼으로 옮기면 첫 사람부터 바로 적을 수 있게 라운드 제목까지 올린다. 이미 보이면 그대로 둔다
    roundHead.current?.scrollIntoView({ block: 'nearest' });
  };

  const countInput = (p: number, field: 'bid' | 'tricks', label: string) => {
    const e = notes.entries[r - 1][p];
    return (
      <label class="sk-field">
        <span>{label}</span>
        <NumberInput
          inputMode="numeric"
          min={0}
          max={dealt}
          value={e[field]}
          parse={parseCount}
          aria-label={`${notes.players[p]} ${label}`}
          onValue={(v) => persist(setEntry(latest.current ?? notes, r, p, { [field]: v } as Partial<SkullKingEntry>))}
        />
      </label>
    );
  };

  return (
    <section class="sheet pad">
      {padHead(notes.startedAt)}
      {saveFailed && (
        <p class="warn" role="alert">
          이 브라우저에서는 자동 저장이 되지 않습니다. 페이지를 닫으면 점수가 사라집니다.
        </p>
      )}
      <div class="sk-round-head" ref={roundHead}>
        <button aria-label="이전 라운드" disabled={r <= 1} onClick={() => goRound(r - 1)}>
          ‹
        </button>
        <h2 class="pad-sub">
          {r}라운드 <small>· 카드 {dealt}장</small>
        </h2>
        <button aria-label="라운드 이동 다음" disabled={r >= ROUNDS} onClick={() => goRound(r + 1)}>
          ›
        </button>
      </div>
      <p class="muted sk-dealt">
        받은 카드
        <button aria-label="받은 카드 줄이기" disabled={dealt <= 1} onClick={() => persist(setDealt(notes, r, dealt - 1))}>
          −
        </button>
        <button aria-label="받은 카드 늘리기" disabled={dealt >= r} onClick={() => persist(setDealt(notes, r, dealt + 1))}>
          +
        </button>
        <small>7~8인에서 카드가 모자라 장수를 반복할 때만 바꿉니다</small>
      </p>
      <ul class="sk-players">
        {notes.players.map((name, p) => {
          const e = notes.entries[r - 1][p];
          const score = roundScore(dealt, e.bid, e.tricks, e.bonus);
          const hit = e.bid !== null && e.bid === e.tricks;
          return (
            <li key={p} data-player={name} class={score === null ? '' : hit ? 'hit' : 'miss'}>
              <div class="sk-name">
                <strong>{name}</strong>
                <span class="sk-round">{score === null ? '–' : signed(score)}</span>
              </div>
              <div class="sk-inputs">
                {countInput(p, 'bid', '예측')}
                {countInput(p, 'tricks', '획득')}
                <label class="sk-field">
                  <span>보너스</span>
                  <NumberInput
                    inputMode="numeric"
                    step={10}
                    value={e.bonus || null}
                    parse={parseScore}
                    placeholder="0"
                    aria-label={`${name} 보너스`}
                    onValue={(v) => persist(setEntry(latest.current ?? notes, r, p, { bonus: v ?? 0 }))}
                  />
                </label>
              </div>
              <div class="sk-sum">
                누계 <strong class="sk-total">{running[r - 1][p]}</strong>
              </div>
            </li>
          );
        })}
      </ul>
      <p class="muted sk-help">
        맞히면 예측×20(0 예측은 카드 수×10)에 보너스를 더합니다. 틀리면 차이×-10(0 예측은 카드 수×-10)이고 보너스는 없습니다.
      </p>
      <div class="actions">
        {r < ROUNDS ? (
          <button class="primary" onClick={() => goRound(r + 1)}>
            다음 라운드
          </button>
        ) : (
          <button class="primary" onClick={() => persist({ ...notes, finished: true })}>
            게임 종료
          </button>
        )}
        <button onClick={() => setEditingPlayers(true)}>이름·인원</button>
        <button class="ghost" onClick={reset}>
          초기화
        </button>
      </div>
      <details class="sk-table">
        <summary>라운드별 점수표</summary>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">라운드</th>
                {notes.players.map((p, i) => (
                  <th key={i} scope="col">
                    {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {notes.entries.map((row, ri) => (
                <tr key={ri} class={ri + 1 === r ? 'current' : undefined}>
                  <th scope="row">
                    <button class="link" aria-label={`${ri + 1}라운드로 이동`} onClick={() => goRound(ri + 1)}>
                      {ri + 1}
                    </button>
                  </th>
                  {row.map((e, p) => {
                    const s = roundScore(notes.dealt[ri], e.bid, e.tricks, e.bonus);
                    return (
                      <td key={p}>
                        {s === null ? '' : signed(s)}
                        {s !== null && <small>{running[ri][p]}</small>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">합계</th>
                {totals.map((t, i) => (
                  <td key={i} class={showRanks && ranks[i] === 1 ? 'winner' : ''}>
                    <strong class="total">{t}</strong>
                    <small>{showRanks ? `${ranks[i]}위` : '–'}</small>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </details>
    </section>
  );
}
