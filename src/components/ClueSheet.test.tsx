// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClueSheet from './ClueSheet';

const cell = (card: string, player: string) =>
  screen.getByRole('button', { name: new RegExp(`^${card} ${player} `) }) as HTMLButtonElement;
const slot = (label: string) => document.querySelector(`[data-slot="${label}"]`)?.textContent ?? '';
const pick = (label: string, value: string) => {
  const el = screen.getByLabelText(label) as HTMLSelectElement;
  const opt = [...el.options].find((o) => o.textContent === value);
  if (!opt) throw new Error(`없는 선택지: ${label} ${value}`);
  fireEvent.change(el, { target: { value: opt.value } });
};

/** 3명으로 시작하고 내 카드를 고른 뒤 노트를 연다 */
const start = (hand: string[], edition = '신판') => {
  render(<ClueSheet gameName="클루" />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(edition) }));
  fireEvent.click(screen.getByText('− 인원'));
  ['나', '여우', '곰'].forEach((n, i) =>
    fireEvent.input(screen.getByLabelText(`플레이어 ${i + 1} 이름`), { target: { value: n } }),
  );
  fireEvent.click(screen.getByText('시작'));
  for (const c of hand) fireEvent.click(screen.getByRole('button', { name: c }));
  fireEvent.click(screen.getByText('노트 열기'));
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ClueSheet', () => {
  it('내 카드를 고르면 그 줄이 지워지고 후보 수가 줄어든다', () => {
    start(['그린', '촛대']);
    expect(cell('그린', '나').dataset.mark).toBe('yes');
    expect(cell('그린', '여우').dataset.mark).toBe('no');
    expect(cell('그린', '여우').dataset.auto).toBe('true');
    expect(cell('플럼', '나').dataset.mark).toBe('no');
    expect(slot('누가')).toContain('후보 5');
    expect(slot('어디에서')).toContain('후보 9');
  });

  it('판본을 고르면 방 이름이 바뀐다', () => {
    start(['차고'], '구판');
    expect(cell('차고', '나').dataset.mark).toBe('yes');
    expect(screen.queryByText('연회장')).toBeNull();
  });

  it('칸을 누르면 X → O → ? → 빈칸으로 바뀐다', () => {
    start(['그린']);
    const marks = [0, 1, 2, 3].map(() => {
      fireEvent.click(cell('플럼', '곰'));
      return cell('플럼', '곰').dataset.mark;
    });
    expect(marks).toEqual(['no', 'yes', 'maybe', '']);
  });

  it('추리를 한 번에 적으면 넘긴 사람은 X, 보여 준 카드는 O가 된다', () => {
    start(['그린']);
    pick('용의자', '플럼');
    pick('도구', '렌치');
    pick('방', '온실');
    pick('카드를 보여 준 사람', '곰');
    // 내가 물었으면 본 카드를 골라야 기록할 수 있다
    expect((screen.getByText('추리 기록') as HTMLButtonElement).disabled).toBe(true);
    pick('내가 본 카드', '온실');
    fireEvent.click(screen.getByText('추리 기록'));
    expect(cell('플럼', '여우').dataset.mark).toBe('no');
    expect(cell('온실', '곰').dataset.mark).toBe('yes');
    expect(slot('어디에서')).toContain('후보 8');
    // 기록을 지우면 표시도 사라진다
    fireEvent.click(screen.getByRole('button', { name: '1번째 추리 지우기' }));
    expect(cell('온실', '곰').dataset.mark).toBe('');
  });

  it('자동으로 붙은 ? 칸도 눌러서 고칠 수 있다', () => {
    start(['그린']);
    pick('물어본 사람', '여우');
    pick('용의자', '플럼');
    pick('도구', '렌치');
    pick('방', '온실');
    pick('카드를 보여 준 사람', '곰');
    fireEvent.click(screen.getByText('추리 기록'));
    expect([cell('플럼', '곰').dataset.mark, cell('플럼', '곰').dataset.auto]).toEqual(['maybe', 'true']);
    fireEvent.click(cell('플럼', '곰'));
    expect(cell('플럼', '곰').dataset.mark).toBe('no');
  });

  it('아무도 못 보여 주고 내 카드도 아니면 봉투 속 답이 나온다', () => {
    start(['그린']);
    pick('용의자', '플럼');
    pick('도구', '렌치');
    pick('방', '온실');
    pick('카드를 보여 준 사람', '아무도 없음');
    fireEvent.click(screen.getByText('추리 기록'));
    expect(slot('누가')).toContain('플럼');
    expect(slot('무엇으로')).toContain('렌치');
    expect(slot('어디에서')).toContain('온실');
  });

  it('새로 고쳐도 적던 노트가 돌아오고, 초기화하면 처음으로 간다', () => {
    start(['그린']);
    fireEvent.click(cell('플럼', '곰'));
    cleanup();
    render(<ClueSheet gameName="클루" />);
    expect(cell('플럼', '곰').dataset.mark).toBe('no');
    fireEvent.click(screen.getByText('초기화'));
    expect(screen.getByText('시작')).toBeTruthy();
  });

  it('카드 이름을 직접 고칠 수 있다', () => {
    render(<ClueSheet gameName="클루" />);
    fireEvent.input(screen.getByLabelText('그린 카드 이름'), { target: { value: '해리' } });
    fireEvent.click(screen.getByText('시작'));
    expect(screen.getByRole('button', { name: '해리' })).toBeTruthy();
  });

  it('진행 중에 이름을 고칠 수 있다', () => {
    render(<ClueSheet gameName="클루" />);
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('노트 열기'));
    fireEvent.click(screen.getByText('이름 고치기'));
    fireEvent.input(screen.getByLabelText('3번 이름'), { target: { value: '여우' } });
    fireEvent.click(screen.getByText('저장'));
    expect(document.querySelector('.cl-grid thead')!.textContent).toContain('여우');
  });
});
