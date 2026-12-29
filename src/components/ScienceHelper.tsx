// 세븐 원더스 과학 점수 계산. 기호 개수를 적으면 점수를 보여 주고, 넣기를 눌러야 점수표에 들어간다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { parseScore, scienceScore } from '../lib/score/engine';
import NumberInput from './NumberInput';

/** 마지막 칸은 세 기호 중 하나로 골라 쓰는 것(조합 카드, 불가사의 단계) */
const COLUMNS = ['톱니바퀴', '컴퍼스', '석판', '고르기'];

/** 한 사람이 같은 기호를 10개 이상 모을 수는 없다. 잘못 친 "33" 같은 값을 막는다 */
const parseCount = (text: string) => {
  const n = parseScore(text);
  return n === null || (n !== 'invalid' && n >= 0 && n <= 9) ? n : 'invalid';
};

interface Props {
  players: string[];
  /** 지금 점수표에 적힌 과학 점수 */
  scores: (number | null)[];
  onSave: (scores: (number | null)[]) => void;
  onCancel: () => void;
}

export default function ScienceHelper({ players, scores, onSave, onCancel }: Props) {
  const [counts, setCounts] = useState<(number | null)[][]>(() => players.map(() => COLUMNS.map(() => null)));
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.scrollIntoView({ block: 'nearest' }), []);

  // 한 칸도 적지 않은 사람은 점수표의 점수를 그대로 둔다
  const next = counts.map((row, p) => {
    if (row.every((n) => n === null)) return scores[p];
    const [gear, compass, tablet, wild] = row.map((n) => n ?? 0);
    return scienceScore([gear, compass, tablet], wild);
  });

  return (
    <>
      <h2 class="pad-sub" ref={title}>
        과학 점수 계산
      </h2>
      <p class="muted">
        기호 개수를 적으세요. 세 기호 중 하나를 골라 쓰는 조합 카드나 불가사의 단계는 '고르기'에 적으면 점수가 가장 높은
        쪽으로 계산합니다.
      </p>
      <div class="table-wrap science">
        <table>
          <thead>
            <tr>
              <th scope="col">이름</th>
              {COLUMNS.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
              <th scope="col">점수</th>
            </tr>
          </thead>
          <tbody>
            {players.map((name, p) => (
              <tr key={p}>
                <th scope="row">{name}</th>
                {COLUMNS.map((c, i) => (
                  <td key={c}>
                    <NumberInput
                      inputMode="numeric"
                      min={0}
                      max={9}
                      value={counts[p][i]}
                      parse={parseCount}
                      aria-label={`${name} ${c}`}
                      onValue={(v) =>
                        setCounts((prev) => prev.map((row, q) => (q === p ? row.map((n, j) => (j === i ? v : n)) : row)))
                      }
                    />
                  </td>
                ))}
                <td>{next[p]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="actions">
        <button class="primary" onClick={() => onSave(next)}>
          점수표에 넣기
        </button>
        <button onClick={onCancel}>취소</button>
      </div>
    </>
  );
}
