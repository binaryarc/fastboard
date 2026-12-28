// 점수표·기록지가 함께 쓰는 저장 훅. 실제 저장·복원은 lib/score/storage에만 위임한다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { browserKV, watchStored, type KV } from '../lib/score/storage';

interface Slot<T> {
  load: (kv: KV) => T | null;
  save: (kv: KV, value: T) => boolean;
  clear: (kv: KV) => void;
}

/** 진행 중인 기록을 복원하고, 바뀔 때마다 저장하고, 다른 탭에서 바뀐 내용을 받아 온다 */
export function useStored<T>(gameId: string, slot: Slot<T>, onReplaced?: () => void) {
  const [value, setValue] = useState<T | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // 같은 렌더 안에서 입력이 연달아 와도 앞 입력을 덮어쓰지 않도록 최신 값을 따로 든다
  const latest = useRef<T | null>(null);
  // 저장에 실패한 판은 화면 쪽이 최신이므로 저장소 내용으로 바꾸지 않는다
  const unsaved = useRef(false);

  const show = (next: T | null) => {
    latest.current = next;
    setValue(next);
  };
  const markSaved = (ok: boolean) => {
    unsaved.current = !ok;
    setSaveFailed(!ok);
  };

  // 하이드레이션 후 진행 중이던 기록 복원
  useEffect(() => {
    const kv = browserKV();
    if (!kv) return;
    const take = () => {
      if (unsaved.current) return;
      const stored = slot.load(kv);
      if (!stored || JSON.stringify(stored) === JSON.stringify(latest.current)) return;
      show(stored);
      onReplaced?.();
    };
    take();
    return watchStored(gameId, take, () => {
      if (!unsaved.current) show(null);
    });
  }, [gameId]);

  /** 화면 상태와 저장소를 함께 갱신한다. 실패하면 saveFailed로 알린다 */
  const persist = (next: T) => {
    show(next);
    const kv = browserKV();
    markSaved(kv !== null && slot.save(kv, next));
  };

  const clear = () => {
    const kv = browserKV();
    if (kv) slot.clear(kv);
    markSaved(true);
    show(null);
  };

  return { value, latest, saveFailed, persist, clear };
}
