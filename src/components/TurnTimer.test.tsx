// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TurnTimer from './TurnTimer';

const props = {
  gameId: 'rummikub',
  seconds: 60,
  minPlayers: 2,
  maxPlayers: 4,
  late: ['타일 더미에서 1개를 가져옵니다.', '재배치를 못 끝냈으면 3개를 가져옵니다.'],
};
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const turn = () => document.querySelector<HTMLButtonElement>('.turn')!;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('차례 타이머', () => {
  it('시작하면 첫 사람의 1분이 흐르고, 누르면 다음 사람의 1분이 새로 시작된다', () => {
    render(<TurnTimer {...props} />);
    fireEvent.input(screen.getByLabelText('플레이어 1 이름'), { target: { value: '지민' } });
    press('시작');
    expect(turn().textContent).toContain('지민');
    expect(turn().textContent).toContain('1:00');
    wait(15_000);
    expect(turn().textContent).toContain('0:45');
    fireEvent.click(turn());
    expect(turn().textContent).toContain('플레이어 2');
    expect(turn().textContent).toContain('1:00');
  });

  it('10초가 남으면 색이 바뀌고, 시간이 끝나면 벌칙을 보여 준 채 기다린다', () => {
    render(<TurnTimer {...props} />);
    press('시작');
    expect(turn().dataset.state).toBe('run');
    wait(50_500);
    expect(turn().dataset.state).toBe('warn');
    expect(screen.queryByText(/3개를 가져옵니다/)).toBeNull();
    wait(60_000);
    expect(turn().dataset.state).toBe('over');
    expect(turn().textContent).toContain('플레이어 1');
    expect(screen.getByText(/3개를 가져옵니다/)).toBeTruthy();
    fireEvent.click(turn());
    expect(turn().dataset.state).toBe('run');
    expect(screen.queryByText(/3개를 가져옵니다/)).toBeNull();
  });

  it('멈췄을 때 큰 단추를 누르면 차례를 넘기지 않고 이어서 간다', () => {
    render(<TurnTimer {...props} />);
    press('시작');
    wait(20_000);
    press('멈추기');
    wait(30_000);
    expect(turn().textContent).toContain('0:40');
    fireEvent.click(turn());
    expect(turn().textContent).toContain('플레이어 1');
    wait(10_000);
    expect(turn().textContent).toContain('0:30');
  });

  it('잘못 넘기면 앞사람의 남은 시간으로 돌아간다', () => {
    render(<TurnTimer {...props} />);
    press('시작');
    expect(screen.getByRole('button', { name: '되돌리기' }).hasAttribute('disabled')).toBe(true);
    wait(20_000);
    fireEvent.click(turn());
    wait(5_000);
    press('되돌리기');
    expect(turn().textContent).toContain('플레이어 1');
    expect(turn().textContent).toContain('0:40');
  });

  it('연달아 두 번 눌려도 한 사람을 건너뛰지 않는다', () => {
    render(<TurnTimer {...props} />);
    press('시작');
    wait(20_000);
    fireEvent.click(turn());
    wait(200);
    fireEvent.click(turn());
    expect(turn().textContent).toContain('플레이어 2');
    wait(1_000);
    fireEvent.click(turn());
    expect(turn().textContent).toContain('플레이어 1');
  });

  it('고른 시간과 소리 설정을 다음에도 쓴다', () => {
    const first = render(<TurnTimer {...props} />);
    press('1분 30초');
    press(/소리/);
    press('시작');
    expect(turn().textContent).toContain('1:30');
    first.unmount();
    render(<TurnTimer {...props} />);
    expect(screen.getByRole('button', { name: '1분 30초' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /소리/ }).getAttribute('aria-pressed')).toBe('false');
  });
});
