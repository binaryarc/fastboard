// 진행 중에 이름을 고치고 사람을 더하거나 빼는 화면. 저장을 눌러야 한꺼번에 반영된다.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlayerEdit } from '../lib/score/engine';

interface Props {
  players: string[];
  /** min과 max가 같으면 이름만 고친다 */
  min: number;
  max: number;
  maxLength?: number;
  hasScore?: (player: number) => boolean;
  onSave: (edits: PlayerEdit[]) => void;
  onCancel: () => void;
}

export default function PlayerEditor({ players, min, max, maxLength = 12, hasScore, onSave, onCancel }: Props) {
  const [edits, setEdits] = useState<PlayerEdit[]>(() => players.map((name, from) => ({ from, name })));
  // 표 아래쪽 버튼으로 열기 때문에, 그대로 두면 첫 이름이 화면 위로 가려진다
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.scrollIntoView({ block: 'nearest' }), []);
  const nameOf = (e: PlayerEdit) => (e.from === null ? '새 사람' : players[e.from]);

  const drop = (i: number) => {
    const { from } = edits[i];
    if (from !== null && hasScore?.(from) && !confirm(`${players[from]}에게 적은 점수도 함께 지워집니다. 뺄까요?`)) return;
    setEdits(edits.filter((_, j) => j !== i));
  };

  return (
    <>
      <h2 class="pad-sub" ref={title}>{min === max ? '이름 고치기' : '이름·인원 고치기'}</h2>
      <ol class="players">
        {edits.map((e, i) => (
          <li key={e.from ?? `new${i}`}>
            <div class="player-edit">
              <input
                type="text"
                value={e.name}
                maxLength={maxLength}
                placeholder={nameOf(e)}
                aria-label={`${nameOf(e)} 이름`}
                onInput={(ev) => {
                  const name = ev.currentTarget.value;
                  setEdits((prev) => prev.map((old, j) => (j === i ? { ...old, name } : old)));
                }}
              />
              {min !== max && (
                <button aria-label={`${nameOf(e)} 빼기`} disabled={edits.length <= min} onClick={() => drop(i)}>
                  빼기
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div class="actions">
        {min !== max && (
          <button disabled={edits.length >= max} onClick={() => setEdits([...edits, { from: null, name: '' }])}>
            + 인원
          </button>
        )}
        <button class="primary" onClick={() => onSave(edits)}>
          저장
        </button>
        <button onClick={onCancel}>취소</button>
      </div>
    </>
  );
}
