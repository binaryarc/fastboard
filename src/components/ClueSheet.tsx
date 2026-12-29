// 클루 추리 노트(Preact island). 추론은 lib/notes/clue, 저장은 lib/score/storage에만 위임한다.
// 한 사람이 자기 휴대폰을 추리 노트 한 장처럼 쓴다. 흐린 표시는 자동으로 채운 것이다.
import { useMemo, useState } from 'preact/hooks';
import { editNames } from '../lib/score/engine';
import {
  CLUE_EDITIONS,
  GROUPS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  addSuggestion,
  createClueNotes,
  deduce,
  isClueNotes,
  nextMark,
  removeSuggestion,
  setMark,
  tableCardCount,
  toggleHand,
  type ClueNotes,
  type Edition,
  type Mark,
} from '../lib/notes/clue';
import { clearNotes, loadNotes, saveNotes } from '../lib/score/storage';
import PlayerEditor from './PlayerEditor';
import PlayerNames, { rememberNames } from './PlayerNames';
import { useWakeLock } from './ScoreSheet';
import { useStored } from './useStored';

const GAME_ID = 'clue';
const SYMBOL: Record<Mark, string> = { yes: 'O', no: '×', maybe: '?', '': '' };
const MARK_NAME: Record<Mark, string> = { yes: '있음', no: '없음', maybe: '모름 표시', '': '빈칸' };
const PICK_LABEL = ['용의자', '도구', '방'];
/** 아무도 카드를 보여 주지 못함 */
const NOBODY = 'none';

interface Props {
  gameName: string;
}

const defaultName = (i: number) => (i === 0 ? '나' : `${i + 1}번`);
const cardsOf = (g: (typeof GROUPS)[number]) => Array.from({ length: g.count }, (_, i) => g.start + i);

