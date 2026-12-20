// 점수표 UI(Preact island). 계산은 lib/score/engine, 저장은 lib/score/storage에만 위임한다.
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  MAX_PLAYERS,
  addRound,
  createSheet,
  parseScore,
  rankPlayers,
  removeLastRound,
  setValue,
  totals,
  type ScoringDef,
  type Sheet,
} from '../lib/score/engine';
import {
  archiveGame,
  browserKV,
  clearSession,
  loadHistory,
  loadSession,
  saveSession,
  type HistoryEntry,
} from '../lib/score/storage';

interface Props {
  gameId: string;
  gameName: string;
  scoring: ScoringDef;
  minPlayers: number;
  maxPlayers: number;
}

type Phase = { kind: 'setup' } | { kind: 'play' } | { kind: 'done'; entry: HistoryEntry };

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
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' });
  const [names, setNames] = useState<string[]>(() => Array(Math.max(minPlayers, 2)).fill(''));
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [previous, setPrevious] = useState<Sheet | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);

  // 하이드레이션 후 진행 중이던 판 복원
  useEffect(() => {
    const kv = browserKV();
    if (!kv) return;
    setHistory(loadHistory(kv).filter((h) => h.gameId === gameId));
    const s = loadSession(kv, gameId);
    if (s) {
      setSheet(s.current);
      setPrevious(s.previous);
      setPhase({ kind: 'play' });
    }
  }, [gameId]);

  useWakeLock(phase.kind === 'play');

  /** 화면 상태와 저장소를 함께 갱신. 저장 실패는 경고로 알린다(데이터 유실 방지) */
  const persist = (current: Sheet, prev: Sheet | null) => {
    setSheet(current);
    setPrevious(prev);
    const kv = browserKV();
    setSaveFailed(kv ? !saveSession(kv, { current, previous: prev }) : true);
  };

  const totalScores = useMemo(() => (sheet ? totals(sheet) : []), [sheet]);
  const ranks = useMemo(
    () => (sheet ? rankPlayers(totalScores, sheet.lowerIsBetter) : []),
    [sheet, totalScores],
  );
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
    persist(createSheet(gameId, scoring, names, new Date().toISOString()), null);
    setPhase({ kind: 'play' });
  };

  const finish = () => {
    if (!sheet || !confirm('게임을 끝내고 결과를 기록할까요?')) return;
    const entry: HistoryEntry = {
      gameId,
      gameName,
      players: sheet.players,
      totals: totalScores,
      ranks,
      endedAt: new Date().toISOString(),
    };
    const kv = browserKV();
    if (kv) {
      archiveGame(kv, entry);
      clearSession(kv, gameId);
      setHistory(loadHistory(kv).filter((h) => h.gameId === gameId));
    }
    setPhase({ kind: 'done', entry });
  };

  const reset = (keepPlayers: boolean) => {
    if (phase.kind === 'play' && !confirm('진행 중인 점수를 지울까요?')) return;
    const kv = browserKV();
    if (kv) clearSession(kv, gameId);
    if (keepPlayers && sheet) setNames(sheet.players);
    setSheet(null);
    setPrevious(null);
    setPhase({ kind: 'setup' });
  };

  if (phase.kind === 'done') {
    const { entry } = phase;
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
        <div class="actions">
          <button class="primary" onClick={() => reset(true)}>
            같은 멤버로 다시
          </button>
          <button onClick={() => reset(false)}>새 게임</button>
        </div>
      </section>
    );
  }

  if (phase.kind === 'setup' || !sheet) {
    return (
      <section class="sheet pad">
        {padHead()}
        <h2 class="pad-sub">플레이어</h2>
        <p class="muted">
          {minPlayers === max ? `${max}명` : `${minPlayers}~${max}명`} · 한 사람이 모두의 점수를
          입력합니다
        </p>
        <ol class="players">
          {names.map((n, i) => (
            <li key={i}>
              <input
                type="text"
                value={n}
                maxLength={12}
                placeholder={`플레이어 ${i + 1}`}
                aria-label={`플레이어 ${i + 1} 이름`}
                onInput={(e) => {
                  const v = e.currentTarget.value;
                  setNames((prev) => prev.map((old, j) => (j === i ? v : old)));
                }}
              />
            </li>
          ))}
        </ol>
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
        {history.length > 0 && (
          <details class="history">
            <summary>최근 기록 {history.length}판</summary>
            <ul>
              {history.map((h) => (
                <li key={h.endedAt}>
                  <time dateTime={h.endedAt}>{new Date(h.endedAt).toLocaleDateString('ko-KR')}</time>{' '}
                  {h.players.map((p, i) => `${p} ${h.totals[i]}`).join(' · ')}
                </li>
              ))}
            </ul>
          </details>
        )}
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
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">항목</th>
              {sheet.players.map((p, i) => (
                <th key={i} scope="col">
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
                <th scope="row">
                  {row.label}
                  {row.hint && <small>{row.hint}</small>}
                </th>
                {sheet.players.map((p, i) => (
                  <td key={i}>
                    <input
                      type="number"
                      step={1}
                      value={sheet.values[row.id][i] ?? ''}
                      aria-label={`${p} ${row.label}`}
                      onChange={(e) => {
                        const v = parseScore(e.currentTarget.value);
                        if (v === 'invalid') {
                          e.currentTarget.value = String(sheet.values[row.id][i] ?? '');
                          return;
                        }
                        persist(setValue(sheet, row.id, i, v), sheet);
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">합계</th>
              {totalScores.map((t, i) => (
                <td key={i} class={ranks[i] === 1 ? 'winner' : ''}>
                  <strong class="total">{t}</strong>
                  <small>{ranks[i]}위</small>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <div class="actions">
        <button disabled={!previous} onClick={() => previous && persist(previous, null)}>
          되돌리기
        </button>
        {sheet.kind === 'rounds' && (
          <>
            <button onClick={() => persist(addRound(sheet), sheet)}>+ 라운드</button>
            <button
              disabled={sheet.rows.length <= 1}
              onClick={() => persist(removeLastRound(sheet), sheet)}
            >
              − 라운드
            </button>
          </>
        )}
        <button class="primary" onClick={finish}>
          게임 종료
        </button>
        <button class="ghost" onClick={() => reset(false)}>
          초기화
        </button>
      </div>
    </section>
  );
}
