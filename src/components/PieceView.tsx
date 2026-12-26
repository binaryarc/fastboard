// 게임 말(카드·타일·주사위·토큰) 한 개. 예시 진행 팝업과 가이드 본문이 함께 쓴다.
import type { Piece } from '../lib/demo';

/** 주사위 눈 위치(한 변 30 기준). 글꼴마다 모양이 다른 ⚀~⚅ 글자 대신 직접 그린다 */
const L = 8;
const M = 15;
const R = 22;
const PIPS: Record<string, [number, number][]> = {
  1: [[M, M]],
  2: [[L, L], [R, R]],
  3: [[L, L], [M, M], [R, R]],
  4: [[L, L], [R, L], [L, R], [R, R]],
  5: [[L, L], [R, L], [M, M], [L, R], [R, R]],
  6: [[L, L], [R, L], [L, M], [R, M], [L, R], [R, R]],
};

export default function PieceView({ p }: { p: Piece }) {
  const pips = p.kind === 'die' && p.label ? PIPS[p.label] : undefined;
  // 주사위 눈이 아닌 글자(예: 씨앗)나 긴 타일 글자는 작은 글씨로 폭을 늘려 그린다
  const txt = !pips && !!p.label && (p.kind === 'die' || (p.kind === 'tile' && p.label.length > 2));
  const cls = ['piece', p.kind, p.color ? `c-${p.color}` : '', p.back ? 'back' : '', p.hl ? 'hl' : '', txt ? 'txt' : '']
    .filter(Boolean)
    .join(' ');
  if (pips && !p.back) {
    return (
      <span class={cls} role="img" aria-label={`주사위 ${p.label}`}>
        <svg viewBox="0 0 30 30" width="100%" height="100%" aria-hidden="true">
          {pips.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="currentColor" />)}
        </svg>
      </span>
    );
  }
  return (
    <span class={cls} title={p.label}>
      {p.back ? '' : (p.label ?? '')}
    </span>
  );
}
