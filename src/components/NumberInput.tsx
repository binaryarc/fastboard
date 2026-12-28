// 숫자 칸. 치는 동안에도 값을 넘겨(칸을 떠나기 전에 닫혀도 남는다), 잘못 적으면 적기 전 값으로 되돌린다.
import { useRef } from 'preact/hooks';
import type { InputHTMLAttributes } from 'preact';

type Passed = 'inputMode' | 'min' | 'max' | 'step' | 'maxLength' | 'placeholder' | 'class' | 'aria-label';

interface Props<T extends number> extends Pick<InputHTMLAttributes<HTMLInputElement>, Passed> {
  type?: 'number' | 'text';
  value: T | null;
  parse: (text: string) => T | null | 'invalid';
  onValue: (value: T | null) => void;
  /** 칸을 떠날 때 한 번. 잘못 적어 되돌렸으면 true */
  onDone?: (reverted: boolean) => void;
}

export default function NumberInput<T extends number>({
  type = 'number',
  value,
  parse,
  onValue,
  onDone,
  ...rest
}: Props<T>) {
  /** 고치기 시작할 때의 값. undefined면 고치는 중이 아니다 */
  const before = useRef<T | null | undefined>(undefined);

  // "30-"처럼 숫자가 아닌 글자는 브라우저가 빈 문자열로 넘긴다. 빈칸과 구별하려면 badInput을 봐야 한다
  const read = (el: HTMLInputElement) => (el.validity?.badInput ? 'invalid' : parse(el.value));

  const finish = (el: HTMLInputElement) => {
    const start = before.current === undefined ? value : before.current;
    before.current = undefined;
    const typed = read(el);
    const reverted = typed === 'invalid';
    const next = reverted ? start : typed;
    if (reverted) el.value = String(start ?? '');
    if (next !== value) onValue(next);
    onDone?.(reverted);
  };

  return (
    <input
      {...rest}
      {/* Preact의 input 타입은 type 값마다 나뉘어 있어 하나로 좁혀서 넘긴다 */ ...(type === 'text' ? { type } : { type })}
      value={String(value ?? '')}
      onInput={(e) => {
        if (before.current === undefined) before.current = value;
        const typed = read(e.currentTarget);
        if (typed !== 'invalid' && typed !== value) onValue(typed);
      }}
      onChange={(e) => finish(e.currentTarget)}
      onBlur={(e) => {
        // 값이 그대로라 change가 오지 않는 경우(빈칸에 "-"만 친 때)를 여기서 마무리한다
        if (before.current !== undefined) finish(e.currentTarget);
      }}
    />
  );
}
