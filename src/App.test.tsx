import { act, render, screen } from '@testing-library/react';
import App from './App';

it('상단 탭과 해시 라우팅이 동작한다', async () => {
  window.location.hash = '#/';
  render(<App />);
  expect(screen.getByRole('link', { name: '검사하기' })).toHaveAttribute('aria-current', 'page');
  await act(async () => {
    window.location.hash = '#/stats';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(screen.getByRole('link', { name: '통계' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByText(/최종 확인은 공식 기관에서/)).toBeInTheDocument();
});
