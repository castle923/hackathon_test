import { parseHash } from './route';

describe('parseHash', () => {
  it.each([
    ['', 'check'],
    ['#/', 'check'],
    ['#/history', 'history'],
    ['#/history/', 'history'],
    ['#/stats', 'stats'],
    ['#/unknown', 'check'],
  ])('%s → %s', (hash, route) => {
    expect(parseHash(hash)).toBe(route);
  });
});
