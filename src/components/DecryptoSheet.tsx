// 디크립토 노트 시트(Preact island). 규칙·계산은 lib/notes/decrypto, 저장은 lib/score/storage에만 위임한다.
// 한 팀이 휴대폰 1대로 노트 시트 1장을 함께 본다는 전제(종이 노트 시트와 같은 쓰임).
import { useMemo, useState } from 'preact/hooks';
import {
  CLUES_PER_ROUND,
  MAX_ROUNDS,
  MAX_TOKENS,
  adjustToken,
  createDecryptoNotes,
  isDecryptoNotes,
  keywordClues,
  otherColor,
  outcome,
  parseDigit,
  setLine,
  type ClueLine,
  type DecryptoNotes,
  type Outcome,
  type TeamColor,
  type TokenKind,
} from '../lib/notes/decrypto';
import { clearNotes, loadNotes, saveNotes } from '../lib/score/storage';
import NumberInput from './NumberInput';
import { useWakeLock } from './ScoreSheet';
import { useStored } from './useStored';

const GAME_ID = 'decrypto';
const COLOR_NAME: Record<TeamColor, string> = { white: '흰', black: '검은' };
const TOKEN_NAME: Record<TokenKind, string> = { interception: '가로채기', miscommunication: '오해' };

interface Props {
  gameName: string;
}

