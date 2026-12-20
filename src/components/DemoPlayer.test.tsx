// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Demo } from '../lib/demo';
import DemoPlayer from './DemoPlayer';

const demo: Demo = {
  seats: ['N', 'E', 'S', 'W'],
  names: { S: '나' },
  steps: [
    { title: '세팅', text: '카드를 나눕니다.', center: [[{ kind: 'card', label: '12' }]], seats: {} },
    {
      title: '1턴',
      text: '남이 카드를 냅니다.',
      turn: 'S',
      center: [[{ kind: 'card', label: '12' }, { kind: 'card', label: '15', hl: true }]],
      seats: { S: { pieces: [{ kind: 'card', back: true }], note: '손패 9장' } },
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
  it('버튼을 누르면 동서남북 자리가 있는 팝업이 열리고 첫 단계를 보여 준다', () => {
    open();
    const dialog = document.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.textContent).toContain('젝스님트 예시 진행');
    for (const s of ['북', '동', '남 · 나', '서']) expect(screen.getByText(s)).toBeTruthy();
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
