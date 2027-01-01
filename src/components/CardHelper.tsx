// 라운드 점수 계산(로스트 시티, 플립7, 루미큐브). 사람마다 낸 카드나 남은 타일을 누르면 점수를 보여 주고, 넣기를 눌러야 점수표에 들어간다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { blockedCards, removeCard, toggleCard, type Card, type CardPad } from '../lib/score/cards';

interface Props {
  title: string;
  pad: CardPad;
  players: string[];
  /** 지금 점수표에 적힌 이 라운드 점수 */
  scores: (number | null)[];
  onSave: (scores: (number | null)[]) => void;
  onCancel: () => void;
}

export default function CardHelper({ title, pad, players, scores, onSave, onCancel }: Props) {
  const [hands, setHands] = useState<string[][]>(() => players.map(() => []));
  const [player, setPlayer] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.scrollIntoView({ block: 'nearest' }), [player]);

  const held = hands[player];
  const blocked = blockedCards(pad, hands, player);
  // 카드를 하나도 누르지 않은 사람은 점수표의 점수를 그대로 둔다
  const sums = hands.map(pad.score);
  const next = pad.round ? pad.round(sums) : hands.map((h, p) => (h.length === 0 ? scores[p] : sums[p]));
  const undecided = pad.round !== undefined && next.includes(null);
  const winner = next.findIndex((s) => (s ?? 0) > 0);
  const setHeld = (change: (h: string[]) => string[]) => setHands(hands.map((h, p) => (p === player ? change(h) : h)));

  const key = (card: Card) => (
    <button
      key={card.id}
      aria-label={card.name}
      aria-pressed={card.copies ? undefined : held.includes(card.id)}
      disabled={blocked.has(card.id)}
      onClick={() => setHeld((h) => toggleCard(pad, h, card.id))}
    >
      {card.label}
    </button>
  );

  return (
    <>
      <h2 class="pad-sub" ref={heading}>
        {title}
      </h2>
      <p class="muted">{pad.guide}</p>
      <div class="card-players">
        {players.map((name, p) => (
          <button key={p} aria-pressed={p === player} onClick={() => setPlayer(p)}>
            <span>{name}</span> <b>{pad.round ? `합 ${sums[p]}` : next[p] === null ? '–' : `${next[p]}점`}</b>
          </button>
        ))}
      </div>
      {pad.groups.map((g) => (
        <fieldset key={g.label} class={`card-group c-${g.color ?? 'black'}`}>
          <legend>
            {g.label} {g.hint && <small>{g.hint}</small>}
            {g.score && <b>{g.score(held)}점</b>}
          </legend>
          <div class={g.cards[0].copies ? 'card-keys tiles' : 'card-keys'}>{g.cards.map(key)}</div>
        </fieldset>
      ))}
      {pad.round && (
        <>
          <ul class="held" aria-label={`${players[player]}에게 남은 타일`}>
            {held.map((id, i) => {
              const { label } = pad.groups.flatMap((g) => g.cards).find((c) => c.id === id)!;
              return (
                <li key={i}>
                  <button aria-label={`${label} 빼기`} onClick={() => setHeld((h) => removeCard(h, i))}>
                    {label} <span aria-hidden="true">×</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p class={undecided ? 'muted' : 'round-winner'} role="status">
            {!undecided
              ? `승자 ${players[winner]} +${next[winner]}점`
              : hands.every((h) => h.length > 0)
                ? '남은 합이 가장 작은 사람이 여럿입니다. 룰북에 없는 경우라 점수는 점수표에 직접 적어 주세요.'
                : '타일을 다 낸 한 사람만 비워 두고 나머지를 모두 누르면 점수가 나옵니다.'}
          </p>
        </>
      )}
      {pad.zero && <div class="card-zero c-red">{key(pad.zero)}</div>}
      <div class="actions">
        {player < players.length - 1 && <button onClick={() => setPlayer(player + 1)}>다음 사람</button>}
        <button class="primary" disabled={undecided} onClick={() => onSave(next)}>
          점수표에 넣기
        </button>
        <button onClick={onCancel}>취소</button>
      </div>
    </>
  );
}