export default function DecryptoSheet({ gameName }: Props) {
  const { value: notes, saveFailed, persist, clear } = useStored<DecryptoNotes>(GAME_ID, {
    load: (kv) => loadNotes(kv, GAME_ID, isDecryptoNotes),
    save: (kv, next) => saveNotes(kv, GAME_ID, next),
    clear: (kv) => clearNotes(kv, GAME_ID),
  });
  const [teamName, setTeamName] = useState('');
  const [color, setColor] = useState<TeamColor>('white');
  /** 고른 면. 고르기 전에는 우리 팀 면을 보여 준다 */
  const [picked, setPicked] = useState<TeamColor | null>(null);
  const side = picked ?? notes?.ourColor ?? 'white';
  const [result, setResult] = useState<Outcome | null>(null);

  useWakeLock(notes !== null && result === null);

  const columns = useMemo(() => (notes ? keywordClues(notes, side) : []), [notes, side]);

  const reset = () => {
    if (notes && result === null && !confirm('노트를 모두 지울까요?')) return;
    clear();
    setResult(null);
  };

  const padHead = (date?: string) => (
    <header class="pad-head">
      <span class="pad-title" data-kind="note">
        {gameName}
      </span>
      <span class="pad-date">{date ? new Date(date).toLocaleDateString('ko-KR') : '날짜 ____'}</span>
    </header>
  );

  if (!notes) {
    return (
      <section class="sheet pad">
        {padHead()}
        <h2 class="pad-sub">팀 정하기</h2>
        <p class="muted">팀마다 휴대폰 1대를 노트 시트로 씁니다. 받은 가림막 색을 고르세요.</p>
        <input
          type="text"
          value={teamName}
          maxLength={16}
          placeholder="팀 이름"
          aria-label="팀 이름"
          onInput={(e) => setTeamName(e.currentTarget.value)}
        />
        <div class="actions">
          {(['white', 'black'] as const).map((c) => (
            <button
              key={c}
              class={`team-pick ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
            >
              {COLOR_NAME[c]} 가림막
            </button>
          ))}
        </div>
        <button
          class="primary block"
          onClick={() => {
            setPicked(null);
            setResult(null);
            persist(createDecryptoNotes(teamName, color, new Date().toISOString()));
          }}
        >
          시작
        </button>
      </section>
    );
  }

  const teamLabel = (c: TeamColor) => (c === notes.ourColor ? '우리 팀' : '상대 팀');

  if (result) {
    return (
      <section class="sheet pad" aria-live="polite">
        {padHead(notes.startedAt)}
        <h2 class="pad-sub">최종 결과</h2>
        <p class="decrypto-result">
          {result.status === 'win' &&
            `${teamLabel(result.winner)} 승리${result.by === 'points' ? ' (점수 판정: 가로채기 +1, 오해 -1)' : ''}`}
          {result.status === 'keywords' &&
            '점수도 같습니다. 서로 상대 팀 키워드 4개를 말해 더 많이 맞힌 팀이 이깁니다. 그래도 같으면 공동 승리입니다.'}
        </p>
        <div class="actions">
          <button class="primary" onClick={reset}>
            새 게임
          </button>
          <button onClick={() => setResult(null)}>노트 다시 보기</button>
        </div>
      </section>
    );
  }

  const finishRound = () => {
    const o = outcome(notes.tokens, notes.round);
    if (o.status !== 'ongoing') {
      setResult(o);
      return;
    }
    persist({ ...notes, round: Math.min(MAX_ROUNDS, notes.round + 1) });
  };

  const digitInput = (r: number, i: number, line: ClueLine, field: 'guess' | 'answer') => (
    <NumberInput
      type="text"
      inputMode="numeric"
      maxLength={1}
      class="digit"
      value={line[field]}
      parse={parseDigit}
      aria-label={`${r + 1}라운드 단서 ${i + 1} ${field === 'guess' ? '추측' : '정답'}`}
      onValue={(v) => persist(setLine(notes, side, r, i, { [field]: v }))}
    />
  );

  return (
    <section class={`sheet pad decrypto side-${side}`}>
      {padHead(notes.startedAt)}
      {saveFailed && (
        <p class="warn" role="alert">
          이 브라우저에서는 자동 저장이 되지 않습니다. 페이지를 닫으면 노트가 사라집니다.
        </p>
      )}
      <p class="pad-sub">
        {notes.teamName} · {COLOR_NAME[notes.ourColor]} 가림막
      </p>

      <div class="side-tabs" role="group" aria-label="노트 면 선택">
        {([notes.ourColor, otherColor(notes.ourColor)] as const).map((c) => (
          <button key={c} class={`side-tab ${c}`} aria-pressed={side === c} onClick={() => setPicked(c)}>
            {c === notes.ourColor ? '우리 팀 단서' : '상대 팀 단서'}
          </button>
        ))}
      </div>

      <ol class="rounds">
        {notes.sides[side].slice(0, notes.round).map((lines, r) => (
          <li key={r} class={r + 1 === notes.round ? 'current' : ''}>
            <span class="round-no">#{String(r + 1).padStart(2, '0')}</span>
            <table>
              <thead>
                <tr>
                  <th scope="col">단서</th>
                  <th scope="col">추측</th>
                  <th scope="col">정답</th>
                </tr>
              </thead>
              <tbody>
                {lines.slice(0, CLUES_PER_ROUND).map((line, i) => (
                  <tr key={i}>
                    <td>
                      <input
                        type="text"
                        class="clue"
                        maxLength={40}
                        value={line.clue}
                        aria-label={`${r + 1}라운드 단서 ${i + 1}`}
                        onInput={(e) => persist(setLine(notes, side, r, i, { clue: e.currentTarget.value }))}
                      />
                    </td>
                    <td>{digitInput(r, i, line, 'guess')}</td>
                    <td>{digitInput(r, i, line, 'answer')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ol>

      <h3 class="pad-sub">키워드별 단서</h3>
      <div class="keyword-grid">
        {columns.map((clues, k) => (
          <div key={k} data-keyword={k + 1}>
            <strong>{k + 1}</strong>
            <ul>
              {clues.map((c, j) => (
                <li key={j}>{c}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 class="pad-sub">토큰</h3>
      <div class="tokens">
        {([notes.ourColor, otherColor(notes.ourColor)] as const).map((c) => (
          <div key={c} class="token-team">
            <strong>{teamLabel(c)}</strong>
            {(['interception', 'miscommunication'] as const).map((kind) => (
              <div key={kind} class={`token-row ${kind}`}>
                <span>{TOKEN_NAME[kind]}</span>
                <span class="pips" aria-label={`${teamLabel(c)} ${TOKEN_NAME[kind]} ${notes.tokens[c][kind]}개`}>
                  {[0, 1].map((n) => (
                    <i key={n} class={n < notes.tokens[c][kind] ? 'on' : ''} />
                  ))}
                </span>
                <button
                  aria-label={`${teamLabel(c)} ${TOKEN_NAME[kind]} -1`}
                  disabled={notes.tokens[c][kind] === 0}
                  onClick={() => persist(adjustToken(notes, c, kind, -1))}
                >
                  −
                </button>
                <button
                  aria-label={`${teamLabel(c)} ${TOKEN_NAME[kind]} +1`}
                  disabled={notes.tokens[c][kind] >= MAX_TOKENS}
                  onClick={() => persist(adjustToken(notes, c, kind, 1))}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div class="actions">
        <button class="primary" onClick={finishRound}>
          {notes.round}라운드 마치기
        </button>
        <button class="ghost" onClick={reset}>
          초기화
        </button>
      </div>
    </section>
  );
}
