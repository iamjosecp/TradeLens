import { describe, expect, it } from 'vitest';

import { APPLICATION_PAGES, resolveApplicationPage } from './navigation.config';

describe('application navigation', () => {
  it('exposes only the public product routes and keeps ingestion internal', () => {
    expect(APPLICATION_PAGES.map((page) => page.path)).toEqual([
      '',
      'dashboard',
      'countries',
      'products',
      'trade',
    ]);
  });

  it.each([
    ['/dashboard#trends', 'dashboard'],
    ['/countries?country=PE', 'countries'],
    ['/countries/PE', 'countries'],
    ['/countries/compare?compare=PE,FR', 'countries'],
    ['/products#markets', 'products'],
    ['/products/0901', 'products'],
    ['/products/compare?compare=0901,0804', 'products'],
    ['/trade?reporterId=PE', 'trade'],
    ['/trade/charts?reporterId=PE', 'trade'],
  ])('resolves %s to the correct page shell', (url, path) => {
    expect(resolveApplicationPage(url).path).toBe(path);
  });

  it('falls back to Home for an unknown path', () => {
    expect(resolveApplicationPage('/unknown').path).toBe('');
  });
});
