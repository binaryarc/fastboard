// 라운드 점수 계산(로스트 시티, 플립7). 사람마다 낸 카드를 누르면 점수를 보여 주고, 넣기를 눌러야 점수표에 들어간다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { blockedCards, toggleCard, type Card, type CardPad } from '../lib/score/cards';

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
  const next = hands.map((h, p) => (h.length === 0 ? scores[p] : pad.score(h)));

  const key = (card: Card) => (
    <button
      key={card.id}
      aria-label={card.name}
      aria-pressed={held.includes(card.id)}
      disabled={blocked.has(card.id)}
      onClick={() => setHands(hands.map((h, p) => (p === player ? toggleCard(pad, h, card.id) : h)))}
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
            <span>{name}</span> <b>{next[p] === null ? '–' : `${next[p]}점`}</b>
          </button>
        ))}
      </div>
      {pad.groups.map((g) => (
        <fieldset key={g.label} class={`card-group c-${g.color ?? 'black'}`}>
          <legend>
            {g.label} {g.hint && <small>{g.hint}</small>}
            {g.score && <b>{g.score(held)}점</b>}
          </legend>
          <div class="card-keys">{g.cards.map(key)}</div>
        </fieldset>
      ))}
      {pad.zero && <div class="card-zero c-red">{key(pad.zero)}</div>}
      <div class="actions">
        {player < players.length - 1 && <button onClick={() => setPlayer(player + 1)}>다음 사람</button>}
        <button class="primary" onClick={() => onSave(next)}>
          점수표에 넣기
        </button>
        <button onClick={onCancel}>취소</button>
      </div>
    </>
  );
}
