// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import PieceView from './PieceView';

afterEach(cleanup);

describe('PieceView', () => {
  it.each([1, 2, 3, 4, 5, 6])('주사위 %i은 눈을 그 수만큼 그린다', (n) => {
    const { container } = render(<PieceView p={{ kind: 'die', label: String(n) }} />);
    expect(container.querySelectorAll('circle')).toHaveLength(n);
    expect(container.querySelector('.piece')?.getAttribute('aria-label')).toBe(`주사위 ${n}`);
  });

  it('뒷면 카드에는 글자를 쓰지 않는다', () => {
    const { container } = render(<PieceView p={{ kind: 'card', label: '7', back: true }} />);
    expect(container.textContent).toBe('');
  });

  it('눈이 아닌 글자 주사위는 글자로 보여 준다', () => {
    const { container } = render(<PieceView p={{ kind: 'die', label: '씨앗' }} />);
    expect(container.textContent).toBe('씨앗');
  });
});
