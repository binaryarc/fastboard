// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Demo } from '../lib/demo';
import DemoPlayer from './DemoPlayer';

const demo: Demo = {
  seats: ['N', 'E', 'S', 'W'],
  steps: [
    { title: '세팅', text: '카드를 나눕니다.', center: [[{ kind: 'card', label: '12' }]], seats: {} },
    {
      title: '1턴',
      text: '남이 카드를 냅니다.',
      turn: 'S',
      center: [[{ kind: 'card', label: '12' }, { kind: 'card', label: '15', hl: true }]],
      seats: { S: { pieces: [{ kind: 'card', back: true }], note: '손패 9장 · 소 3마리' } },
      score: { S: 3 },
    },
    { title: '끝', text: '점수를 셉니다.', center: [], seats: {} },
  ],
};

afterEach(cleanup);

const open = () => {
  render(<DemoPlayer gameName="젝스님트" demo={demo} />);
  fireEvent.click(screen.getByText('예시 진행 보기'));
};

describe('DemoPlayer', () => {
  it('게임판 그림을 주면 테이블 바탕으로 깐다', () => {
    render(<DemoPlayer gameName="젝스님트" demo={demo} board="/images/games/six-nimmt/demo-board.webp" />);
    fireEvent.click(screen.getByText('예시 진행 보기'));
    const table = document.querySelector('.demo-table') as HTMLElement;
    expect(table.style.backgroundImage).toContain('/images/games/six-nimmt/demo-board.webp');
  });

  it('자리 메모는 · 로 나눈 덩어리마다 따로 감싸서, 좁은 자리에서 덩어리 사이에서만 줄이 바뀌게 한다', () => {
    open();
    fireEvent.click(screen.getByText('다음 턴 ›'));
    const parts = [...document.querySelectorAll('.seat-S small .note-part')].map((e) => e.textContent);
    expect(parts).toEqual(['손패 9장', '소 3마리']);
  });

  it('버튼을 누르면 동물 플레이어 4명이 둘러앉은 팝업이 열리고 첫 단계를 보여 준다', () => {
    open();
    const dialog = document.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.textContent).toContain('젝스님트 예시 진행');
    for (const s of ['곰', '여우', '나', '고양이']) expect(screen.getByText(s)).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/북|남 ·/);
    expect(document.querySelector('.seat-N img.avatar')?.getAttribute('src')).toBe('/images/players/bear.webp');
    expect(screen.getByText('세팅')).toBeTruthy();
    expect(screen.getByText('1 / 3')).toBeTruthy();
    expect((screen.getByText('‹ 이전') as HTMLButtonElement).disabled).toBe(true);
  });

  it('다음 턴을 누르면 한 단계씩 진행되고 차례인 자리와 새 말이 강조된다', () => {
    open();
    fireEvent.click(screen.getByText('다음 턴 ›'));
    expect(screen.getByText('1턴')).toBeTruthy();
    expect(document.querySelector('.seat-S')?.classList.contains('turn')).toBe(true);
    expect(document.querySelector('.demo-center .piece.hl')?.textContent).toBe('15');
    expect(document.querySelector('.seat-S')?.textContent).toContain('손패 9장');
    expect(document.querySelector('.seat-S .seat-score')?.textContent).toBe('3');
  });

  it('마지막 단계에서는 처음부터 다시 볼 수 있다', () => {
    open();
    fireEvent.click(screen.getByText('다음 턴 ›'));
    fireEvent.click(screen.getByText('다음 턴 ›'));
    expect(screen.getByText('3 / 3')).toBeTruthy();
    fireEvent.click(screen.getByText('처음부터'));
    expect(screen.getByText('1 / 3')).toBeTruthy();
  });

  it('닫기를 누르면 팝업이 닫힌다', () => {
    open();
    fireEvent.click(screen.getByLabelText('닫기'));
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false);
  });
});
