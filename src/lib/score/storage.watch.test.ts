// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { watchStored } from './storage';

const other = (key: string | null, newValue: string | null) =>
  window.dispatchEvent(new StorageEvent('storage', { key, newValue }));

it('다른 탭이 같은 게임을 고치거나 지우면 알리고, 다른 게임은 무시한다', () => {
  const changed = vi.fn();
  const cleared = vi.fn();
  const stop = watchStored('uno', changed, cleared);

  other('fastboard:v1:session:rummikub', '{}');
  expect(changed).not.toHaveBeenCalled();
  other('fastboard:v1:session:uno', '{}');
  other('fastboard:v1:notes:uno', '{}');
  expect(changed).toHaveBeenCalledTimes(2);
  other('fastboard:v1:session:uno', null);
  other(null, null); // 저장소 전체 비우기
  expect(cleared).toHaveBeenCalledTimes(2);

  // 뒤에 있던 탭이 다시 보일 때도 최신 기록을 확인한다
  document.dispatchEvent(new Event('visibilitychange'));
  expect(changed).toHaveBeenCalledTimes(3);

  stop();
  other('fastboard:v1:session:uno', '{}');
  expect(changed).toHaveBeenCalledTimes(3);
});