export default function ClueSheet({ gameName }: Props) {
  const { value: notes, saveFailed, persist, clear } = useStored<ClueNotes>(
    GAME_ID,
    {
      load: (kv) => loadNotes(kv, GAME_ID, isClueNotes),
      save: (kv, next) => saveNotes(kv, GAME_ID, next),
      clear: (kv) => clearNotes(kv, GAME_ID),
    },
    () => setEditingPlayers(false),
  );
  const [picking, setPicking] = useState(false);
  const [editingPlayers, setEditingPlayers] = useState(false);
  const [edition, setEdition] = useState<Edition>('new');
  const [names, setNames] = useState<string[]>(() => Array(4).fill(''));
  const [cardNames, setCardNames] = useState<string[]>(() => Array(CLUE_EDITIONS.new.names.length).fill(''));
  // 적는 중인 추리. 값은 select의 value(빈 문자열 = 아직 고르지 않음)
  const [asker, setAsker] = useState(0);
  const [cards, setCards] = useState(['', '', '']);
  const [shower, setShower] = useState('');
  const [seen, setSeen] = useState('');

  useWakeLock(notes !== null);

  const d = useMemo(() => (notes ? deduce(notes) : null), [notes]);

  const clearDraft = () => {
    setCards(['', '', '']);
    setShower('');
    setSeen('');
  };

  const reset = () => {
    if (!confirm('추리 노트를 모두 지울까요?')) return;
    clear();
    setPicking(false);
    setAsker(0);
    clearDraft();
  };

  const padHead = (date?: string) => (
    <header class="pad-head">
      <span class="pad-title" data-kind="note">
        {gameName}
      </span>
      <span class="pad-date">{date ? new Date(date).toLocaleDateString('ko-KR') : '날짜 ____'}</span>
    </header>
  );

  if (!notes || !d) {
    return (
      <section class="sheet pad">
        {padHead()}
        <h2 class="pad-sub">가지고 있는 클루</h2>
        <div class="cl-editions">
          {(Object.keys(CLUE_EDITIONS) as Edition[]).map((e) => (
            <button key={e} aria-pressed={edition === e} onClick={() => setEdition(e)}>
              {CLUE_EDITIONS[e].label}
              <small>{CLUE_EDITIONS[e].hint}</small>
            </button>
          ))}
        </div>
        <h2 class="pad-sub">플레이어</h2>
        <p class="muted">나부터 내 왼쪽으로 앉은 순서대로 적습니다. 순서가 맞아야 자동 표시가 정확합니다.</p>
        <PlayerNames names={names} onNames={setNames} min={MIN_PLAYERS} max={MAX_PLAYERS} placeholder={defaultName} />
        <details class="cl-rename">
          <summary>카드 이름 고치기</summary>
          <p class="muted">영화·캐릭터판처럼 카드 이름이 다르면 여기에 적으세요. 비워 두면 원래 이름을 씁니다.</p>
          {GROUPS.map((g) => (
            <fieldset key={g.id}>
              <legend>{g.label}</legend>
              {cardsOf(g).map((c) => {
                const base = CLUE_EDITIONS[edition].names[c];
                return (
                  <input
                    key={c}
                    type="text"
                    value={cardNames[c]}
                    maxLength={10}
                    placeholder={base}
                    aria-label={`${base} 카드 이름`}
                    onInput={(e) => {
                      const v = e.currentTarget.value;
                      setCardNames((prev) => prev.map((old, j) => (j === c ? v : old)));
                    }}
                  />
                );
              })}
            </fieldset>
          ))}
        </details>
        <div class="actions">
          <button disabled={names.length <= MIN_PLAYERS} onClick={() => setNames(names.slice(0, -1))}>
            − 인원
          </button>
          <button disabled={names.length >= MAX_PLAYERS} onClick={() => setNames([...names, ''])}>
            + 인원
          </button>
          <button
            class="primary"
            onClick={() => {
              rememberNames(names);
              const players = names.map((n, i) => n.trim() || defaultName(i));
              persist(createClueNotes(players, edition, cardNames, new Date().toISOString()));
              setPicking(true);
            }}
          >
            시작
          </button>
        </div>
      </section>
    );
  }

  const saveWarning = saveFailed && (
    <p class="warn" role="alert">
      이 브라우저에서는 자동 저장이 되지 않습니다. 페이지를 닫으면 노트가 사라집니다.
    </p>
  );
  const hand = notes.marks.filter((row) => row[0] === 'yes').length;

  if (editingPlayers) {
    return (
      <section class="sheet pad">
        {padHead(notes.startedAt)}
        <PlayerEditor
          players={notes.players}
          min={notes.players.length}
          max={notes.players.length}
          onSave={(edits) => {
            persist({ ...notes, players: editNames(notes.players, edits) });
            setEditingPlayers(false);
          }}
          onCancel={() => setEditingPlayers(false)}
        />
      </section>
    );
  }

  if (picking) {
    return (
      <section class="sheet pad">
        {padHead(notes.startedAt)}
        {saveWarning}
        <h2 class="pad-sub">내가 받은 카드 고르기 ({hand}장)</h2>
        {GROUPS.map((g) => (
          <div key={g.id} class="cl-chips" role="group" aria-label={g.label}>
            {cardsOf(g).map((c) => (
              <button key={c} aria-pressed={notes.marks[c][0] === 'yes'} onClick={() => persist(toggleHand(notes, c))}>
                {notes.names[c]}
              </button>
            ))}
          </div>
        ))}
        <button class="primary block" onClick={() => setPicking(false)}>
          노트 열기
        </button>
      </section>
    );
  }

  const seats = notes.players.length;
  const tableCards = tableCardCount(notes.edition, seats);
  const tableName = seats === 2 ? '바닥' : '공개';
  const columnNames = tableCards > 0 ? [...notes.players, tableName] : notes.players;
  // 나와 바닥 칸은 있다/없다만 고른다. 다른 사람 칸은 보이는 표시에서 다음 표시로 넘어간다
  const tap = (card: number, col: number) => {
    if (col === 0) return persist(toggleHand(notes, card));
    if (col === seats) return persist(setMark(notes, card, col, notes.marks[card][col] === 'yes' ? '' : 'yes'));
    const mark = d.cells[card][col];
    persist(setMark(notes, card, col, nextMark(mark, notes.marks[card][col] === '')));
  };

  const showerSeat = shower === '' || shower === NOBODY ? null : Number(shower);
  const needSeen = asker === 0 && showerSeat !== null;
  const ready = cards.every((c) => c !== '') && shower !== '' && (!needSeen || seen !== '');
  const record = () => {
    persist(
      addSuggestion(notes, {
        asker,
        cards: cards.map(Number) as [number, number, number],
        shower: showerSeat,
        seen: needSeen ? Number(seen) : null,
      }),
    );
    clearDraft();
    setAsker((asker + 1) % seats);
  };

  return (
    <section class="sheet pad cl-sheet">
      {padHead(notes.startedAt)}
      {saveWarning}
      <dl class="cl-envelope" aria-label="사건 봉투 속 카드 추리" aria-live="polite">
        {GROUPS.map((g, i) => (
          <div key={g.id} data-slot={g.label} class={d.answers[i] !== null ? 'solved' : ''}>
            <dt>{g.label}</dt>
            <dd>{d.answers[i] !== null ? notes.names[d.answers[i] as number] : `후보 ${d.candidates[i]}`}</dd>
          </div>
        ))}
      </dl>

      <details class="cl-ask" open>
        <summary>추리 한 번에 적기</summary>
        <div class="cl-ask-form">
          <label>
            <span>물어본 사람</span>
            <select
              value={String(asker)}
              onChange={(e) => {
                const v = Number(e.currentTarget.value);
                setAsker(v);
                if (shower === String(v)) setShower('');
                setSeen('');
              }}
            >
              {notes.players.map((p, i) => (
                <option key={i} value={String(i)}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          {GROUPS.map((g, i) => (
            <label key={g.id}>
              <span>{PICK_LABEL[i]}</span>
              <select
                value={cards[i]}
                onChange={(e) => {
                  const v = e.currentTarget.value;
                  setCards(cards.map((old, j) => (j === i ? v : old)));
                  setSeen('');
                }}
              >
                <option value="">고르기</option>
                {cardsOf(g).map((c) => (
                  <option key={c} value={String(c)}>
                    {notes.names[c]}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            <span>카드를 보여 준 사람</span>
            <select
              value={shower}
              onChange={(e) => {
                setShower(e.currentTarget.value);
                setSeen('');
              }}
            >
              <option value="">고르기</option>
              {notes.players.map((p, i) =>
                i === asker ? null : (
                  <option key={i} value={String(i)}>
                    {p}
                  </option>
                ),
              )}
              <option value={NOBODY}>아무도 없음</option>
            </select>
          </label>
          {needSeen && (
            <label>
              <span>내가 본 카드</span>
              <select value={seen} onChange={(e) => setSeen(e.currentTarget.value)}>
                <option value="">고르기</option>
                {cards
                  .filter((c) => c !== '')
                  .map((c) => (
                    <option key={c} value={c}>
                      {notes.names[Number(c)]}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button class="primary" disabled={!ready} onClick={record}>
            추리 기록
          </button>
        </div>
      </details>

      <table class="cl-grid">
        <thead>
          <tr>
            <th scope="col">카드</th>
            {columnNames.map((p, i) => (
              <th key={i} scope="col" title={p}>
                {p}
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map((g) => (
          <tbody key={g.id}>
            <tr class="cl-group">
              <th colSpan={columnNames.length + 1} scope="rowgroup">
                {g.label}
              </th>
            </tr>
            {cardsOf(g).map((c) => (
              <tr key={c} class={`cl-${d.status[c]}`}>
                <th scope="row">
                  <span>{notes.names[c]}</span>
                </th>
                {columnNames.map((p, col) => {
                  const mark = d.cells[c][col];
                  const auto = mark !== '' && notes.marks[c][col] === '';
                  return (
                    <td key={col}>
                      <button
                        data-mark={mark}
                        data-auto={auto ? 'true' : undefined}
                        aria-label={`${notes.names[c]} ${p} ${MARK_NAME[mark]}`}
                        onClick={() => tap(c, col)}
                      >
                        {SYMBOL[mark]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      <p class="muted cl-help">
        칸을 누르면 ×(없음) → O(있음) → ?(셋 중 하나) 순서로 바뀝니다. 흐린 표시는 적은 내용으로 자동으로 채운 것입니다.
        {tableCards > 0 &&
          (seats === 2
            ? ' 방이나 판 옆에 둔 4장은 볼 때마다 바닥 칸을 눌러 적으세요.'
            : ` 모두에게 공개된 ${tableCards}장은 공개 칸을 눌러 적으세요.`)}
      </p>

      {notes.suggestions.length > 0 && (
        <>
          <h3 class="pad-sub">적은 추리</h3>
          <ol class="cl-log">
            {notes.suggestions.map((s, i) => (
              <li key={i}>
                <span>
                  <strong>{notes.players[s.asker]}</strong> {s.cards.map((c) => notes.names[c]).join(', ')}
                  <small>
                    {s.shower === null
                      ? '아무도 못 보여 줌'
                      : `${notes.players[s.shower]}에게 있음${s.seen === null ? '' : ` (${notes.names[s.seen]})`}`}
                  </small>
                </span>
                <button aria-label={`${i + 1}번째 추리 지우기`} onClick={() => persist(removeSuggestion(notes, i))}>
                  지우기
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      <div class="actions">
        <button onClick={() => setPicking(true)}>내 카드 고치기</button>
        <button onClick={() => setEditingPlayers(true)}>이름 고치기</button>
        <button class="ghost" onClick={reset}>
          초기화
        </button>
      </div>
    </section>
  );
}
