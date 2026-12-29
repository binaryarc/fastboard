// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TichuSheet from './TichuSheet';

const total = (team: number) => document.querySelector(`[data-team="${team}"] .tc-total`)?.textContent;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const start = () => {
  render(<TichuSheet gameName="티츄" />);
  ['나', '여우', '곰', '고양이'].forEach((n, i) =>
    fireEvent.input(screen.getByLabelText(`플레이어 ${i + 1} 이름`), { target: { value: n } }),
  );
  click('시작');
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TichuSheet', () => {
  it('카드 점수 한쪽만 정하면 상대 점수가 함께 정해지고, 선언 점수까지 더해진다', () => {
    start();
    click('1등 나');
    click('티츄 선언 나: 없음');
    fireEvent.input(screen.getByLabelText('나·곰 카드 점수'), { target: { value: '65' } });
    expect(screen.getByText('+165 : +35')).toBeTruthy();
    click('라운드 기록');
    expect(total(0)).toBe('165');
    expect(total(1)).toBe('35');
    expect(screen.getByText('2라운드')).toBeTruthy();
  });

  it('1등을 고르기 전에는 기록할 수 없다', () => {
    start();
    expect((screen.getByRole('button', { name: '라운드 기록' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('원투를 켜면 카드 점수 칸이 사라지고 200점이 된다', () => {
    start();
    click('1등 여우');
    click(/원투/);
    expect(screen.queryByLabelText('나·곰 카드 점수')).toBeNull();
    click('라운드 기록');
    expect(total(1)).toBe('200');
  });

  it('마지막 라운드를 되돌려 고칠 수 있다', () => {
    start();
    click('1등 여우');
    click('라운드 기록');
    click('마지막 라운드 고치기');
    expect(total(0)).toBe('0');
    expect(screen.getByRole('button', { name: '1등 여우' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('1000점에 닿으면 이긴 팀을 알려 주고, 새로 고쳐도 남아 있다', () => {
    start();
    for (let i = 0; i < 3; i++) {
      click('1등 곰');
      click(/원투/);
      click('티츄 선언 곰: 없음');
      click('티츄 선언 곰: 스몰');
      click('라운드 기록');
    }
    expect(screen.getByRole('status').textContent).toContain('나·곰 승리');
    cleanup();
    render(<TichuSheet gameName="티츄" />);
    expect(total(0)).toBe('1200');
  });

  it('끝난 판에서 새 게임을 누르면 두 팀 점수를 최근 기록에 남긴다', () => {
    start();
    for (let i = 0; i < 5; i++) {
      click('1등 곰');
      click(/원투/);
      click('라운드 기록');
    }
    click('새 게임');
    expect(screen.getByText('최근 기록 1판')).toBeTruthy();
    expect(document.querySelector('.history li')?.textContent).toContain('1위 나·곰 1000 · 2위 여우·고양이 0');
  });

  it('진행 중에 초기화한 판은 최근 기록에 남기지 않는다', () => {
    start();
    click('1등 곰');
    click('라운드 기록');
    click('초기화');
    expect(screen.queryByText(/최근 기록/)).toBeNull();
  });

  it('진행 중에 이름만 고칠 수 있다', () => {
    render(<TichuSheet gameName="티츄" />);
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('이름 고치기'));
    expect(screen.queryByText('+ 인원')).toBeNull();
    fireEvent.input(screen.getByLabelText('짝 이름'), { target: { value: '곰' } });
    fireEvent.click(screen.getByText('저장'));
    expect(document.querySelector('.tc-team')!.textContent).toBe('나·곰');
  });
});
