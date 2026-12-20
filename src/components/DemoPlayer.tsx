// 예시 진행 보기(Preact island). 팝업(dialog) 안에 동물 플레이어 4명이 둘러앉은 테이블을 그리고,
// "다음 턴"을 누를 때마다 src/data/demos/<게임>.json의 단계를 하나씩 보여 준다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { SEATS, clampStep, seatIcon, seatTitle, type Demo, type Piece } from '../lib/demo';

interface Props {
  gameName: string;
  /** 게임별 판 그림(없으면 기본 테이블) */
  board?: string;
  demo: Demo;
}

const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function PieceView({ p }: { p: Piece }) {
  const pip = p.kind === 'die' && p.label && /^[1-6]$/.test(p.label) ? DICE[Number(p.label) - 1] : null;
  // 주사위 눈이 아닌 글자(예: 씨앗)나 긴 타일 글자는 작은 글씨로 폭을 늘려 그린다
  const txt = !pip && !!p.label && (p.kind === 'die' || (p.kind === 'tile' && p.label.length > 2));
  const cls = ['piece', p.kind, p.color ? `c-${p.color}` : '', p.back ? 'back' : '', p.hl ? 'hl' : '', txt ? 'txt' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <span class={cls} title={p.label}>
      {p.back ? '' : (pip ?? p.label ?? '')}
    </span>
  );
}

export default function DemoPlayer({ gameName, demo, board }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const step = demo.steps[i];
  const last = demo.steps.length - 1;

  // dialog 열고 닫기. showModal이 없는 환경은 open 속성으로 대신한다
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!open && d.hasAttribute('open')) {
      if (typeof d.close === 'function') d.close();
      d.removeAttribute('open');
    }
  }, [open]);

  const go = (n: number) => setI(clampStep(n, demo.steps.length));

  return (
    <>
      <button class="button block demo-open" onClick={() => { setI(0); setOpen(true); }}>
        <span aria-hidden="true">▶ </span>예시 진행 보기
      </button>
      <dialog
        ref={ref}
        class="demo"
        aria-label={`${gameName} 예시 진행`}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(i + 1);
          if (e.key === 'ArrowLeft') go(i - 1);
        }}
      >
        <header class="demo-head">
          <strong>
            {gameName} <span class="demo-sub">예시 진행</span>
          </strong>
          <span class="demo-count">
            {i + 1} / {demo.steps.length}
          </span>
          <button class="demo-close" aria-label="닫기" onClick={() => setOpen(false)}>
            ✕
          </button>
        </header>
        <div class="demo-table" style={board ? { backgroundImage: `url('${board}')` } : undefined}>
          {SEATS.filter((s) => demo.seats.includes(s)).map((s) => {
            const z = step.seats[s];
            const sc = step.score?.[s];
            return (
              <div key={s} class={`seat seat-${s}${step.turn === s ? ' turn' : ''}`}>
                <img class="avatar" src={seatIcon(s)} alt="" width="30" height="30" />
                <span class="seat-name">
                  {seatTitle(s, demo.names)}
                  {sc !== undefined && <b class="seat-score">{sc}</b>}
                </span>
                <div class="pieces">
                  {z?.pieces.map((p, k) => <PieceView key={k} p={p} />)}
                </div>
                {z?.note && (
                  <small>
                    {/* '·' 로 나눈 덩어리를 한 단위로 묶어, 좁은 자리에서도 덩어리 사이에서 먼저 줄이 바뀌게 한다 */}
                    {z.note.split(/\s*·\s*/).map((part, k) => (
                      <span class="note-part" key={k}>
                        {part}
                      </span>
                    ))}
                  </small>
                )}
              </div>
            );
          })}
          <div class="demo-center">
            {step.center.map((row, r) => (
              <div key={r} class="pieces row">
                {row.map((p, k) => <PieceView key={k} p={p} />)}
              </div>
            ))}
          </div>
        </div>
        <section class="demo-text" aria-live="polite">
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </section>
        <div class="demo-nav">
          <button disabled={i === 0} onClick={() => go(i - 1)}>
            ‹ 이전
          </button>
          {i < last ? (
            <button class="primary" onClick={() => go(i + 1)}>
              다음 턴 ›
            </button>
          ) : (
            <button class="primary" onClick={() => go(0)}>
              처음부터
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
