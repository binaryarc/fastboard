// 점수표 UI(Preact island). 계산은 lib/score/engine, 저장은 lib/score/storage에만 위임한다.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  MAX_PLAYERS,
  addRound,
  bonusSum,
  breakTie,
  canRank,
  createSheet,
  editPlayers,
  fillBonus,
  filledCounts,
  parseScore,
  rankPlayers,
  reachedTarget,
  removeLastRound,
  setValue,
  tiedLeaders,
  totals,
  winnerFix,
  type Bonus,
  type ScoringDef,
  type Sheet,
} from '../lib/score/engine';
import { CARD_PADS } from '../lib/score/cards';
import { clearSession, loadSession, saveSession, type HistoryEntry, type Session } from '../lib/score/storage';
import CardHelper from './CardHelper';
import NumberInput from './NumberInput';
import PlayerEditor from './PlayerEditor';
import PlayerNames, { rememberNames } from './PlayerNames';
import RecentGames, { keepResult } from './RecentGames';
import ScienceHelper from './ScienceHelper';
import ShareResult from './ShareResult';
import { useStored } from './useStored';

interface Props {
  gameId: string;
  gameName: string;
  scoring: ScoringDef;
  minPlayers: number;
  maxPlayers: number;
}

/** 끝낸 뒤 화면. archived가 false면 최근 기록에 저장하지 못해 점수표를 남겨 둔 상태 */
interface Done {
  entry: HistoryEntry;
  archived: boolean;
  tieBroken: boolean;
}

