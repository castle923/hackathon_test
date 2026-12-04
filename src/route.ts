export type Route = 'check' | 'history' | 'stats';

export const ROUTES: { route: Route; hash: string; label: string }[] = [
  { route: 'check', hash: '#/', label: '검사하기' },
  { route: 'history', hash: '#/history', label: '기록' },
  { route: 'stats', hash: '#/stats', label: '통계' },
];

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  if (path === '/history') return 'history';
  if (path === '/stats') return 'stats';
  return 'check';
}
