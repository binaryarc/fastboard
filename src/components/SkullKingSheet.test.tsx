// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkullKingSheet from './SkullKingSheet';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const start = (names: string[]) => {
  // 기본 4칸에서 필요한 인원으로 맞춘다
  while (document.querySelectorAll('ol.players input').length > names.length) {
    fireEvent.click(screen.getByText('− 인원'));
  }
  names.forEach((n, i) =>
    fireEvent.input(screen.getByLabelText(`플레이어 ${i + 1} 이름`), { target: { value: n } }),
  );
  fireEvent.click(screen.getByText('시작'));
};

const roundScoreOf = (name: string) =>
  document.querySelector(`[data-player="${name}"] .sk-round`)?.textContent;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SkullKingSheet', () => {
  it('예측·획득·보너스를 적으면 라운드 점수와 누계가 바로 계산된다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['선장', '항해사']);
    expect(document.querySelector('.pad-title')?.textContent).toContain('스컬킹');
    expect(screen.getByText(/1라운드/)).toBeTruthy();

    type('선장 예측', '1');
    type('선장 획득', '1');
    expect(roundScoreOf('선장')).toBe('+20');

    type('항해사 예측', '0');
    type('항해사 획득', '1');
    expect(roundScoreOf('항해사')).toBe('-10');

    fireEvent.click(screen.getByText('다음 라운드'));
    expect(screen.getByText(/2라운드/)).toBeTruthy();
    type('선장 예측', '2');
    type('선장 획득', '2');
    type('선장 보너스', '30');
    expect(roundScoreOf('선장')).toBe('+70');
    expect(document.querySelector('[data-player="선장"] .sk-total')?.textContent).toBe('90');
  });

  it('예측은 받은 카드 수보다 크게 적을 수 없다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '5');
    expect((screen.getByLabelText('A 예측') as HTMLInputElement).value).toBe('1');
  });

  it('새로고침해도 진행 중인 점수표를 이어서 쓴다', () => {
    const { unmount } = render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '1');
    unmount();
    render(<SkullKingSheet gameName="스컬킹" />);
    expect((screen.getByLabelText('A 예측') as HTMLInputElement).value).toBe('1');
  });

  it('10라운드에서 게임을 끝내면 순위가 나온다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '1');
    type('A 획득', '1');
    for (let r = 1; r < 10; r++) fireEvent.click(screen.getByText('다음 라운드'));
    fireEvent.click(screen.getByText('게임 종료'));
    const result = document.querySelector('ol.result')!;
    expect(result.querySelector('li.winner')?.textContent).toContain('A');
    expect(result.textContent).toContain('20점');

    // 새 게임을 눌러도 결과는 최근 기록에 남는다
    fireEvent.click(screen.getByText('새 게임'));
    expect(document.querySelector('.history li summary')?.textContent).toContain('1위 A 20 · 2위 B 0');
    expect(document.querySelector('.history tbody tr')?.textContent).toBe('1라운드20');
  });

  it('라운드를 옮기면 라운드 제목이 보이게 한다', () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    expect(scroll).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('다음 라운드'));
    expect((scroll.mock.contexts[0] as Element).className).toBe('sk-round-head');
    // 라운드별 점수표의 번호로 옮길 때도 같다
    fireEvent.click(screen.getByRole('button', { name: '1라운드로 이동' }));
    expect(scroll).toHaveBeenCalledTimes(2);
    scroll.mockRestore();
  });

  it('모두 같은 라운드까지 적어야 합계에 순위가 나온다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    const foot = () => document.querySelector('.sk-table tfoot')!;
    expect(foot().textContent).not.toContain('위');
    type('A 예측', '0');
    type('A 획득', '0');
    expect(foot().querySelector('.winner')).toBeNull();
    type('B 예측', '1');
    type('B 획득', '1');
    expect(foot().querySelector('.winner')?.textContent).toContain('201위');
  });

  it('최근 기록에 저장하지 못하면 지우기 전에 묻는다', () => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => m.get(k) ?? null,
      removeItem: (k: string) => void m.delete(k),
      setItem: (k: string, v: string) => {
        if (k.endsWith(':history')) throw new Error('quota');
        m.set(k, v);
      },
    });
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    for (let r = 1; r < 10; r++) fireEvent.click(screen.getByText('다음 라운드'));
    fireEvent.click(screen.getByText('게임 종료'));
    vi.stubGlobal('confirm', vi.fn(() => false));
    fireEvent.click(screen.getByText('새 게임'));
    expect(m.has('fastboard:v1:notes:skull-king')).toBe(true);
  });

  it('칸을 떠나지 않아도 저장하고, 다른 탭에서 적은 값을 받아 온다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    const key = 'fastboard:v1:notes:skull-king';
    fireEvent.input(screen.getByLabelText('A 예측'), { target: { value: '1' } });
    const saved = JSON.parse(localStorage.getItem(key)!);
    expect(saved.entries[0][0].bid).toBe(1);

    saved.entries[0][1].bid = 0;
    localStorage.setItem(key, JSON.stringify(saved));
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'x' })));
    expect((screen.getByLabelText('B 예측') as HTMLInputElement).value).toBe('0');
  });

  it('결과 화면에서 새로고침해도 결과가 남는다', () => {
    const first = render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    for (let r = 1; r < 10; r++) fireEvent.click(screen.getByText('다음 라운드'));
    fireEvent.click(screen.getByText('게임 종료'));
    first.unmount();
    render(<SkullKingSheet gameName="스컬킹" />);
    expect(screen.getByText('최종 결과')).toBeTruthy();
    fireEvent.click(screen.getByText('점수표 다시 보기'));
    expect(screen.queryByText('최종 결과')).toBeNull();
    expect(screen.getByLabelText('A 예측')).toBeTruthy();
  });

  it('이름을 고치는 동안 다른 탭에서 판이 바뀌면 고치기 화면을 닫는다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B', 'C']);
    fireEvent.click(screen.getByText('이름·인원'));
    const key = 'fastboard:v1:notes:skull-king';
    const other = JSON.parse(localStorage.getItem(key)!);
    other.players.pop();
    other.entries.forEach((row: unknown[]) => row.pop());
    const newValue = JSON.stringify(other);
    localStorage.setItem(key, newValue);
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue })));
    expect(screen.queryByText('저장')).toBeNull();
    expect(screen.queryByLabelText('C 예측')).toBeNull();
  });

  it('진행 중에 이름을 고치고 사람을 더한다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('B 예측', '1');
    fireEvent.click(screen.getByText('이름·인원'));
    expect(screen.getByLabelText('A 빼기').hasAttribute('disabled')).toBe(true);
    fireEvent.input(screen.getByLabelText('B 이름'), { target: { value: '비' } });
    fireEvent.click(screen.getByText('+ 인원'));
    fireEvent.click(screen.getByText('저장'));
    expect((screen.getByLabelText('비 예측') as HTMLInputElement).value).toBe('1');
    expect(screen.getByLabelText('플레이어 3 예측')).toBeTruthy();
  });
});