/** 플레이 중 화면 꺼짐 방지. 미지원 브라우저는 조용히 무시 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => (lock = l))
        .catch(() => {});
    const onVisible = () => document.visibilityState === 'visible' && acquire();
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

export default function ScoreSheet({ gameId, gameName, scoring, minPlayers, maxPlayers }: Props) {
  const max = Math.min(maxPlayers, MAX_PLAYERS);
  const blankNames = () => Array<string>(Math.max(minPlayers, 2)).fill('');
  const [names, setNames] = useState<string[]>(blankNames);
  const [done, setDone] = useState<Done | null>(null);
  /** 동점 확인 화면에 적는 값: 기준 id → 플레이어별 값. null이면 그 화면이 아니다 */
  const [tieValues, setTieValues] = useState<Record<string, (number | null)[]> | null>(null);
  const [reverted, setReverted] = useState(false);
  const [editingPlayers, setEditingPlayers] = useState(false);
  /** 점수 계산 화면을 연 항목이나 라운드의 id */
  const [helping, setHelping] = useState<string | null>(null);
  /** 지금 적는 칸. 휴대폰 키보드가 이름 줄을 가려도 누구의 무슨 점수인지 보이게 한다 */
  const [typing, setTyping] = useState<{ rowId: string; player: number } | null>(null);
  /** 지금 고치는 칸과 고치기 전 판. 글자를 칠 때마다 저장해도 되돌리기는 칸 단위로 하기 위한 것 */
  const editing = useRef<{ cell: string; from: Session } | null>(null);

  const { value: session, latest, saveFailed, persist, clear } = useStored<Session>(
    gameId,
    {
      // 보너스 자동 계산이 생기기 전에 시작한 판도 이어서 쓸 수 있게 불러올 때 다시 채운다
      load: (kv) => {
        const s = loadSession(kv, gameId);
        return s && { current: fillBonus(s.current, scoring), previous: s.previous && fillBonus(s.previous, scoring) };
      },
      save: saveSession,
      clear: (kv) => clearSession(kv, gameId),
    },
    () => {
      editing.current = null;
      setDone(null);
      setTieValues(null);
      setEditingPlayers(false);
      setHelping(null);
    },
  );
  const sheet = session?.current ?? null;
  const previous = session?.previous ?? null;

  useWakeLock(sheet !== null && done === null);

  /** 버튼으로 판을 바꾼다(칸 입력은 typeScore) */
  const change = (current: Sheet, prev: Sheet | null) => {
    editing.current = null;
    setReverted(false);
    persist({ current, previous: prev });
  };

  const typeScore = (rowId: string, player: number, v: number | null) => {
    const now = latest.current;
    if (!now) return;
    const cell = `${rowId}:${player}`;
    if (editing.current?.cell !== cell) editing.current = { cell, from: now };
    const { from } = editing.current;
    persist(
      from.current.values[rowId][player] === v
        ? from
        : { current: fillBonus(setValue(from.current, rowId, player, v), scoring), previous: from.current },
    );
  };

  const totalScores = useMemo(() => (sheet ? totals(sheet) : []), [sheet]);
  const ranks = useMemo(
    () => (sheet ? rankPlayers(totalScores, sheet.lowerIsBetter) : []),
    [sheet, totalScores],
  );
  // 저절로 채우는 보너스 칸(요트 다이스): 행 id → 조건
  const bonuses = useMemo<Record<string, Bonus>>(
    () =>
      scoring.type === 'categories'
        ? Object.fromEntries(scoring.categories.flatMap((c) => (c.bonus ? [[c.id, c.bonus]] : [])))
        : {},
    [scoring],
  );
  const helpers = useMemo(
    () => (scoring.type === 'categories' ? scoring.categories.filter((c) => c.helper).map((c) => c.id) : []),
    [scoring],
  );
  const showRanks = sheet !== null && canRank(filledCounts(sheet, Object.keys(bonuses)));
  // 합이 0이어야 하는 게임(루미큐브): 승자 칸에 넣을 점수가 있는 라운드
  const fixes =
    sheet && scoring.type === 'rounds' && scoring.zeroSum
      ? sheet.rows.flatMap((row) => {
          const fix = winnerFix(sheet.values[row.id]);
          return fix ? [{ row, ...fix, wrong: sheet.values[row.id][fix.player] !== null }] : [];
        })
      : [];
  // 낸 카드로 계산하는 게임(로스트 시티, 플립7): 아직 다 적지 않은 첫 라운드를 계산한다
  const cardPad = scoring.type === 'rounds' && scoring.helper ? CARD_PADS[scoring.helper] : null;
  const openRound = cardPad && sheet?.rows.find((r) => sheet.values[r.id].some((v) => v === null));
  const target = scoring.type === 'rounds' ? scoring.target : undefined;
  const reached = sheet && target ? reachedTarget(sheet, target) : [];
  const tieBreaks = (scoring.type === 'categories' && scoring.tieBreaks) || [];
  const tied = tiedLeaders(ranks);
  // 행 id → 색 띠. 시트에는 저장하지 않고 게임 정의에서 매번 읽는다(저장 형식 v1 유지)
  const rowColor = useMemo<Record<string, string>>(
    () =>
      scoring.type === 'categories'
        ? Object.fromEntries(
            scoring.categories.flatMap((c) => (c.color ? [[c.id, c.color]] : [])),
          )
        : {},
    [scoring],
  );

  /** 종이 기록지 머리: 게임 이름과 날짜 칸 */
  const padHead = (date?: string) => (
    <header class="pad-head">
      <span class="pad-title">{gameName}</span>
      <span class="pad-date">
        {date ? new Date(date).toLocaleDateString('ko-KR') : '날짜 ____'}
      </span>
    </header>
  );

  const start = () => {
    setDone(null);
    setTieValues(null);
    rememberNames(names);
    change(createSheet(gameId, scoring, names, new Date().toISOString()), null);
  };

  /** 마지막 라운드 지우기. 점수가 적혀 있으면 묻는다 */
  const dropRound = () => {
    if (!sheet) return;
    const last = sheet.rows[sheet.rows.length - 1];
    const empty = sheet.values[last.id].every((v) => v === null);
    if (empty || confirm(`${last.label}에 적은 점수를 지울까요?`)) change(removeLastRound(sheet), sheet);
  };

  const finish = () => {
    if (!sheet || !confirm('게임을 끝내고 결과를 기록할까요?')) return;
    if (tied.length > 0 && tieBreaks.length > 0) {
      setTieValues(Object.fromEntries(tieBreaks.map((b) => [b.id, sheet.players.map(() => null)])));
    } else record(sheet, ranks);
  };

  /** 결과를 최근 기록에 남긴다. 저장에 성공했을 때만 진행 중인 판을 지운다 */
  const record = (final: Sheet, finalRanks: number[]) => {
    const entry: HistoryEntry = {
      gameId,
      gameName,
      players: final.players,
      totals: totalScores,
      ranks: finalRanks,
      endedAt: new Date().toISOString(),
      rows: final.rows.map((r) => ({ label: r.label, values: final.values[r.id] })),
    };
    const archived = keepResult(entry);
    if (archived) clear();
    setTieValues(null);
    setDone({ entry, archived, tieBroken: tiedLeaders(finalRanks).length < tied.length });
  };

  const reset = (nextNames: string[]) => {
    clear();
    setNames(nextNames);
    setDone(null);
    setReverted(false);
  };

  if (done) {
    const { entry, archived, tieBroken } = done;
    const order = entry.players.map((_, i) => i).sort((a, b) => entry.ranks[a] - entry.ranks[b]);
    return (
      <section class="sheet pad" aria-live="polite">
        {padHead(entry.endedAt)}
        <h2 class="pad-sub">최종 결과</h2>
        <ol class="result">
          {order.map((i) => (
            <li key={i} class={entry.ranks[i] === 1 ? 'winner' : ''}>
              <span class="rank">{entry.ranks[i]}위</span>
              <span class="name">{entry.players[i]}</span>
              <span class="score">{entry.totals[i]}점</span>
            </li>
          ))}
        </ol>
        {tieBroken && <p class="muted">점수가 같아 {tieBreaks.map((b) => b.label).join(', ')} 순으로 비교했습니다.</p>}
        {!archived && (
          <p class="warn" role="alert">
            이 결과를 최근 기록에 저장하지 못했습니다. 점수표는 지우지 않고 남겨 두었습니다.
          </p>
        )}
        <div class="actions">
          <button class="primary" onClick={() => reset(entry.players)}>
            같은 멤버로 다시
          </button>
          <button onClick={() => reset(blankNames())}>새 게임</button>
          {!archived && <button onClick={() => setDone(null)}>점수표로 돌아가기</button>}
          <ShareResult entry={entry} />
        </div>
      </section>
    );
  }

  if (!sheet) {
    return (
      <section class="sheet pad">
        {padHead()}
        <h2 class="pad-sub">플레이어</h2>
        <p class="muted">
          {minPlayers === max ? `${max}명` : `${minPlayers}~${max}명`}이 할 수 있습니다. 한 사람이 모두의 점수를 입력하세요.
        </p>
        <PlayerNames names={names} onNames={setNames} min={Math.max(minPlayers, 2)} max={max} />
        {names.length < minPlayers && (
          <p class="notice">
            이 게임의 공식 인원은 {minPlayers}~{max}명입니다. 그대로 시작해도 됩니다.
          </p>
        )}
        <div class="actions">
          <button disabled={names.length <= 1} onClick={() => setNames(names.slice(0, -1))}>
            − 인원
          </button>
          <button disabled={names.length >= max} onClick={() => setNames([...names, ''])}>
            + 인원
          </button>
          <button class="primary" onClick={start}>
            시작
          </button>
        </div>
        <RecentGames gameId={gameId} />
      </section>
    );
  }

  if (editingPlayers) {
    return (
      <section class="sheet pad">
        {padHead(sheet.startedAt)}
        <PlayerEditor
          players={sheet.players}
          min={1}
          max={max}
          hasScore={(p) => sheet.rows.some((r) => sheet.values[r.id][p] !== null)}
          onSave={(edits) => {
            const next = editPlayers(sheet, edits);
            rememberNames(next.players);
            change(next, sheet);
            setEditingPlayers(false);
          }}
          onCancel={() => setEditingPlayers(false)}
        />
      </section>
    );
  }

  if (helping) {
    const helper = {
      players: sheet.players,
      scores: sheet.values[helping],
      onSave: (scores: (number | null)[]) => {
        change(scores.reduce((s, v, p) => setValue(s, helping, p, v), sheet), sheet);
        setHelping(null);
      },
      onCancel: () => setHelping(null),
    };
    return (
      <section class="sheet pad">
        {padHead(sheet.startedAt)}
        {cardPad ? (
          <CardHelper
            {...helper}
            pad={cardPad}
            title={`${sheet.rows.find((r) => r.id === helping)?.label} 점수 계산`}
          />
        ) : (
          <ScienceHelper {...helper} />
        )}
      </section>
    );
  }

  if (tieValues) {
    const asked = tieBreaks.filter((b) => !sheet.values[b.id]);
    const keys = tieBreaks.map((b) => ({
      // 점수 항목의 빈칸은 합계와 똑같이 0으로 본다
      values: sheet.values[b.id]?.map((v) => v ?? 0) ?? tieValues[b.id],
      lowerIsBetter: b.lowerIsBetter,
    }));
    return (
      <section class="sheet pad">
        {padHead(sheet.startedAt)}
        <h2 class="pad-sub">1위가 {tied.length}명입니다</h2>
        <p class="muted">아래를 모두 적으면 게임 규칙대로 순위를 가립니다. 비워 두면 공동 1위로 기록합니다.</p>
        {asked.map((b) => (
          <fieldset key={b.id} class="tie">
            <legend>
              {b.label} <small>({b.lowerIsBetter ? '적은' : '많은'} 사람이 이김)</small>
            </legend>
            {tied.map((p) => (
              <label key={p}>
                <span>{sheet.players[p]}</span>
                <NumberInput
                  inputMode="numeric"
                  min={0}
                  value={tieValues[b.id][p]}
                  parse={parseScore}
                  aria-label={`${sheet.players[p]} ${b.label}`}
                  onValue={(v) =>
                    setTieValues((prev) => prev && { ...prev, [b.id]: prev[b.id].map((old, i) => (i === p ? v : old)) })
                  }
                />
              </label>
            ))}
          </fieldset>
        ))}
        <div class="actions">
          <button class="primary" onClick={() => record(sheet, breakTie(ranks, keys))}>
            결과 보기
          </button>
          <button onClick={() => setTieValues(null)}>점수표로 돌아가기</button>
        </div>
      </section>
    );
  }

  return (
    <section class="sheet pad">
      {padHead(sheet.startedAt)}
      {saveFailed && (
        <p class="warn" role="alert">
          이 브라우저에서는 자동 저장이 되지 않습니다. 페이지를 닫으면 점수가 사라집니다.
        </p>
      )}
      {typing && (
        <p class="typing" aria-hidden="true">
          {sheet.players[typing.player]} <span>{sheet.rows.find((r) => r.id === typing.rowId)?.label}</span>
        </p>
      )}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">항목</th>
              {sheet.players.map((p, i) => (
                <th key={i} scope="col" class={typing?.player === i ? 'on' : undefined}>
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row) => (
              <tr
                key={row.id}
                style={rowColor[row.id] ? `--row-color: ${rowColor[row.id]}` : undefined}
                class={rowColor[row.id] ? 'tinted' : undefined}
              >
                <th scope="row" class={typing?.rowId === row.id ? 'on' : undefined}>
                  {row.label}
                  {row.hint && <small>{row.hint}</small>}
                  {helpers.includes(row.id) && (
                    <button class="help" onClick={() => setHelping(row.id)}>
                      기호로 계산
                    </button>
                  )}
                </th>
                {sheet.players.map((p, i) =>
                  bonuses[row.id] ? (
                    <td key={i} class="auto">
                      {sheet.values[row.id][i]}
                      <small>
                        {bonusSum(sheet, bonuses[row.id], i)}/{bonuses[row.id].min}
                      </small>
                    </td>
                  ) : (
                    <td
                      key={i}
                      onFocusIn={() => setTyping({ rowId: row.id, player: i })}
                      onFocusOut={() => setTyping(null)}
                    >
                      <NumberInput
                        step={1}
                        value={sheet.values[row.id][i]}
                        parse={parseScore}
                        aria-label={`${p} ${row.label}`}
                        onValue={(v) => typeScore(row.id, i, v)}
                        onDone={(bad) => {
                          editing.current = null;
                          setReverted(bad);
                        }}
                      />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">합계</th>
              {totalScores.map((t, i) => (
                <td key={i} class={showRanks && ranks[i] === 1 ? 'winner' : ''}>
                  <strong class="total">{t}</strong>
                  <small>{showRanks ? `${ranks[i]}위` : '–'}</small>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {reverted && (
        <p class="notice" role="status">
          정수만 적을 수 있어 적기 전 점수로 되돌렸습니다. 음수는 -30처럼 적습니다.
        </p>
      )}
      {target && reached.length > 0 && (
        <p class="notice" role="status">
          {/* 목표 점수에 닿은 공동 1위는 모두가 라운드를 더 해서 가린다(플립7 제작사 FAQ) */}
          {tied.length > 0
            ? `${tied.map((p) => sheet.players[p]).join(', ')}: ${target}점을 채운 공동 1위입니다. 승자가 나올 때까지 모두 한 라운드 더 합니다.`
            : `${reached.map((p) => sheet.players[p]).join(', ')}: ${target}점을 채웠습니다. 게임 종료를 누르면 결과를 기록합니다.`}
        </p>
      )}
      {openRound && (
        <div class="fixes">
          <button onClick={() => setHelping(openRound.id)}>{openRound.label} 카드로 계산</button>
        </div>
      )}
      {fixes.length > 0 && (
        <div class="fixes">
          {fixes.map(({ row, player, score, wrong }) => (
            <button key={row.id} onClick={() => change(setValue(sheet, row.id, player, score), sheet)}>
              {wrong
                ? `${row.label} 합이 0이 아님: ${sheet.players[player]} 점수를 +${score}점으로 고치기`
                : `${row.label} 승자 ${sheet.players[player]}에게 +${score}점 넣기`}
            </button>
          ))}
        </div>
      )}
      <div class="actions">
        <button disabled={!previous} onClick={() => previous && change(previous, null)}>
          되돌리기
        </button>
        {sheet.kind === 'rounds' && (
          <>
            <button onClick={() => change(addRound(sheet), sheet)}>+ 라운드</button>
            <button
              disabled={sheet.rows.length <= 1}
              onClick={dropRound}
            >
              − 라운드
            </button>
          </>
        )}
        <button onClick={() => setEditingPlayers(true)}>이름·인원</button>
        <button class="primary" onClick={finish}>
          게임 종료
        </button>
        <button class="ghost" onClick={() => confirm('진행 중인 점수를 지울까요?') && reset(names)}>
          초기화
        </button>
      </div>
    </section>
  );
}
