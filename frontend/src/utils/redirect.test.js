import { storeRedirect } from './redirect';

test('account redirects stay on the store and retain checkout parameters', () => {
  expect(storeRedirect('?redirect=%2Fplaceorder%3FbuyNow%3Ditem.1')).toBe('/placeorder?buyNow=item.1');
  for (const value of ['//outside.test', '/\\outside.test', 'https://outside.test', '/\t/outside.test']) {
    expect(storeRedirect('?redirect=' + encodeURIComponent(value))).toBe('/');
  }
});
