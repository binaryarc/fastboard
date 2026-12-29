// 시작 화면의 이름 칸들. 모든 점수표·기록지가 함께 쓴다. 앞서 쓴 이름을 한 번에 불러올 수 있다.
import { useEffect, useState, type Dispatch, type StateUpdater } from 'preact/hooks';
import { browserKV, loadNames, saveNames } from '../lib/score/storage';

/** 다음 게임에서 불러올 수 있게 이름을 남긴다 */
export function rememberNames(names: string[]) {
  const kv = browserKV();
  if (kv) saveNames(kv, names);
}

interface Props {
  names: string[];
  onNames: Dispatch<StateUpdater<string[]>>;
  min: number;
  max: number;
  maxLength?: number;
  placeholder?: (i: number) => string;
  /** 자리 색(티츄 팀). 있으면 data-side로 붙인다 */
  side?: (i: number) => number;
}

export default function PlayerNames({ names, onNames, min, max, maxLength = 12, placeholder, side }: Props) {
  const [saved, setSaved] = useState<string[] | null>(null);
  useEffect(() => {
    const kv = browserKV();
    if (kv) setSaved(loadNames(kv));
  }, []);
  const recall = saved?.slice(0, max).map((n) => n.slice(0, maxLength)) ?? [];

  return (
    <>
      <ol class={side ? 'players tc-names' : 'players'}>
        {names.map((n, i) => (
          <li key={i} data-side={side?.(i)}>
            <input
              type="text"
              value={n}
              maxLength={maxLength}
              placeholder={placeholder?.(i) ?? `플레이어 ${i + 1}`}
              aria-label={`플레이어 ${i + 1} 이름`}
              onInput={(e) => {
                const v = e.currentTarget.value;
                onNames((prev) => prev.map((old, j) => (j === i ? v : old)));
              }}
            />
          </li>
        ))}
      </ol>
      {recall.some(Boolean) && names.every((n) => n === '') && (
        <button class="recall" onClick={() => onNames([...recall, ...Array<string>(Math.max(0, min - recall.length)).fill('')])}>
          지난번 이름 쓰기 · {recall.filter(Boolean).join(', ')}
        </button>
      )}
    </>
  );
}
